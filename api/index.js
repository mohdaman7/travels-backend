import mongoose from 'mongoose';
import app from '../server.js';
import connectDB from '../src/config/db.js';
import { seedAdmin } from '../src/utils/seed.js';

let seeded = false;

export default async function handler(req, res) {
  if (mongoose.connection.readyState !== 1) {
    const ok = await connectDB();
    if (ok && !seeded) {
      seeded = true;
      try {
        await seedAdmin();
      } catch (e) {
        console.error('Seed error:', e.message);
      }
    }
  }
  return app(req, res);
}
