import mongoose from 'mongoose';
import { sendError } from '../errors.js';

export const isValidId = (value) => typeof value === 'string' && mongoose.isObjectIdOrHexString(value);

export function validateId(req, res, next) {
  if (!isValidId(req.params.id)) return sendError(res, 400, 'Invalid id');
  next();
}

const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Returns a NEW object with only the allowed fields of the JSON body.
 * `id`, `_id`, `createdAt`, `__v`... are never copied, so a client cannot
 * choose its own id or timestamps. The VALUES are checked by the schema.
 */
export function readBody(req, res, allowedFields) {
  if (!isPlainObject(req.body)) {
    sendError(res, 400, 'The request body must be a JSON object');
    return null;
  }
  return Object.fromEntries(Object.entries(req.body).filter(([key]) => allowedFields.includes(key)));
}
