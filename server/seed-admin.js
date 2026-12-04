import mongoose from 'mongoose';
import { connectToDatabase } from './db.js';
import { User, emailPattern } from './models/User.js';
import { validPassword } from './passwords.js';
import { saveAdmin } from './admin.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!validPassword(ADMIN_PASSWORD)) {
  console.error('Set ADMIN_PASSWORD (at least 8 characters and at most 72 bytes)');
  process.exit(1);
}
if (!ADMIN_EMAIL || !emailPattern.test(ADMIN_EMAIL.trim())) {
  console.error('Set ADMIN_EMAIL to a valid email address');
  process.exit(1);
}

try {
  await connectToDatabase();
  await User.init();
  await saveAdmin(ADMIN_EMAIL, ADMIN_PASSWORD);
  console.log('Administrator saved');
} catch {
  console.error('Could not save administrator. Check the database connection and email.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
