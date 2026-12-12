import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { fileURLToPath } from 'url';

import connectDB from './config/db.js';
import errorHandler from './middleware/errorHandler.js';

// Route imports
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import ratesRoutes from './routes/ratesRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import gullakRoutes from './routes/gullakRoutes.js';
import portfolioRoutes from './routes/portfolioRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import bankAccountRoutes from './routes/bankAccountRoutes.js';
import addressRoutes from './routes/addressRoutes.js';
import referralRoutes from './routes/referralRoutes.js';
import rewardRoutes from './routes/rewardRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { seedAdminUser } from './scripts/seedAdmin.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Security & utility middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'Golden Digital Gold & Silver API',
    version: '1.0.0',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/v1', (req, res) => {
  res.status(200).json({
    name: 'Golden Digital Gold & Silver Platform API',
    version: 'v1',
    description: 'REST API service for digital gold, silver, savings goals, live rates and portfolio',
    endpoints: {
      auth: '/api/v1/auth',
      user: '/api/v1/user',
      rates: '/api/v1/rates',
      orders: '/api/v1/orders',
      gullak: '/api/v1/gullak',
      portfolio: '/api/v1/portfolio',
      transactions: '/api/v1/transactions',
      bankAccounts: '/api/v1/bank-accounts',
      addresses: '/api/v1/addresses',
      referrals: '/api/v1/referrals',
      rewards: '/api/v1/rewards',
      support: '/api/v1/support',
    },
  });
});

// API Routes Mounting
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/user', userRoutes);
app.use('/api/v1/rates', ratesRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/gullak', gullakRoutes);
app.use('/api/v1/portfolio', portfolioRoutes);
app.use('/api/v1/transactions', transactionRoutes);
app.use('/api/v1/bank-accounts', bankAccountRoutes);
app.use('/api/v1/addresses', addressRoutes);
app.use('/api/v1/referrals', referralRoutes);
app.use('/api/v1/rewards', rewardRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/v1/admin', adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot ${req.method} ${req.originalUrl} - Endpoint not found.`,
    timestamp: new Date().toISOString(),
  });
});

// Centralized error handler
app.use(errorHandler);

// Start server if executed directly
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  connectDB().then(async () => {
    // Ensure administrator account is seeded
    await seedAdminUser().catch((err) => {
      console.warn('[Admin Seed] Auto-seed warning:', err.message);
    });

    app.listen(PORT, () => {
      console.log(`=======================================================`);
      console.log(`🚀 Golden Backend API Server running on port ${PORT}`);
      console.log(`🌐 Base URL: http://localhost:${PORT}/api/v1`);
      console.log(`🩺 Health check: http://localhost:${PORT}/health`);
      console.log(`👑 Admin Portal: http://localhost:5173`);
      console.log(`=======================================================`);
    });
  });
}

export default app;

