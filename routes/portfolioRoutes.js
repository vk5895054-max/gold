import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getPortfolioSummary,
  getMetalHoldings,
  getStatement,
} from '../controllers/portfolioController.js';

const router = express.Router();

router.use(authenticate);

router.get('/summary', getPortfolioSummary);
router.get('/metal/:metalType', getMetalHoldings);
router.get('/statement', getStatement);

export default router;
