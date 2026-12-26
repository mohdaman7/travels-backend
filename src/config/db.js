import dns from 'dns';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGO_OPTIONS = {
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
};

let connectionPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return true;
  if (connectionPromise) return connectionPromise;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MongoDB connection error: MONGODB_URI is not set in .env');
    return false;
  }

  connectionPromise = (async () => {
    try {
      const conn = await mongoose.connect(uri, MONGO_OPTIONS);
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      return true;
    } catch (error) {
      if (error.message?.includes('querySrv')) {
        try {
          dns.setServers(['8.8.8.8', '1.1.1.1']);
          const conn = await mongoose.connect(uri, MONGO_OPTIONS);
          console.log(`MongoDB Connected: ${conn.connection.host}`);
          return true;
        } catch (retryError) {
          console.error(`MongoDB connection error: ${retryError.message}`);
          return false;
        }
      }
      console.error(`MongoDB connection error: ${error.message}`);
      return false;
    } finally {
      connectionPromise = null;
    }
  })();

  return connectionPromise;
};

export default connectDB;
