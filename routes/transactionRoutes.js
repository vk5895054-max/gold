import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getTransactions,
  getRecentTransactions,
  getTransactionById,
  getInvoice,
} from '../controllers/transactionController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getTransactions);
router.get('/recent', getRecentTransactions);
router.get('/:id', getTransactionById);
router.get('/:id/invoice', getInvoice);

export default router;
