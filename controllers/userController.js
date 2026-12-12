import User from '../models/User.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';
import { logout as authLogout, completeProfile as authCompleteProfile } from './authController.js';

/**
 * @desc    Get logged in user profile
 * @route   GET /api/v1/user/profile
 * @access  Private
 */
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-__v -refreshTokens');
    if (!user) {
      return sendError(res, 'User not found.', 404);
    }

    if (typeof user.checkProfileComplete === 'function') {
      user.checkProfileComplete();
    }

    const userData = user.toObject();
    const isProfileComplete = user.isProfileComplete === true;

    return sendSuccess(res, 'User profile fetched successfully', {
      ...userData,
      isProfileComplete,
      requiresProfileCompletion: !isProfileComplete,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch profile: ${error.message}`, 500);
  }
};

/**
 * @desc    Update user profile details
 * @route   PUT /api/v1/user/profile
 * @access  Private
 */
export const updateProfile = async (req, res) => {
  try {
    const { fullName, email, avatarInitials, notificationSettings } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return sendError(res, 'User not found.', 404);
    }

    if (fullName !== undefined) {
      user.fullName = fullName.trim();
      const parts = user.fullName.split(/\s+/);
      if (parts.length >= 2) {
        user.avatarInitials = `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
      } else if (parts.length === 1 && parts[0].length > 0) {
        user.avatarInitials = parts[0][0].toUpperCase();
      }

      if (user.fullName.length >= 2) {
        user.isProfileComplete = true;
      }
    }

    if (avatarInitials !== undefined && avatarInitials.trim()) {
      user.avatarInitials = avatarInitials.trim().toUpperCase();
    }

    if (email !== undefined) {
      if (email.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) {
          return sendError(res, 'Please provide a valid email address.', 400);
        }
        user.email = email.trim().toLowerCase();
      } else {
        user.email = null;
      }
    }

    if (notificationSettings !== undefined) {
      user.notificationSettings = {
        ...user.notificationSettings,
        ...notificationSettings,
      };
    }

    if (typeof user.checkProfileComplete === 'function') {
      user.checkProfileComplete();
    }

    await user.save();

    const userData = user.toObject();
    delete userData.refreshTokens;
    delete userData.__v;

    return sendSuccess(res, 'Profile updated successfully', {
      ...userData,
      isProfileComplete: user.isProfileComplete,
      requiresProfileCompletion: !user.isProfileComplete,
    });
  } catch (error) {
    return sendError(res, `Failed to update profile: ${error.message}`, 500);
  }
};

/**
 * @desc    Get KYC verification status
 * @route   GET /api/v1/user/kyc/status
 * @access  Private
 */
export const getKycStatus = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    return sendSuccess(res, 'KYC status retrieved successfully', {
      kycStatus: user.kycStatus,
      isVerified: user.kycStatus === 'verified',
      panNumber: user.panNumber,
      aadhaarNumber: user.aadhaarNumber,
      verificationMessage:
        user.kycStatus === 'verified'
          ? 'KYC Status: Fully Verified with PAN & Aadhaar'
          : 'KYC Verification Pending',
    });
  } catch (error) {
    return sendError(res, `Failed to get KYC status: ${error.message}`, 500);
  }
};

/**
 * @desc    Submit KYC documents for verification
 * @route   POST /api/v1/user/kyc/submit
 * @access  Private
 */
export const submitKyc = async (req, res) => {
  try {
    const { panNumber, aadhaarNumber } = req.body;

    if (!panNumber || !aadhaarNumber) {
      return sendError(res, 'Both PAN number and Aadhaar number are required for KYC submission.', 400);
    }

    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    if (!panRegex.test(panNumber.toUpperCase())) {
      return sendError(res, 'Invalid PAN format. Standard format is 5 uppercase letters, 4 digits, 1 uppercase letter.', 400);
    }

    const cleanAadhaar = aadhaarNumber.replace(/\s+/g, '');
    if (cleanAadhaar.length !== 12 && !cleanAadhaar.includes('•')) {
      return sendError(res, 'Invalid Aadhaar number. Must be a 12-digit number.', 400);
    }

    const user = await User.findById(req.user._id);
    user.panNumber = panNumber.toUpperCase();
    user.aadhaarNumber = `•••• •••• ${cleanAadhaar.slice(-4)}`;
    user.kycStatus = 'verified'; // auto-verify for smooth demo/development
    await user.save();

    return sendSuccess(res, 'KYC documents submitted and successfully verified.', {
      kycStatus: user.kycStatus,
      panNumber: user.panNumber,
      aadhaarNumber: user.aadhaarNumber,
    });
  } catch (error) {
    return sendError(res, `KYC submission failed: ${error.message}`, 500);
  }
};

/**
 * @desc    Secure Logout API with token invalidation
 * @route   POST /api/v1/user/logout
 * @access  Private
 */
export const logout = async (req, res) => {
  return authLogout(req, res);
};

export const completeProfile = async (req, res) => {
  return authCompleteProfile(req, res);
};

export default {
  getProfile,
  updateProfile,
  getKycStatus,
  submitKyc,
  logout,
  completeProfile,
};
