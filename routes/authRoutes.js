import express from 'express';
import { body } from 'express-validator';
import validate from '../middleware/validate.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import {
  checkUserStatus,
  sendOtp,
  verifyOtp,
  resendOtp,
  refreshToken,
  logout,
  completeProfile,
} from '../controllers/authController.js';

const router = express.Router();

/**
 * Check whether phone number belongs to existing user vs new user
 */
router.post('/check-user', checkUserStatus);
router.get('/check-user', checkUserStatus);

router.post(
  '/send-otp',
  [
    body('phoneNumber').notEmpty().withMessage('Phone number is required'),
    validate,
  ],
  sendOtp
);

router.post(
  '/verify-otp',
  [
    body('phoneNumber').notEmpty().withMessage('Phone number is required'),
    body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be exactly 6 digits'),
    validate,
  ],
  verifyOtp
);

router.post(
  '/resend-otp',
  [
    body('phoneNumber').notEmpty().withMessage('Phone number is required'),
    validate,
  ],
  resendOtp
);

router.post(
  '/refresh-token',
  refreshToken
);

// Alias for refresh-token
router.post(
  '/refresh',
  refreshToken
);

router.post(
  '/logout',
  optionalAuth,
  logout
);

router.post(
  '/complete-profile',
  [
    authenticate,
    body('fullName').trim().isLength({ min: 2 }).withMessage('Full name must be at least 2 characters'),
    body('email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid email format'),
    validate,
  ],
  completeProfile
);

export default router;
