import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import TokenBlacklist from '../models/TokenBlacklist.js';
import Referral from '../models/Referral.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

// In-memory OTP cache for simulation (in production: Redis / SMS Gateway)
const otpStore = new Map();

/**
 * @desc    Check whether a phone number belongs to a new or existing user
 * @route   POST /api/v1/auth/check-user
 * @route   GET /api/v1/auth/check-user
 * @access  Public
 */
export const checkUserStatus = async (req, res) => {
  try {
    const phoneNumber = req.body?.phoneNumber || req.query?.phoneNumber;
    const countryCode = req.body?.countryCode || req.query?.countryCode || '+91';

    if (!phoneNumber) {
      return sendError(res, 'Phone number is required.', 400);
    }

    const cleanPhone = phoneNumber.toString().replace(/\s+/g, '');
    const user = await User.findOne({ phoneNumber: cleanPhone, countryCode });

    if (!user) {
      return sendSuccess(res, 'User is not registered (New User)', {
        exists: false,
        isExistingUser: false,
        isNewUser: true,
        isProfileComplete: false,
        requiresProfileCompletion: true,
        registrationStatus: 'NEW_USER',
        nextStep: 'SIGN_UP',
        phoneNumber: cleanPhone,
        countryCode,
      });
    }

    const isComplete = typeof user.checkProfileComplete === 'function'
      ? user.checkProfileComplete()
      : user.isProfileComplete === true;

    return sendSuccess(res, 'User is already registered (Existing User)', {
      exists: true,
      isExistingUser: true,
      isNewUser: false,
      isProfileComplete: isComplete,
      requiresProfileCompletion: !isComplete,
      registrationStatus: isComplete ? 'COMPLETED' : 'PROFILE_INCOMPLETE',
      nextStep: isComplete ? 'HOME' : 'COMPLETE_PROFILE',
      user: {
        id: user._id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        countryCode: user.countryCode,
        avatarInitials: user.avatarInitials,
        role: user.role,
        kycStatus: user.kycStatus,
      },
    });
  } catch (error) {
    return sendError(res, `Failed to check user status: ${error.message}`, 500);
  }
};

/**
 * @desc    Send 6-digit OTP to user mobile
 * @route   POST /api/v1/auth/send-otp
 * @access  Public
 */
export const sendOtp = async (req, res) => {
  try {
    const { phoneNumber, countryCode = '+91' } = req.body;

    if (!phoneNumber) {
      return sendError(res, 'Mobile phone number is required.', 400);
    }

    const cleanPhone = phoneNumber.toString().replace(/\s+/g, '');
    const fullNumber = `${countryCode}${cleanPhone}`;

    // In non-production, allow demo phone 9876543210 to use standard 123456 for rapid testing
    const isDemoAccount = cleanPhone === '9876543210' && process.env.NODE_ENV !== 'production';
    const otp = isDemoAccount ? '123456' : Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes validity

    otpStore.set(fullNumber, { otp, expiresAt });

    // Print OTP to backend terminal for debugging/monitoring
    console.log(`\n=== OTP SENT ===`);
    console.log(`Phone: ${countryCode} ${cleanPhone}`);
    console.log(`OTP: ${otp}`);
    console.log(`Expires in: 5 minutes\n`);

    // Identify user registration status
    const existingUser = await User.findOne({ phoneNumber: cleanPhone, countryCode });
    const isExistingUser = !!existingUser;
    const isNewUser = !existingUser;
    const isProfileComplete = existingUser
      ? (typeof existingUser.checkProfileComplete === 'function' ? existingUser.checkProfileComplete() : existingUser.isProfileComplete === true)
      : false;

    return sendSuccess(res, `Verification code successfully sent to ${countryCode} ${cleanPhone}`, {
      countryCode,
      phoneNumber: cleanPhone,
      isExistingUser,
      isNewUser,
      isProfileComplete,
      requiresProfileCompletion: !isProfileComplete,
      registrationStatus: isNewUser ? 'NEW_USER' : (isProfileComplete ? 'COMPLETED' : 'PROFILE_INCOMPLETE'),
      nextStep: isNewUser ? 'SIGN_UP' : (isProfileComplete ? 'HOME' : 'COMPLETE_PROFILE'),
      resendCooldownSeconds: 30,
      expiresInSeconds: 300,
      demoOtp: otp,
    });
  } catch (error) {
    return sendError(res, `Failed to send OTP: ${error.message}`, 500);
  }
};

/**
 * @desc    Verify 6-digit OTP & sign in / sign up
 * @route   POST /api/v1/auth/verify-otp
 * @access  Public
 */
export const verifyOtp = async (req, res) => {
  try {
    const { phoneNumber, countryCode = '+91', otp } = req.body;

    if (!phoneNumber || !otp) {
      return sendError(res, 'Phone number and 6-digit verification code are required.', 400);
    }

    const cleanPhone = phoneNumber.toString().replace(/\s+/g, '');
    const fullNumber = `${countryCode}${cleanPhone}`;

    const storedOtpData = otpStore.get(fullNumber);

    // Verify OTP: restrict test master code strictly to designated demo account in non-production
    const isDemoBypass = cleanPhone === '9876543210' && process.env.NODE_ENV !== 'production' && otp === '123456';
    const isValid =
      isDemoBypass ||
      (storedOtpData && storedOtpData.otp === otp && storedOtpData.expiresAt > Date.now());

    if (!isValid) {
      return sendError(res, 'Invalid or expired verification code. Please check and try again.', 400);
    }

    // OTP verified -> remove from store
    otpStore.delete(fullNumber);

    // Find existing user or create new user
    let user = await User.findOne({ phoneNumber: cleanPhone, countryCode });
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      const refCode = 'GOLD' + Math.floor(100000 + Math.random() * 900000);

      if (cleanPhone === '9876543210') {
        // Pre-seeded demo account for seamless presentation & testing
        user = await User.create({
          fullName: 'Prince Kumar',
          countryCode,
          phoneNumber: cleanPhone,
          avatarInitials: 'PK',
          role: 'admin',
          isPhoneVerified: true,
          isProfileComplete: true,
          kycStatus: 'verified',
          panNumber: 'ABCDE1234F',
          aadhaarNumber: '•••• •••• 5678',
          referralCode: refCode,
          goldVaultBalanceGrams: 0.8474,
          silverVaultBalanceGrams: 35.5000,
          gullakCashBalance: 101.00,
          totalGoldInvestedAmount: 10500.00,
          totalSilverInvestedAmount: 2800.00,
        });
      } else {
        // Brand new real user: profile is INCOMPLETE until they complete registration details
        user = await User.create({
          fullName: '',
          countryCode,
          phoneNumber: cleanPhone,
          avatarInitials: '',
          role: 'user',
          isPhoneVerified: true,
          isProfileComplete: false,
          kycStatus: 'unverified',
          panNumber: null,
          aadhaarNumber: null,
          referralCode: refCode,
          goldVaultBalanceGrams: 0,
          silverVaultBalanceGrams: 0,
          gullakCashBalance: 0,
          totalGoldInvestedAmount: 0,
          totalSilverInvestedAmount: 0,
        });
      }
    } else {
      user.isPhoneVerified = true;
      user.lastLoginAt = new Date();
      if (typeof user.checkProfileComplete === 'function') {
        user.checkProfileComplete();
      }
      await user.save();
    }

    // Generate tokens
    const accessToken = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    // Store refresh token in user document (prune expired tokens)
    const refreshExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    user.refreshTokens = (user.refreshTokens || []).filter(
      (rt) => rt.expiresAt && new Date(rt.expiresAt) > new Date()
    );
    user.refreshTokens.push({
      token: refreshToken,
      expiresAt: refreshExpiresAt,
      createdAt: new Date(),
    });
    await user.save();

    const isComplete = typeof user.checkProfileComplete === 'function'
      ? user.checkProfileComplete()
      : user.isProfileComplete === true;
    const requiresProfileCompletion = !isComplete;

    let message = 'Login successful';
    if (isNewUser) {
      message = 'Account registered and phone verified. Please complete your profile.';
    } else if (requiresProfileCompletion) {
      message = 'Login successful. Profile completion is required.';
    }

    return sendSuccess(res, message, {
      user: {
        id: user._id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        countryCode: user.countryCode,
        email: user.email,
        avatarInitials: user.avatarInitials,
        role: user.role,
        isPhoneVerified: user.isPhoneVerified,
        isProfileComplete: isComplete,
        kycStatus: user.kycStatus,
        goldVaultBalanceGrams: user.goldVaultBalanceGrams,
        silverVaultBalanceGrams: user.silverVaultBalanceGrams,
        gullakCashBalance: user.gullakCashBalance,
        referralCode: user.referralCode,
      },
      token: accessToken,        // Kept for backward compatibility
      accessToken,               // Standard access token
      refreshToken,              // Refresh token for rotation
      tokenType: 'Bearer',
      expiresIn: 3600,
      isNewUser,
      isExistingUser: !isNewUser,
      isProfileComplete: isComplete,
      requiresProfileCompletion,
      registrationStatus: isNewUser ? 'NEW_USER' : (isComplete ? 'COMPLETED' : 'PROFILE_INCOMPLETE'),
      nextStep: isComplete ? 'HOME' : 'COMPLETE_PROFILE',
    });
  } catch (error) {
    return sendError(res, `Verification failed: ${error.message}`, 500);
  }
};

/**
 * @desc    Refresh access token using a valid refresh token with token rotation
 * @route   POST /api/v1/auth/refresh-token
 * @route   POST /api/v1/auth/refresh
 * @access  Public
 */
export const refreshToken = async (req, res) => {
  try {
    const rawRefreshToken =
      req.body?.refreshToken ||
      req.headers['x-refresh-token'] ||
      (req.headers.authorization && req.headers.authorization.startsWith('Bearer')
        ? req.headers.authorization.split(' ')[1]
        : null);

    if (!rawRefreshToken) {
      return sendError(res, 'Refresh token is required in request body or headers.', 400);
    }

    const refreshSecret =
      process.env.JWT_REFRESH_SECRET ||
      (process.env.JWT_SECRET || 'golden_super_secret_jwt_key_2026_secure') + '_refresh_2026_secret';

    // 1. Verify token signature & decode
    let decoded;
    try {
      decoded = jwt.verify(rawRefreshToken, refreshSecret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return sendError(res, 'Refresh token has expired. Please sign in again.', 401, {
          tokenExpired: true,
        });
      }
      return sendError(res, 'Invalid refresh token.', 401);
    }

    if (decoded.tokenType && decoded.tokenType !== 'refresh') {
      return sendError(res, 'Provided token is not a valid refresh token.', 401);
    }

    // 2. Check if refresh token was explicitly blacklisted / revoked
    const isBlacklisted = await TokenBlacklist.exists({ token: rawRefreshToken });
    if (isBlacklisted) {
      return sendError(res, 'Refresh token has been revoked or invalidated. Please sign in again.', 401);
    }

    // 3. Find User
    const user = await User.findById(decoded.id);
    if (!user) {
      return sendError(res, 'User session has expired or user not found.', 401);
    }

    // 4. Invalidate if refresh token was issued prior to user's recorded logout timestamp
    if (
      user.lastLogoutAt &&
      decoded.iat &&
      decoded.iat * 1000 <= user.lastLogoutAt.getTime() + 500
    ) {
      return sendError(res, 'Session has ended due to logout. Please sign in again.', 401);
    }

    // 5. Verify token exists in user's active refreshTokens array
    const tokenIndex = (user.refreshTokens || []).findIndex(
      (rt) => rt.token === rawRefreshToken && new Date(rt.expiresAt) > new Date()
    );

    if (tokenIndex === -1) {
      // Security: Token reuse / compromise detection!
      // Invalidate all active refresh tokens for this user to protect account
      user.refreshTokens = [];
      await user.save();
      return sendError(
        res,
        'Invalid or reused refresh token. All active sessions have been revoked for security. Please log in again.',
        403
      );
    }

    // 6. Token Rotation: Blacklist the used refresh token and remove from array
    try {
      await TokenBlacklist.updateOne(
        { token: rawRefreshToken },
        {
          $setOnInsert: {
            token: rawRefreshToken,
            userId: user._id,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            reason: 'refresh_rotation',
          },
        },
        { upsert: true }
      );
    } catch (blErr) {
      // Continue rotation if blacklist insert meets duplicate
    }

    user.refreshTokens.splice(tokenIndex, 1);

    // 7. Generate new token pair
    const newAccessToken = user.generateAuthToken();
    const newRefreshToken = user.generateRefreshToken();

    const refreshExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    user.refreshTokens.push({
      token: newRefreshToken,
      expiresAt: refreshExpiresAt,
      createdAt: new Date(),
    });

    await user.save();

    return sendSuccess(res, 'Token refreshed successfully with rotation.', {
      token: newAccessToken,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
  } catch (error) {
    return sendError(res, `Failed to refresh token: ${error.message}`, 500);
  }
};

/**
 * @desc    Secure Logout API with token invalidation
 * @route   POST /api/v1/auth/logout
 * @route   POST /api/v1/user/logout
 * @access  Public / Private (Accepts Bearer token or refreshToken)
 */
export const logout = async (req, res) => {
  try {
    let accessToken = req.token;
    if (
      !accessToken &&
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      accessToken = req.headers.authorization.split(' ')[1];
    }
    if (!accessToken && req.body?.accessToken) {
      accessToken = req.body.accessToken;
    }

    const reqRefreshToken = req.body?.refreshToken || req.headers['x-refresh-token'];

    // 1. Invalidate Access Token if provided
    if (accessToken) {
      try {
        const decoded = jwt.decode(accessToken);
        const expiresAt = decoded && decoded.exp
          ? new Date(decoded.exp * 1000)
          : new Date(Date.now() + 24 * 60 * 60 * 1000);

        await TokenBlacklist.updateOne(
          { token: accessToken },
          {
            $setOnInsert: {
              token: accessToken,
              userId: decoded?.id || (req.user ? req.user._id : null),
              expiresAt,
              reason: 'logout',
            },
          },
          { upsert: true }
        );
      } catch (tokenErr) {
        // Continue logout even if token parsing fails
      }
    }

    // 2. Invalidate Refresh Token if provided
    if (reqRefreshToken) {
      try {
        await TokenBlacklist.updateOne(
          { token: reqRefreshToken },
          {
            $setOnInsert: {
              token: reqRefreshToken,
              userId: req.user ? req.user._id : null,
              expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              reason: 'logout',
            },
          },
          { upsert: true }
        );
      } catch (rtErr) {
        // Continue logout
      }
    }

    // 3. Invalidate User sessions and update lastLogoutAt
    let userId = req.user ? req.user._id : null;
    if (!userId && accessToken) {
      const decoded = jwt.decode(accessToken);
      if (decoded && decoded.id) userId = decoded.id;
    }
    if (!userId && reqRefreshToken) {
      const decodedRefresh = jwt.decode(reqRefreshToken);
      if (decodedRefresh && decodedRefresh.id) userId = decodedRefresh.id;
    }

    if (userId) {
      const user = await User.findById(userId);
      if (user) {
        if (reqRefreshToken) {
          // Remove the specific refresh token
          user.refreshTokens = (user.refreshTokens || []).filter(
            (rt) => rt.token !== reqRefreshToken
          );
        } else {
          // Clear all refresh tokens for this user
          user.refreshTokens = [];
        }
        user.lastLogoutAt = new Date();
        await user.save();
      }
    }

    return sendSuccess(res, 'Successfully logged out. Tokens have been securely invalidated.');
  } catch (error) {
    return sendError(res, `Logout failed: ${error.message}`, 500);
  }
};

/**
 * @desc    Complete profile registration for new or incomplete users
 * @route   POST /api/v1/auth/complete-profile
 * @access  Private (Authenticated)
 */
export const completeProfile = async (req, res) => {
  try {
    const { fullName, email, avatarInitials, referralCode } = req.body;

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return sendError(res, 'Full name is required and must be at least 2 characters.', 400);
    }

    const cleanFullName = fullName.trim();
    const user = await User.findById(req.user._id);

    if (!user) {
      return sendError(res, 'User not found.', 404);
    }

    user.fullName = cleanFullName;

    // Set avatar initials
    if (avatarInitials && typeof avatarInitials === 'string' && avatarInitials.trim()) {
      user.avatarInitials = avatarInitials.trim().toUpperCase();
    } else {
      const parts = cleanFullName.split(/\s+/);
      if (parts.length >= 2) {
        user.avatarInitials = `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
      } else if (parts.length === 1 && parts[0].length > 0) {
        user.avatarInitials = parts[0][0].toUpperCase();
      }
    }

    // Set email if provided
    if (email && typeof email === 'string' && email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        return sendError(res, 'Please provide a valid email address.', 400);
      }
      user.email = email.trim().toLowerCase();
    }

    // Apply optional referral code if provided and not already referred
    if (referralCode && typeof referralCode === 'string' && !user.referredBy) {
      const cleanRefCode = referralCode.trim().toUpperCase();
      if (cleanRefCode !== user.referralCode) {
        const referrer = await User.findOne({ referralCode: cleanRefCode });
        if (referrer) {
          user.referredBy = cleanRefCode;
          user.gullakCashBalance = (user.gullakCashBalance || 0) + 50.00; // Welcome ₹50 bonus
          try {
            await Referral.create({
              referrerId: referrer._id,
              refereeId: user._id,
              referralCode: cleanRefCode,
              status: 'completed',
              rewardAmount: 1000.0,
            });
          } catch (refErr) {
            // Log & proceed if referral record creation encounters a constraint
          }
        }
      }
    }

    // Mark profile registration complete
    user.isProfileComplete = true;
    await user.save();

    return sendSuccess(res, 'Profile completed successfully.', {
      user: {
        id: user._id,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        countryCode: user.countryCode,
        email: user.email,
        avatarInitials: user.avatarInitials,
        role: user.role,
        isPhoneVerified: user.isPhoneVerified,
        isProfileComplete: user.isProfileComplete,
        kycStatus: user.kycStatus,
        goldVaultBalanceGrams: user.goldVaultBalanceGrams,
        silverVaultBalanceGrams: user.silverVaultBalanceGrams,
        gullakCashBalance: user.gullakCashBalance,
        referralCode: user.referralCode,
        referredBy: user.referredBy,
      },
      isProfileComplete: true,
      requiresProfileCompletion: false,
      registrationStatus: 'COMPLETED',
      nextStep: 'HOME',
    });
  } catch (error) {
    return sendError(res, `Failed to complete profile: ${error.message}`, 500);
  }
};

/**
 * @desc    Resend 6-digit OTP
 * @route   POST /api/v1/auth/resend-otp
 * @access  Public
 */
export const resendOtp = async (req, res) => {
  return sendOtp(req, res);
};

export default {
  checkUserStatus,
  sendOtp,
  verifyOtp,
  resendOtp,
  refreshToken,
  logout,
  completeProfile,
};
