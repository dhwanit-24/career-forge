import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import path from 'node:path';
import fs from 'node:fs';

const PORT = 27018;
export const ROOT = path.resolve(import.meta.dirname, '..');
export const UPLOADS = path.join(ROOT, 'uploads');
let mem;

// MONGODB_URI wins (Atlas / local mongod). Otherwise: a real mongod that downloads itself once and keeps data in server/data.
export async function connectDb({ persist = true } = {}) {
  mongoose.set('strictQuery', true);
  if (process.env.MONGODB_URI) return mongoose.connect(process.env.MONGODB_URI);
  if (persist) {
    try {
      // the embedded DB may already be running inside the dev server; share it (lets `npm run seed` work while the app runs)
      return await mongoose.connect(`mongodb://127.0.0.1:${PORT}/careerforge`, { serverSelectionTimeoutMS: 1500 });
    } catch {
      await mongoose.disconnect().catch(() => {});
    }
  }
  const dbPath = path.join(ROOT, 'data', 'db');
  if (persist) fs.mkdirSync(dbPath, { recursive: true });
  mem = await MongoMemoryServer.create(persist ? { instance: { port: PORT, dbPath, storageEngine: 'wiredTiger' } } : {});
  await mongoose.connect(mem.getUri('careerforge'));
}

export async function stopDb() {
  await mongoose.disconnect();
  await mem?.stop({ doCleanup: false });
}
