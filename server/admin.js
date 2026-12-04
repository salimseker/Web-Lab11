import { User } from './models/User.js';
import { hashPassword } from './passwords.js';

export async function saveAdmin(email, password) {
  const passwordHash = await hashPassword(password);
  await User.updateOne(
    { email: email.trim().toLowerCase() },
    { $set: { email, passwordHash, role: 'admin' } },
    { upsert: true, runValidators: true },
  );
}
