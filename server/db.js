import mongoose from 'mongoose';

export async function connectToDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI in server/.env');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}
