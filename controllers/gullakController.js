import GullakGoal from '../models/GullakGoal.js';
import User from '../models/User.js';
import LiveRate from '../models/LiveRate.js';
import Transaction from '../models/Transaction.js';
import { GULLAK_CATALOG, DEFAULT_RATES } from '../config/constants.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

/**
 * @desc    Get master preset catalog of Gullak goals
 * @route   GET /api/v1/gullak/catalog
 * @access  Public
 */
export const getCatalog = async (req, res) => {
  return sendSuccess(res, 'Gullak goals catalog fetched successfully', GULLAK_CATALOG);
};

/**
 * @desc    Get all active and saved goals for current user
 * @route   GET /api/v1/gullak/goals
 * @access  Private
 */
export const getUserGoals = async (req, res) => {
  try {
    const goals = await GullakGoal.find({ userId: req.user._id }).sort({ createdAt: -1 });

    const totalSavedAmount = goals.reduce((acc, g) => acc + (g.savedAmount || 0), 0);
    const totalSavedGrams = goals.reduce((acc, g) => acc + (g.savedGrams || 0), 0);

    return sendSuccess(res, 'User goals retrieved successfully', {
      goals,
      summary: {
        totalGoalsCount: goals.length,
        activeGoalsCount: goals.filter((g) => g.status === 'active').length,
        totalSavedAmount: Math.round(totalSavedAmount * 100) / 100,
        totalSavedGrams: parseFloat(totalSavedGrams.toFixed(4)),
      },
    });
  } catch (error) {
    return sendError(res, `Failed to fetch goals: ${error.message}`, 500);
  }
};

/**
 * @desc    Create a new Gullak saving goal
 * @route   POST /api/v1/gullak/goals
 * @access  Private
 */
export const createGoal = async (req, res) => {
  try {
    const {
      categoryId = 'custom',
      prefix = '',
      title,
      description = '',
      targetAmount,
      frequency = 'Daily',
      initialDeposit = 0,
      autoDebitEnabled = true,
      autoDebitAmount = 100,
    } = req.body;

    if (!title || !targetAmount) {
      return sendError(res, 'Title and targetAmount are required to setup a goal.', 400);
    }

    // Match preset metadata if category exists
    const preset = GULLAK_CATALOG.find((g) => g.id === categoryId);

    const goal = new GullakGoal({
      userId: req.user._id,
      categoryId,
      prefix: prefix || (preset ? preset.prefix : ''),
      title: title || (preset ? preset.title : 'My Goal'),
      description: description || (preset ? preset.description : ''),
      cleanImageAsset: preset ? preset.cleanImageAsset : 'assets/clean_custom.png',
      titleColor: preset ? preset.titleColor : '#7C2D12',
      gradientColors: preset ? preset.gradientColors : ['#FFF7ED', '#FFEDD5'],
      targetAmount: parseFloat(targetAmount),
      frequency,
      autoDebitEnabled,
      autoDebitAmount: parseFloat(autoDebitAmount),
      savedAmount: 0,
      savedGrams: 0,
      status: 'active',
    });

    // Handle initial deposit if specified (funded from verified Gullak Cash balance)
    if (initialDeposit && parseFloat(initialDeposit) > 0) {
      const depositAmt = parseFloat(initialDeposit);
      const goldRateDoc = await LiveRate.findOne({ metal: 'gold' });
      const currentRate = goldRateDoc ? goldRateDoc.buyPricePerGram : DEFAULT_RATES.GOLD.buyPricePerGram;
      const depositGrams = parseFloat((depositAmt / currentRate).toFixed(4));

      // Atomically debit Gullak cash wallet and credit vault gold balance
      const updatedUser = await User.findOneAndUpdate(
        { _id: req.user._id, gullakCashBalance: { $gte: depositAmt } },
        {
          $inc: {
            gullakCashBalance: -depositAmt,
            goldVaultBalanceGrams: depositGrams,
            totalGoldInvestedAmount: depositAmt,
          },
        },
        { new: true }
      );

      if (!updatedUser) {
        return sendError(
          res,
          'Insufficient Gullak Cash balance for initial deposit. Please create goal with zero initial deposit or add wallet funds.',
          400
        );
      }

      goal.savedAmount = depositAmt;
      goal.savedGrams = depositGrams;

      // Record transaction
      await Transaction.create({
        userId: req.user._id,
        orderId: `GLD-GL-${Date.now().toString().slice(-7)}`,
        type: 'gullak_sip',
        metal: 'gold',
        title: `Goal Setup Deposit: ${goal.title}`,
        grams: depositGrams,
        amount: depositAmt,
        ratePerGram: currentRate,
        isCredit: false,
        status: 'completed',
        destinationDetails: `Gullak Goal: ${goal.title}`,
        gullakGoalId: goal._id,
        goalName: goal.title,
        paymentMethod: 'ORO_POCKET',
      });
    }

    await goal.save();

    return sendSuccess(res, 'Goal created successfully', goal, 201);
  } catch (error) {
    return sendError(res, `Failed to create goal: ${error.message}`, 500);
  }
};

/**
 * @desc    Get single goal details and contribution history
 * @route   GET /api/v1/gullak/goals/:id
 * @access  Private
 */
export const getGoalById = async (req, res) => {
  try {
    const goal = await GullakGoal.findOne({ _id: req.params.id, userId: req.user._id });
    if (!goal) {
      return sendError(res, 'Goal not found.', 404);
    }

    const transactions = await Transaction.find({
      userId: req.user._id,
      gullakGoalId: goal._id,
    }).sort({ createdAt: -1 });

    return sendSuccess(res, 'Goal details fetched successfully', {
      goal,
      transactions,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch goal: ${error.message}`, 500);
  }
};

/**
 * @desc    Update Gullak goal
 * @route   PUT /api/v1/gullak/goals/:id
 * @access  Private
 */
export const updateGoal = async (req, res) => {
  try {
    const { targetAmount, frequency, autoDebitEnabled, autoDebitAmount, status, title } = req.body;
    const goal = await GullakGoal.findOne({ _id: req.params.id, userId: req.user._id });

    if (!goal) {
      return sendError(res, 'Goal not found.', 404);
    }

    if (title !== undefined) goal.title = title;
    if (targetAmount !== undefined) goal.targetAmount = parseFloat(targetAmount);
    if (frequency !== undefined) goal.frequency = frequency;
    if (autoDebitEnabled !== undefined) goal.autoDebitEnabled = autoDebitEnabled;
    if (autoDebitAmount !== undefined) goal.autoDebitAmount = parseFloat(autoDebitAmount);
    if (status !== undefined) goal.status = status;

    await goal.save();

    return sendSuccess(res, 'Goal updated successfully', goal);
  } catch (error) {
    return sendError(res, `Failed to update goal: ${error.message}`, 500);
  }
};

/**
 * @desc    Deposit amount into a specific Gullak goal
 * @route   POST /api/v1/gullak/goals/:id/deposit
 * @access  Private
 */
export const depositToGoal = async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || parseFloat(amount) <= 0) {
      return sendError(res, 'Valid deposit amount in INR is required.', 400);
    }

    const goal = await GullakGoal.findOne({ _id: req.params.id, userId: req.user._id });
    if (!goal) {
      return sendError(res, 'Goal not found.', 404);
    }

    const depositAmt = parseFloat(amount);
    const goldRateDoc = await LiveRate.findOne({ metal: 'gold' });
    const currentRate = goldRateDoc ? goldRateDoc.buyPricePerGram : DEFAULT_RATES.GOLD.buyPricePerGram;
    const depositGrams = parseFloat((depositAmt / currentRate).toFixed(4));

    // Atomically debit Gullak cash wallet and credit vault gold balance
    const updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, gullakCashBalance: { $gte: depositAmt } },
      {
        $inc: {
          gullakCashBalance: -depositAmt,
          goldVaultBalanceGrams: depositGrams,
          totalGoldInvestedAmount: depositAmt,
        },
      },
      { new: true }
    );

    if (!updatedUser) {
      const currentUser = await User.findById(req.user._id);
      return sendError(
        res,
        `Insufficient Gullak Cash balance (Available: ₹${currentUser?.gullakCashBalance || 0}). Please add funds or buy gold via order checkout.`,
        400
      );
    }

    goal.savedAmount = Math.round((goal.savedAmount + depositAmt) * 100) / 100;
    goal.savedGrams = parseFloat((goal.savedGrams + depositGrams).toFixed(4));
    if (goal.savedAmount >= goal.targetAmount) {
      goal.status = 'completed';
    }
    await goal.save();

    // Record transaction
    const transaction = await Transaction.create({
      userId: req.user._id,
      orderId: `GLD-DEP-${Date.now().toString().slice(-7)}`,
      type: 'gullak_sip',
      metal: 'gold',
      title: `Added to ${goal.title}`,
      grams: depositGrams,
      amount: depositAmt,
      ratePerGram: currentRate,
      isCredit: false,
      status: 'completed',
      destinationDetails: `Gullak Goal: ${goal.title}`,
      gullakGoalId: goal._id,
      goalName: goal.title,
      paymentMethod: 'ORO_POCKET',
    });

    return sendSuccess(res, `Successfully deposited ₹${depositAmt} into ${goal.title}`, {
      goal,
      transaction,
      remainingCashBalance: updatedUser.gullakCashBalance,
    });
  } catch (error) {
    return sendError(res, `Deposit failed: ${error.message}`, 500);
  }
};

/**
 * @desc    Withdraw/break Gullak goal and release gold to free balance
 * @route   POST /api/v1/gullak/goals/:id/withdraw
 * @access  Private
 */
export const withdrawFromGoal = async (req, res) => {
  try {
    const goal = await GullakGoal.findOne({ _id: req.params.id, userId: req.user._id });
    if (!goal) {
      return sendError(res, 'Goal not found.', 404);
    }

    const releasedGrams = goal.savedGrams;
    const releasedAmount = goal.savedAmount;

    goal.savedAmount = 0;
    goal.savedGrams = 0;
    goal.status = 'broken';
    await goal.save();

    return sendSuccess(res, `Goal broken. Released ${releasedGrams} gm gold to your flexible balance.`, {
      goal,
      releasedGrams,
      releasedAmount,
    });
  } catch (error) {
    return sendError(res, `Withdrawal failed: ${error.message}`, 500);
  }
};

/**
 * @desc    Delete Gullak goal
 * @route   DELETE /api/v1/gullak/goals/:id
 * @access  Private
 */
export const deleteGoal = async (req, res) => {
  try {
    const goal = await GullakGoal.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!goal) {
      return sendError(res, 'Goal not found.', 404);
    }
    return sendSuccess(res, 'Goal deleted successfully.');
  } catch (error) {
    return sendError(res, `Failed to delete goal: ${error.message}`, 500);
  }
};

export default {
  getCatalog,
  getUserGoals,
  createGoal,
  getGoalById,
  updateGoal,
  depositToGoal,
  withdrawFromGoal,
  deleteGoal,
};
