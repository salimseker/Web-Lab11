import mongoose from 'mongoose';
import { schemaOptions } from './shared.js';

export const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

const userSchema = new mongoose.Schema({
  email: {
    type: String, required: true, trim: true, lowercase: true, unique: true,
    match: [emailPattern, 'Enter a valid email address'],
  },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user', required: true },
}, schemaOptions);

export const User = mongoose.model('User', userSchema);
