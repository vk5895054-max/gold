import Reward from '../models/Reward.js';
import User from '../models/User.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

/**
 * @desc    Get user's rewards and scratch cards
 * @route   GET /api/v1/rewards
 * @access  Private
 */
const getRewards = async (req, res) => {
  try {
    const rewards = await Reward.find({ userId: req.user._id }).sort({ isClaimed: 1, createdAt: -1 });

    const activeCount = rewards.filter((r) => !r.isClaimed).length;

    return sendSuccess(res, 'Rewards retrieved successfully', {
      rewards,
      activeScratchCardsCount: activeCount,
      giftBoxNotice: '🎁 Rewards & Gifts: Scratch cards active!',
    });
  } catch (error) {
    return sendError(res, `Failed to fetch rewards: ${error.message}`, 500);
  }
};

/**
 * @desc    Claim or scratch a reward card
 * @route   POST /api/v1/rewards/:id/claim
 * @access  Private
 */
const claimReward = async (req, res) => {
  try {
    const reward = await Reward.findOne({ _id: req.params.id, userId: req.user._id });
    if (!reward) {
      return sendError(res, 'Reward card not found.', 404);
    }

    if (reward.isClaimed) {
      return sendError(res, 'This reward card has already been claimed.', 400);
    }

    reward.isClaimed = true;
    reward.claimedAt = new Date();
    await reward.save();

    const user = await User.findById(req.user._id);

    // Credit reward benefit
    if (reward.amount > 0) {
      user.gullakCashBalance = Math.round((user.gullakCashBalance + reward.amount) * 100) / 100;
    }
    if (reward.goldGrams > 0) {
      user.goldVaultBalanceGrams = parseFloat((user.goldVaultBalanceGrams + reward.goldGrams).toFixed(4));
    }
    await user.save();

    return sendSuccess(res, `Congratulations! You unlocked ${reward.title}`, {
      reward,
      creditedAmount: reward.amount,
      creditedGoldGrams: reward.goldGrams,
      updatedGullakCash: user.gullakCashBalance,
      updatedGoldVault: user.goldVaultBalanceGrams,
    });
  } catch (error) {
    return sendError(res, `Failed to claim reward: ${error.message}`, 500);
  }
};

export {
  getRewards,
  claimReward,
};
