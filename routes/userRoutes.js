import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getProfile,
  updateProfile,
  getKycStatus,
  submitKyc,
  logout,
  completeProfile,
} from '../controllers/userController.js';

const router = express.Router();

// All user and KYC routes require authentication
router.use(authenticate);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.post('/complete-profile', completeProfile);
router.get('/kyc/status', getKycStatus);
router.post('/kyc/submit', submitKyc);
router.post('/logout', logout);

export default router;
