import User from '../models/User.js';
import Referral from '../models/Referral.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

/**
 * @desc    Get user's unique referral code, shareable link and statistics
 * @route   GET /api/v1/referrals/my-code
 * @access  Private
 */
const getMyReferralCode = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user.referralCode) {
      user.referralCode = `GOLD${Math.floor(100000 + Math.random() * 900000)}`;
      await user.save();
    }

    const referrals = await Referral.find({ referrerId: user._id });
    const successfulCount = referrals.filter((r) => r.status === 'rewarded' || r.status === 'completed').length;
    const totalEarned = successfulCount * 1000;

    return sendSuccess(res, 'Referral code and statistics retrieved', {
      referralCode: user.referralCode,
      shareableLink: `https://golden.app/join/${user.referralCode}`,
      shareText: `Save in pure 24K Gold! Use my invite code ${user.referralCode} to sign up and get up to ₹1000 assured bonus gold: https://golden.app/join/${user.referralCode}`,
      rewardPerReferral: 1000,
      totalReferralsCount: referrals.length,
      successfulReferralsCount: successfulCount,
      totalEarnedAmount: totalEarned,
      campaignBanner: {
        title: 'Win Assured ₹1000',
        subtitle: 'For every successful referral you bring in!',
      },
    });
  } catch (error) {
    return sendError(res, `Failed to get referral details: ${error.message}`, 500);
  }
};

/**
 * @desc    Apply a friend's referral code
 * @route   POST /api/v1/referrals/apply
 * @access  Private
 */
const applyReferralCode = async (req, res) => {
  try {
    const { referralCode } = req.body;
    if (!referralCode) {
      return sendError(res, 'Referral code is required.', 400);
    }

    const cleanCode = referralCode.trim().toUpperCase();
    const user = await User.findById(req.user._id);

    if (user.referredBy) {
      return sendError(res, 'You have already applied a referral code.', 400);
    }

    if (user.referralCode === cleanCode) {
      return sendError(res, 'You cannot apply your own referral code.', 400);
    }

    const referrer = await User.findOne({ referralCode: cleanCode });
    if (!referrer) {
      return sendError(res, 'Invalid referral code. Please verify the code and try again.', 404);
    }

    user.referredBy = cleanCode;
    user.gullakCashBalance += 50.00; // instant ₹50 welcome reward
    await user.save();

    await Referral.create({
      referrerId: referrer._id,
      refereeId: user._id,
      referralCode: cleanCode,
      status: 'completed',
      rewardAmount: 1000.0,
    });

    return sendSuccess(res, 'Referral code successfully applied! ₹50 bonus credited to your Gullak Cash.', {
      bonusCredited: 50.00,
      referrerName: referrer.fullName,
      updatedGullakCashBalance: user.gullakCashBalance,
    });
  } catch (error) {
    return sendError(res, `Failed to apply referral code: ${error.message}`, 500);
  }
};

/**
 * @desc    Get user's referral history
 * @route   GET /api/v1/referrals/history
 * @access  Private
 */
const getReferralHistory = async (req, res) => {
  try {
    const referrals = await Referral.find({ referrerId: req.user._id })
      .populate('refereeId', 'fullName phoneNumber createdAt')
      .sort({ createdAt: -1 });

    return sendSuccess(res, 'Referral history retrieved successfully', referrals);
  } catch (error) {
    return sendError(res, `Failed to fetch referral history: ${error.message}`, 500);
  }
};

export {
  getMyReferralCode,
  applyReferralCode,
  getReferralHistory,
};
