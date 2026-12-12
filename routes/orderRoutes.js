import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  calculateBuyQuote,
  initiateBuyOrder,
  confirmBuyOrder,
  calculateSellQuote,
  initiateSellOrder,
  getOrderDetails,
} from '../controllers/orderController.js';

const router = express.Router();

// Calculation endpoints can be public or authenticated
router.post('/buy/calculate', calculateBuyQuote);

// Transactional order execution requires authentication
router.post('/buy/initiate', authenticate, initiateBuyOrder);
router.post('/buy/confirm', authenticate, confirmBuyOrder);
router.post('/sell/calculate', authenticate, calculateSellQuote);
router.post('/sell/initiate', authenticate, initiateSellOrder);
router.get('/:orderId', authenticate, getOrderDetails);

export default router;
