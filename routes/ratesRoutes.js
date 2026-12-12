import express from 'express';
import {
  getLiveRates,
  getPriceLockQuote,
  getPriceHistory,
  updateLiveRate,
} from '../controllers/ratesController.js';

const router = express.Router();

router.get('/live', getLiveRates);
router.post('/lock-quote', getPriceLockQuote);
router.get('/history', getPriceHistory);
router.post('/update', updateLiveRate);

export default router;
