import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { User, emailPattern } from '../models/User.js';
import { hashPassword, validPassword } from '../passwords.js';
import { handleDatabaseError, sendError } from '../errors.js';
import { unauthorized } from '../middleware/auth.js';

// Generate once so an unknown email also costs one bcrypt comparison.
const dummyHash = await hashPassword(randomBytes(32).toString('hex'));

export async function register(req, res, next) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    return sendError(res, 400, 'Enter a valid email address');
  }
  if (!validPassword(password)) {
    return sendError(res, 400, 'Password must have at least 8 characters and at most 72 bytes');
  }
  try {
    const user = await User.create({ email, passwordHash: await hashPassword(password) });
    res.status(201).json(user);
  } catch (error) {
    handleDatabaseError(error, res, next);
  }
}

export async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return sendError(res, 400, 'Email and password must be strings');
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !matches || Buffer.byteLength(password) > 72) {
    return unauthorized(res, 'Invalid email or password');
  }
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    noTimestamp: true,
  });
  res.json({ token, user });
}
