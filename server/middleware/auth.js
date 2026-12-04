import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { sendError } from '../errors.js';
import { isValidId } from '../routes/common.js';

export function unauthorized(res, message = 'Authentication required') {
  res.set('WWW-Authenticate', 'Bearer');
  return sendError(res, 401, message);
}

export async function requireAuth(req, res, next) {
  const match = req.get('Authorization')?.match(/^Bearer +([^\s]+)$/i);
  if (!match) return unauthorized(res);

  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return unauthorized(res);
    return next(error);
  }

  if (!isValidId(payload?.sub) || typeof payload.exp !== 'number') return unauthorized(res);
  try {
    req.user = await User.findById(payload.sub);
  } catch (error) {
    return next(error);
  }
  if (!req.user) return unauthorized(res);
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return sendError(res, 403, 'Administrator access required');
    next();
  };
}
