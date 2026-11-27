import 'express-async-errors';
import express from 'express';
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

dotenv.config();

// Connect DB then seed admin
const startServer = async () => {
  await connectDB();

  // Seed default admin on first run
  try {
    const { seedAdmin } = await import('./src/utils/seed.js');
    await seedAdmin();
  } catch (e) {
    console.error('Seed error:', e.message);
  }

  const app = express();
  const PORT = process.env.PORT || 5000;

  // ─── Security & Middleware ───
  app.use(helmet());

  const allowedOrigins = [
    process.env.FRONTEND_URL,
    'http://localhost:3000',
    'http://localhost:5173',
    'https://wander-dunes-travel-desk.vercel.app',
  ].filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, Postman)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        callback(new Error(`CORS: origin ${origin} not allowed`));
      },
      credentials: true,
    })
  );

  app.use(express.json());

  if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
  }

  // ─── Health Check ───
  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      status: 'ok',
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

  // ─── 404 Handler for unknown API routes ───
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: `Route ${req.method} ${req.originalUrl} not found`,
    });
  });

  // ─── Global Error Handler (must be last) ───
  app.use(errorHandler);

  app.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
    );
  });
};

startServer();
