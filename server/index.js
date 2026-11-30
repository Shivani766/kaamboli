import 'dotenv/config';
import cookieParser from 'cookie-parser';
import express from 'express';
import mongoose from 'mongoose';
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';

const app = express();
const port = Number(process.env.PORT || 5000);
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((item) => item.trim());

mongoose.set('bufferCommands', false);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  const origin = req.get('origin');
  let localDevelopmentOrigin = false;
  if (origin && process.env.NODE_ENV !== 'production') {
    try {
      const parsedOrigin = new URL(origin);
      localDevelopmentOrigin = ['localhost', '127.0.0.1', '[::1]'].includes(parsedOrigin.hostname);
    } catch {
      localDevelopmentOrigin = false;
    }
  }
  if (origin && (allowedOrigins.includes(origin) || localDevelopmentOrigin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  } else if (origin) {
    return res.status(403).json({ error: 'Request origin is not allowed.' });
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

app.get('/api/health', (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'database unavailable',
    storage: 'mongodb'
  });
});

app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'MongoDB is unavailable. The application requires MongoDB and has not saved this request.' });
  }
  next();
});
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);

app.use((_req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.name === 'ValidationError') {
    return res.status(400).json({ error: Object.values(error.errors).map((item) => item.message).join(' ') });
  }
  if (error.name === 'CastError') return res.status(400).json({ error: 'A supplied identifier or value is invalid.' });
  if (error.code === 11000) return res.status(409).json({ error: 'A record with that value already exists.' });
  if (error.name === 'MongoServerSelectionError' || error.name === 'MongooseServerSelectionError') {
    return res.status(503).json({ error: 'MongoDB is unavailable. Check MONGODB_URI and the database connection.' });
  }
  res.status(500).json({ error: 'The server could not complete the request.' });
});

async function start() {
  if (!process.env.MONGODB_URI || process.env.MONGODB_URI === 'your_mongodb_connection_string') {
    throw new Error('A real MONGODB_URI is required. Copy server/.env.example to server/.env and configure MongoDB.');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || /replace_with|your_secret|change_me|placeholder/i.test(process.env.JWT_SECRET)) {
    throw new Error('JWT_SECRET must be a private random value of at least 32 characters, not the example placeholder. Configure it in server/.env.');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const server = app.listen(port, () => console.info(`KaamBoli API listening on http://localhost:${port} (MongoDB connected)`));
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Stop the other process using this port, or set a different PORT in server/.env.`);
    } else {
      console.error(`KaamBoli API could not listen on port ${port}: ${error.message}`);
    }
    mongoose.disconnect().finally(() => {
      process.exitCode = 1;
    });
  });
}

start().catch((error) => {
  console.error(`KaamBoli could not start: ${error.message}`);
  process.exitCode = 1;
});
