import bcrypt from 'bcrypt';

export function validPassword(password) {
  return typeof password === 'string' && [...password].length >= 8 && Buffer.byteLength(password) <= 72;
}

export const hashPassword = (password) => bcrypt.hash(password, 12);
