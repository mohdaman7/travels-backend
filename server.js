import 'express-async-errors';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';

import connectDB from './src/config/db.js';
import errorHandler from './src/middleware/errorHandler.js';

// Route imports
import authRouter from './src/routes/auth.js';
import customersRouter from './src/routes/customers.js';
import suppliersRouter from './src/routes/suppliers.js';
import bookingsRouter from './src/routes/bookings.js';
import quotationsRouter from './src/routes/quotations.js';
import invoicesRouter from './src/routes/invoices.js';
import paymentsRouter from './src/routes/payments.js';
import applicationsRouter from './src/routes/applications.js';
import expensesRouter from './src/routes/expenses.js';
import employeesRouter from './src/routes/employees.js';
import settingsRouter from './src/routes/settings.js';
import reportsRouter from './src/routes/reports.js';
import bootstrapRouter from './src/routes/bootstrap.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// ─── CORS & Preflight (MUST be first, before helmet/routes) ───
const allowedOrigins = [
  'https://wander-dunes-travel-desk.vercel.app',
  'http://localhost:3000',
  'http://localhost:5173',
  process.env.FRONTEND_URL,
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`CORS: origin ${origin} not allowed`));
  },
  credentials: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// ─── Security & Middleware ───
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(express.json());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ─── Non-Blocking Health Check ───
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    dbReady: mongoose.connection.readyState === 1,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// ─── API Routes ───
app.use('/api/auth', authRouter);
app.use('/api/customers', customersRouter);
app.use('/api/suppliers', suppliersRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/quotations', quotationsRouter);
app.use('/api/invoices', invoicesRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/applications', applicationsRouter);
app.use('/api/expenses', expensesRouter);
app.use('/api/employees', employeesRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/bootstrap', bootstrapRouter);

// ─── 404 Handler for unknown API routes ───
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// ─── Global Error Handler (must be last) ───
app.use(errorHandler);

export default app;

// Start HTTP server immediately (non-blocking) so Render health checks & preflight never time out
const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isMainModule) {
  app.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
    );
  });

  // Connect MongoDB & seed admin in background
  connectDB().then(async (connected) => {
    if (!connected) return;
    try {
      const { seedAdmin } = await import('./src/utils/seed.js');
      await seedAdmin();
    } catch (e) {
      console.error('Seed error:', e.message);
    }
  });
}
