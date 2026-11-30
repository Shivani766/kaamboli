import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Project from '../models/Project.js';

export async function requireAuth(req, res, next) {
  const token = req.cookies?.kaamboli_session;
  if (!token) return res.status(401).json({ error: 'Please log in to continue.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select('fullName email phoneNumber tokenVersion');
    if (!user || payload.tokenVersion !== user.tokenVersion) return res.status(401).json({ error: 'Your session is no longer valid. Please log in again.' });
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Your session expired. Please log in again.' });
    }
    next(error);
  }
}

export async function requireProjectOwner(req, res, next) {
  try {
    if (!/^[a-f\d]{24}$/i.test(req.params.projectId || '')) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    const project = await Project.findOne({ _id: req.params.projectId, owner: req.user._id });
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    req.project = project;
    next();
  } catch (error) {
    next(error);
  }
}
