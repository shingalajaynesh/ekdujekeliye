import mongoose from 'mongoose';
import { getEnv } from './env.js';

let isConnected = false;

export async function connectMvDatabase() {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const env = getEnv();
  mongoose.set('strictQuery', true);

  await mongoose.connect(env.MV_MONGO_URI, {
    maxPoolSize: 10,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 8000,
    autoIndex: false
  });

  isConnected = true;
  console.log(`[MV DB] Connected to isolated database "${env.DATABASE_NAME}"`);
  return mongoose.connection;
}

export async function disconnectMvDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}
