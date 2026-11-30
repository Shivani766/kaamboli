import { randomBytes, createHash } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const passwordPolicy = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' }
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many password reset requests. Please try again later.' }
});
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api'
});

function publicUser(user) {
  return { id: String(user._id), fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber || '' };
}

function sessionCookie(res, user) {
  const token = jwt.sign({ tokenVersion: user.tokenVersion }, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: '7d' });
  res.cookie('kaamboli_session', token, { ...cookieOptions(), maxAge: 7 * 24 * 60 * 60 * 1000 });
}

function validEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { fullName, email, phoneNumber = '', password, confirmPassword } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 100) {
      return res.status(400).json({ error: 'Enter your full name (2–100 characters).' });
    }
    if (!validEmail(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (typeof phoneNumber !== 'string' || phoneNumber.length > 30) return res.status(400).json({ error: 'Phone number must be 30 characters or fewer.' });
    if (typeof password !== 'string' || !passwordPolicy.test(password)) {
      return res.status(400).json({ error: 'Password must be 8–128 characters and include an uppercase letter, a lowercase letter, and a number.' });
    }
    if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) return res.status(409).json({ error: 'An account with this email already exists.' });
    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phoneNumber: phoneNumber.trim(),
      passwordHash: await bcrypt.hash(password, 12)
    });
    sessionCookie(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.' });
    next(error);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!validEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Enter your email and password.' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    sessionCookie(res, user);
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie('kaamboli_session', cookieOptions());
  res.status(204).end();
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post('/forgot-password', resetLimiter, async (req, res, next) => {
  try {
    if (!validEmail(req.body?.email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (!process.env.RESEND_API_KEY || !process.env.RESET_FROM_EMAIL) {
      return res.status(503).json({ error: 'Password reset email is not configured. Contact the application administrator.' });
    }
    const user = await User.findOne({ email: req.body.email.trim().toLowerCase() });
    if (user) {
      const token = randomBytes(32).toString('hex');
      user.passwordResetTokenHash = createHash('sha256').update(token).digest('hex');
      user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();
      const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
      const resetUrl = new URL('/', clientUrl);
      resetUrl.searchParams.set('resetToken', token);
      const emailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: process.env.RESET_FROM_EMAIL,
          to: [user.email],
          subject: 'Reset your KaamBoli password',
          text: `Use this link within 30 minutes to reset your password: ${resetUrl}`
        }),
        signal: AbortSignal.timeout(10000)
      });
      if (!emailResponse.ok) throw new Error(`Password reset email provider returned ${emailResponse.status}.`);
    }
    res.json({ message: 'If an account exists for that email, password reset instructions have been sent.' });
  } catch (error) {
    next(error);
  }
});

router.post('/reset-password', resetLimiter, async (req, res, next) => {
  try {
    const { token, password, confirmPassword } = req.body || {};
    if (typeof token !== 'string' || token.length !== 64 || !passwordPolicy.test(password || '') || password !== confirmPassword) {
      return res.status(400).json({ error: 'The reset link or new password is invalid. Password must meet the stated requirements.' });
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() } })
      .select('+passwordHash +passwordResetTokenHash +passwordResetExpires');
    if (!user) return res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
    user.passwordHash = await bcrypt.hash(password, 12);
    user.tokenVersion += 1;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
    res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch (error) {
    next(error);
  }
});

export default router;
