import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getMyReferralCode,
  applyReferralCode,
  getReferralHistory,
} from '../controllers/referralController.js';

const router = express.Router();

router.use(authenticate);

router.get('/my-code', getMyReferralCode);
router.post('/apply', applyReferralCode);
router.get('/history', getReferralHistory);

export default router;
