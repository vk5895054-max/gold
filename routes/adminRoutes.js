import express from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import {
  adminLogin,
  getAdminProfile,
  getDashboardStats,
  getUsers,
  getUserById,
  updateUser,
  getTransactions,
  getTransactionById,
  updateTransactionStatus,
  getRates,
  updateLiveRate,
  getGoals,
  getGoalById,
  getSupportTickets,
  getSupportTicketById,
  updateSupportTicket,
  getRewards,
  createReward,
  getVaultStatus,
} from '../controllers/adminController.js';

const router = express.Router();

/**
 * Public Admin Authentication Route
 */
router.post('/login', adminLogin);

/**
 * Strict Security: All subsequent routes require valid JWT & admin role authorization
 */
router.use(authenticate);
router.use(requireAdmin);

// Admin Profile
router.get('/me', getAdminProfile);

// Dashboard Overview
router.get('/dashboard/stats', getDashboardStats);

// Users Management
router.get('/users', getUsers);
router.get('/users/:id', getUserById);
router.put('/users/:id', updateUser);

// Transactions & Orders
router.get('/transactions', getTransactions);
router.get('/transactions/:id', getTransactionById);
router.put('/transactions/:id/status', updateTransactionStatus);

// Rates & Pricing
router.get('/rates', getRates);
router.post('/rates/update', updateLiveRate);

// Gullak Goals
router.get('/gullak/goals', getGoals);
router.get('/gullak/goals/:id', getGoalById);

// Support Enquiries
router.get('/support/tickets', getSupportTickets);
router.get('/support/tickets/:id', getSupportTicketById);
router.put('/support/tickets/:id', updateSupportTicket);

// Rewards & Referrals
router.get('/rewards', getRewards);
router.post('/rewards', createReward);

// Vault & Physical Metal Audit
router.get('/vault', getVaultStatus);

export default router;
