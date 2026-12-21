import dns from 'dns';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGO_OPTIONS = {
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
};

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MongoDB connection error: MONGODB_URI is not set in .env');
    return false;
  }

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
  }
};

export default connectDB;
