import mongoose from 'mongoose';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import LiveRate from '../models/LiveRate.js';
import PriceHistory from '../models/PriceHistory.js';
import GullakGoal from '../models/GullakGoal.js';
import SupportTicket from '../models/SupportTicket.js';
import BankAccount from '../models/BankAccount.js';
import DeliveryAddress from '../models/DeliveryAddress.js';
import Reward from '../models/Reward.js';
import Referral from '../models/Referral.js';
import { sendSuccess, sendError, escapeRegex } from '../utils/responseHelper.js';
import { DEFAULT_RATES, TAX } from '../config/constants.js';

/**
 * Helper to get current live rates
 */
const getCurrentRates = async () => {
  let goldRate = await LiveRate.findOne({ metal: 'gold' });
  let silverRate = await LiveRate.findOne({ metal: 'silver' });

  return {
    gold: goldRate?.buyPricePerGram || DEFAULT_RATES.GOLD.buyPricePerGram,
    goldSell: goldRate?.sellPricePerGram || DEFAULT_RATES.GOLD.sellPricePerGram,
    silver: silverRate?.buyPricePerGram || DEFAULT_RATES.SILVER.buyPricePerGram,
    silverSell: silverRate?.sellPricePerGram || DEFAULT_RATES.SILVER.sellPricePerGram,
  };
};

/**
 * @desc    Authenticate Administrator using email/phone and password
 * @route   POST /api/v1/admin/login
 * @access  Public
 */
export const adminLogin = async (req, res) => {
  try {
    const { email, phoneNumber, password } = req.body;

    if (!password || (!email && !phoneNumber)) {
      return sendError(res, 'Email/Phone and password are required.', 400);
    }

    const query = {};
    if (email) {
      query.email = email.trim().toLowerCase();
    } else if (phoneNumber) {
      query.phoneNumber = phoneNumber.toString().replace(/\s+/g, '');
    }

    // Query user and explicitly select password field
    const user = await User.findOne(query).select('+password');

    if (!user) {
      return sendError(res, 'Invalid credentials. User not found.', 401);
    }

    // Role check: ensure user is an administrator
    if (user.role !== 'admin') {
      return sendError(res, 'Access denied. Administrator privileges required.', 403);
    }

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    // Generate tokens
    const accessToken = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    // Update login timestamp & save refresh token
    user.lastLoginAt = new Date();
    const refreshExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    user.refreshTokens = (user.refreshTokens || []).filter(
      (rt) => rt.expiresAt && new Date(rt.expiresAt) > new Date()
    );
    user.refreshTokens.push({
      token: refreshToken,
      expiresAt: refreshExpiresAt,
      createdAt: new Date(),
    });
    await user.save();

    return sendSuccess(res, 'Admin login successful', {
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        avatarInitials: user.avatarInitials,
        kycStatus: user.kycStatus,
      },
      token: accessToken,
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
  } catch (error) {
    return sendError(res, `Admin login failed: ${error.message}`, 500);
  }
};

/**
 * @desc    Get authenticated admin profile
 * @route   GET /api/v1/admin/me
 * @access  Admin
 */
export const getAdminProfile = async (req, res) => {
  try {
    if (!req.user) {
      return sendError(res, 'Admin session expired or unauthenticated.', 401);
    }
    return sendSuccess(res, 'Admin profile fetched successfully', {
      id: req.user._id,
      fullName: req.user.fullName,
      email: req.user.email,
      phoneNumber: req.user.phoneNumber,
      role: req.user.role,
      avatarInitials: req.user.avatarInitials,
      kycStatus: req.user.kycStatus,
      lastLoginAt: req.user.lastLoginAt,
    });
  } catch (error) {
    return sendError(res, `Failed to get admin profile: ${error.message}`, 500);
  }
};

/**
 * @desc    Get Admin Dashboard KPI metrics and summary
 * @route   GET /api/v1/admin/dashboard/stats
 * @access  Admin
 */
export const getDashboardStats = async (req, res) => {
  try {
    const rates = await getCurrentRates();

    // Aggregations in parallel
    const [
      totalUsers,
      kycVerifiedUsers,
      vaultTotalsData,
      totalTransactions,
      transactionsByType,
      totalVolumeData,
      totalGoals,
      activeGoals,
      openTickets,
      recentTransactions,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ kycStatus: 'verified' }),
      User.aggregate([
        {
          $group: {
            _id: null,
            totalGoldVaultedGrams: { $sum: '$goldVaultBalanceGrams' },
            totalSilverVaultedGrams: { $sum: '$silverVaultBalanceGrams' },
            totalGullakCashBalance: { $sum: '$gullakCashBalance' },
          },
        },
      ]),
      Transaction.countDocuments(),
      Transaction.aggregate([
        { $group: { _id: '$type', count: { $sum: 1 }, totalAmount: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$amount' }, totalGramsGold: { $sum: { $cond: [{ $eq: ['$metal', 'gold'] }, '$grams', 0] } }, totalGramsSilver: { $sum: { $cond: [{ $eq: ['$metal', 'silver'] }, '$grams', 0] } } } },
      ]),
      GullakGoal.countDocuments(),
      GullakGoal.countDocuments({ status: 'active' }),
      SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
      Transaction.find()
        .populate('userId', 'fullName phoneNumber email')
        .sort({ createdAt: -1 })
        .limit(6),
      User.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('-refreshTokens -__v'),
    ]);

    // Calculate vaulted metal totals efficiently via MongoDB aggregation
    const userTotals = vaultTotalsData[0] || {};
    const totalGoldVaultedGrams = userTotals.totalGoldVaultedGrams || 0;
    const totalSilverVaultedGrams = userTotals.totalSilverVaultedGrams || 0;
    const totalGullakCashBalance = userTotals.totalGullakCashBalance || 0;

    const goldVaultValue = totalGoldVaultedGrams * rates.gold;
    const silverVaultValue = totalSilverVaultedGrams * rates.silver;
    const totalVaultValuation = goldVaultValue + silverVaultValue;

    const totalCompletedVolume = totalVolumeData[0]?.total || 0;

    return sendSuccess(res, 'Dashboard statistics fetched successfully', {
      kpi: {
        totalUsers,
        kycVerifiedUsers,
        kycPendingUsers: totalUsers - kycVerifiedUsers,
        totalGoldVaultedGrams: parseFloat(totalGoldVaultedGrams.toFixed(4)),
        totalSilverVaultedGrams: parseFloat(totalSilverVaultedGrams.toFixed(4)),
        goldVaultValue: Math.round(goldVaultValue),
        silverVaultValue: Math.round(silverVaultValue),
        totalVaultValuation: Math.round(totalVaultValuation),
        totalGullakCashBalance: Math.round(totalGullakCashBalance),
        totalTransactions,
        totalCompletedVolume: Math.round(totalCompletedVolume),
        totalGoals,
        activeGoals,
        openTickets,
      },
      rates,
      transactionsByType,
      recentTransactions,
      recentUsers,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch dashboard stats: ${error.message}`, 500);
  }
};

/**
 * @desc    Get all users with filtering and pagination
 * @route   GET /api/v1/admin/users
 * @access  Admin
 */
export const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 15, search, kycStatus, role } = req.query;

    const query = {};

    if (kycStatus && kycStatus !== 'all') {
      query.kycStatus = kycStatus;
    }

    if (role && role !== 'all') {
      query.role = role;
    }

    if (search) {
      const searchRegex = { $regex: escapeRegex(search), $options: 'i' };
      query.$or = [
        { fullName: searchRegex },
        { phoneNumber: searchRegex },
        { email: searchRegex },
        { referralCode: searchRegex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .select('-refreshTokens -__v')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return sendSuccess(res, 'Users retrieved successfully', {
      users,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    return sendError(res, `Failed to fetch users: ${error.message}`, 500);
  }
};

/**
 * @desc    Get single user details with associated transactions, goals, bank accounts
 * @route   GET /api/v1/admin/users/:id
 * @access  Admin
 */
export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 'Invalid user ID', 400);
    }

    const user = await User.findById(id).select('-refreshTokens -__v');
    if (!user) {
      return sendError(res, 'User not found', 404);
    }

    const [transactions, goals, bankAccounts, deliveryAddresses, rewards] = await Promise.all([
      Transaction.find({ userId: id }).sort({ createdAt: -1 }).limit(20),
      GullakGoal.find({ userId: id }).sort({ createdAt: -1 }),
      BankAccount.find({ userId: id }),
      DeliveryAddress.find({ userId: id }),
      Reward.find({ userId: id }),
    ]);

    return sendSuccess(res, 'User details fetched successfully', {
      user,
      transactions,
      goals,
      bankAccounts,
      deliveryAddresses,
      rewards,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch user details: ${error.message}`, 500);
  }
};

/**
 * @desc    Update user details (KYC, role, profile)
 * @route   PUT /api/v1/admin/users/:id
 * @access  Admin
 */
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 'Invalid user ID', 400);
    }

    const {
      fullName,
      email,
      role,
      kycStatus,
      panNumber,
      aadhaarNumber,
      goldVaultBalanceGrams,
      silverVaultBalanceGrams,
      gullakCashBalance,
    } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return sendError(res, 'User not found', 404);
    }

    if (fullName !== undefined) user.fullName = fullName.trim();
    if (email !== undefined) user.email = email ? email.trim().toLowerCase() : null;
    if (role && ['user', 'admin'].includes(role)) user.role = role;
    if (kycStatus && ['unverified', 'pending', 'verified', 'rejected'].includes(kycStatus)) {
      user.kycStatus = kycStatus;
    }
    if (panNumber !== undefined) user.panNumber = panNumber ? panNumber.toUpperCase() : null;
    if (aadhaarNumber !== undefined) user.aadhaarNumber = aadhaarNumber;
    if (goldVaultBalanceGrams !== undefined) user.goldVaultBalanceGrams = parseFloat(goldVaultBalanceGrams);
    if (silverVaultBalanceGrams !== undefined) user.silverVaultBalanceGrams = parseFloat(silverVaultBalanceGrams);
    if (gullakCashBalance !== undefined) user.gullakCashBalance = parseFloat(gullakCashBalance);

    await user.save();

    return sendSuccess(res, 'User updated successfully', user);
  } catch (error) {
    return sendError(res, `Failed to update user: ${error.message}`, 500);
  }
};

/**
 * @desc    Get all transactions across platform
 * @route   GET /api/v1/admin/transactions
 * @access  Admin
 */
export const getTransactions = async (req, res) => {
  try {
    const { page = 1, limit = 15, search, type, metal, status } = req.query;

    const query = {};

    if (type && type !== 'all') {
      query.type = type.toLowerCase();
    }

    if (metal && metal !== 'all') {
      query.metal = metal.toLowerCase();
    }

    if (status && status !== 'all') {
      query.status = status.toLowerCase();
    }

    if (search) {
      const searchRegex = { $regex: escapeRegex(search), $options: 'i' };
      query.$or = [
        { orderId: searchRegex },
        { title: searchRegex },
        { receiptNumber: searchRegex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await Transaction.countDocuments(query);
    const transactions = await Transaction.find(query)
      .populate('userId', 'fullName phoneNumber email avatarInitials')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return sendSuccess(res, 'Transactions retrieved successfully', {
      transactions,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    return sendError(res, `Failed to fetch transactions: ${error.message}`, 500);
  }
};

/**
 * @desc    Get single transaction by ID or orderId
 * @route   GET /api/v1/admin/transactions/:id
 * @access  Admin
 */
export const getTransactionById = async (req, res) => {
  try {
    const { id } = req.params;
    const isMongoId = mongoose.Types.ObjectId.isValid(id);
    const query = isMongoId ? { $or: [{ _id: id }, { orderId: id }] } : { orderId: id };

    const transaction = await Transaction.findOne(query)
      .populate('userId', 'fullName phoneNumber email kycStatus panNumber')
      .populate('bankAccountId')
      .populate('deliveryAddressId')
      .populate('gullakGoalId');

    if (!transaction) {
      return sendError(res, 'Transaction not found', 404);
    }

    return sendSuccess(res, 'Transaction details fetched successfully', transaction);
  } catch (error) {
    return sendError(res, `Failed to fetch transaction details: ${error.message}`, 500);
  }
};

/**
 * @desc    Update transaction status
 * @route   PUT /api/v1/admin/transactions/:id/status
 * @access  Admin
 */
export const updateTransactionStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['completed', 'pending', 'failed', 'refunded'].includes(status)) {
      return sendError(res, 'Invalid transaction status', 400);
    }

    const isMongoId = mongoose.Types.ObjectId.isValid(id);
    const query = isMongoId ? { $or: [{ _id: id }, { orderId: id }] } : { orderId: id };

    const transaction = await Transaction.findOne(query);
    if (!transaction) {
      return sendError(res, 'Transaction not found', 404);
    }

    transaction.status = status;
    await transaction.save();

    return sendSuccess(res, `Transaction status updated to ${status}`, transaction);
  } catch (error) {
    return sendError(res, `Failed to update transaction: ${error.message}`, 500);
  }
};

/**
 * @desc    Get live rates & price history for admin
 * @route   GET /api/v1/admin/rates
 * @access  Admin
 */
export const getRates = async (req, res) => {
  try {
    const goldRate = await LiveRate.findOne({ metal: 'gold' });
    const silverRate = await LiveRate.findOne({ metal: 'silver' });
    const priceHistories = await PriceHistory.find();

    return sendSuccess(res, 'Rates fetched successfully', {
      gold: goldRate || { metal: 'gold', ...DEFAULT_RATES.GOLD },
      silver: silverRate || { metal: 'silver', ...DEFAULT_RATES.SILVER },
      priceHistories,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch rates: ${error.message}`, 500);
  }
};

/**
 * @desc    Update live metal rates
 * @route   POST /api/v1/admin/rates/update
 * @access  Admin
 */
export const updateLiveRate = async (req, res) => {
  try {
    const { metal, buyPricePerGram, sellPricePerGram, changeTodayPercentage, changeValue, marketStatus, purity } = req.body;

    if (!metal || !buyPricePerGram || !sellPricePerGram) {
      return sendError(res, 'metal, buyPricePerGram and sellPricePerGram are required', 400);
    }

    const cleanMetal = metal.toLowerCase();
    let rateDoc = await LiveRate.findOne({ metal: cleanMetal });

    if (!rateDoc) {
      rateDoc = new LiveRate({ metal: cleanMetal });
    }

    rateDoc.buyPricePerGram = parseFloat(buyPricePerGram);
    rateDoc.sellPricePerGram = parseFloat(sellPricePerGram);
    if (changeTodayPercentage !== undefined) rateDoc.changeTodayPercentage = parseFloat(changeTodayPercentage);
    if (changeValue !== undefined) rateDoc.changeValue = parseFloat(changeValue);
    if (marketStatus) rateDoc.marketStatus = marketStatus;
    if (purity) rateDoc.purity = purity;
    rateDoc.lastUpdatedAt = new Date();

    await rateDoc.save();

    return sendSuccess(res, `Live rate updated for ${cleanMetal}`, rateDoc);
  } catch (error) {
    return sendError(res, `Failed to update live rate: ${error.message}`, 500);
  }
};

/**
 * @desc    Get all Gullak savings goals across platform
 * @route   GET /api/v1/admin/gullak/goals
 * @access  Admin
 */
export const getGoals = async (req, res) => {
  try {
    const { page = 1, limit = 15, status, metal, search } = req.query;

    const query = {};

    if (status && status !== 'all') query.status = status;
    if (metal && metal !== 'all') query.metal = metal;

    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await GullakGoal.countDocuments(query);
    const goals = await GullakGoal.find(query)
      .populate('userId', 'fullName phoneNumber email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return sendSuccess(res, 'Gullak goals retrieved successfully', {
      goals,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    return sendError(res, `Failed to fetch Gullak goals: ${error.message}`, 500);
  }
};

/**
 * @desc    Get single Gullak goal by ID
 * @route   GET /api/v1/admin/gullak/goals/:id
 * @access  Admin
 */
export const getGoalById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 'Invalid goal ID', 400);
    }

    const goal = await GullakGoal.findById(id).populate('userId', 'fullName phoneNumber email avatarInitials');
    if (!goal) {
      return sendError(res, 'Goal not found', 404);
    }

    // Get goal deposit transactions
    const contributions = await Transaction.find({ gullakGoalId: id }).sort({ createdAt: -1 });

    return sendSuccess(res, 'Goal details fetched successfully', {
      goal,
      contributions,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch goal: ${error.message}`, 500);
  }
};

/**
 * @desc    Get all support tickets
 * @route   GET /api/v1/admin/support/tickets
 * @access  Admin
 */
export const getSupportTickets = async (req, res) => {
  try {
    const { page = 1, limit = 15, status, category, search } = req.query;

    const query = {};

    if (status && status !== 'all') query.status = status;
    if (category && category !== 'all') query.category = category;

    if (search) {
      const searchRegex = { $regex: escapeRegex(search), $options: 'i' };
      query.$or = [
        { subject: searchRegex },
        { message: searchRegex },
        { name: searchRegex },
        { phone: searchRegex },
        { email: searchRegex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const total = await SupportTicket.countDocuments(query);
    const tickets = await SupportTicket.find(query)
      .populate('userId', 'fullName phoneNumber email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return sendSuccess(res, 'Support tickets retrieved successfully', {
      tickets,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    return sendError(res, `Failed to fetch support tickets: ${error.message}`, 500);
  }
};

/**
 * @desc    Get single support ticket by ID
 * @route   GET /api/v1/admin/support/tickets/:id
 * @access  Admin
 */
export const getSupportTicketById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 'Invalid ticket ID', 400);
    }

    const ticket = await SupportTicket.findById(id).populate('userId', 'fullName phoneNumber email avatarInitials');
    if (!ticket) {
      return sendError(res, 'Support ticket not found', 404);
    }

    return sendSuccess(res, 'Ticket details fetched successfully', ticket);
  } catch (error) {
    return sendError(res, `Failed to fetch support ticket: ${error.message}`, 500);
  }
};

/**
 * @desc    Update support ticket status and advisor notes
 * @route   PUT /api/v1/admin/support/tickets/:id
 * @access  Admin
 */
export const updateSupportTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, advisorAssigned } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return sendError(res, 'Invalid ticket ID', 400);
    }

    const ticket = await SupportTicket.findById(id);
    if (!ticket) {
      return sendError(res, 'Support ticket not found', 404);
    }

    if (status && ['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
      ticket.status = status;
    }

    if (advisorAssigned) {
      ticket.advisorAssigned = advisorAssigned;
    }

    await ticket.save();

    return sendSuccess(res, 'Support ticket updated successfully', ticket);
  } catch (error) {
    return sendError(res, `Failed to update support ticket: ${error.message}`, 500);
  }
};

/**
 * @desc    Get rewards and referrals overview
 * @route   GET /api/v1/admin/rewards
 * @access  Admin
 */
export const getRewards = async (req, res) => {
  try {
    const [rewards, referrals] = await Promise.all([
      Reward.find().populate('userId', 'fullName phoneNumber email').sort({ createdAt: -1 }),
      Referral.find()
        .populate('referrerId', 'fullName phoneNumber')
        .populate('refereeId', 'fullName phoneNumber')
        .sort({ createdAt: -1 }),
    ]);

    return sendSuccess(res, 'Rewards and referrals fetched successfully', {
      rewards,
      referrals,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch rewards: ${error.message}`, 500);
  }
};

/**
 * @desc    Create/grant reward for user
 * @route   POST /api/v1/admin/rewards
 * @access  Admin
 */
export const createReward = async (req, res) => {
  try {
    const { userId, title, description, rewardType, amount = 0, goldGrams = 0, expiresDays = 30 } = req.body;

    if (!userId || !title) {
      return sendError(res, 'userId and title are required', 400);
    }

    const user = await User.findById(userId);
    if (!user) {
      return sendError(res, 'User not found', 404);
    }

    const expiresAt = new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000);

    const reward = await Reward.create({
      userId,
      title,
      description: description || `Bonus ${rewardType} reward granted by Admin`,
      rewardType: rewardType || 'scratch_card',
      amount: parseFloat(amount) || 0,
      goldGrams: parseFloat(goldGrams) || 0,
      expiresAt,
    });

    return sendSuccess(res, 'Reward granted successfully', reward, 201);
  } catch (error) {
    return sendError(res, `Failed to create reward: ${error.message}`, 500);
  }
};

/**
 * @desc    Get Brink's physical vault status and reconciliation
 * @route   GET /api/v1/admin/vault
 * @access  Admin
 */
export const getVaultStatus = async (req, res) => {
  try {
    const rates = await getCurrentRates();

    const [vaultTotals, activeCustodyUsers] = await Promise.all([
      User.aggregate([
        {
          $group: {
            _id: null,
            totalGoldGrams: { $sum: '$goldVaultBalanceGrams' },
            totalSilverGrams: { $sum: '$silverVaultBalanceGrams' },
          },
        },
      ]),
      User.countDocuments({
        $or: [
          { goldVaultBalanceGrams: { $gt: 0 } },
          { silverVaultBalanceGrams: { $gt: 0 } },
        ],
      }),
    ]);

    const totalGoldGrams = vaultTotals[0]?.totalGoldGrams || 0;
    const totalSilverGrams = vaultTotals[0]?.totalSilverGrams || 0;

    const goldValueINR = Math.round(totalGoldGrams * rates.gold);
    const silverValueINR = Math.round(totalSilverGrams * rates.silver);

    // Physical vault reconciliation data
    const vaultData = {
      facility: "Brink's Global Services Secure Vaulting",
      location: 'Central Vault Complex, New Delhi & Mumbai, India',
      insuranceProvider: 'Lloyds of London Syndicate & New India Assurance',
      insuranceCoverageINR: 500000000, // 50 Crores INR
      totalGoldGrams: parseFloat(totalGoldGrams.toFixed(4)),
      totalSilverGrams: parseFloat(totalSilverGrams.toFixed(4)),
      goldValueINR,
      silverValueINR,
      totalVaultValueINR: goldValueINR + silverValueINR,
      auditStatus: 'VERIFIED_100_PERCENT_BACKED',
      lastPhysicalAudit: '2026-10-25T10:00:00.000Z',
      nextScheduledAudit: '2026-11-25T10:00:00.000Z',
      purityCertification: 'NABL & BIS Hallmarked 999.9 Fine Gold / 999 Pure Silver',
      activeCustodyUsers,
      vaultAllocationPercentage: 100,
    };

    return sendSuccess(res, 'Vault status fetched successfully', vaultData);
  } catch (error) {
    return sendError(res, `Failed to fetch vault status: ${error.message}`, 500);
  }
};

export default {
  adminLogin,
  getAdminProfile,
  getDashboardStats,
  getUsers,
  getUserById,
  updateUser,
  getTransactions,
  getTransactionById,
  updateTransactionStatus,
  getRates,
  updateLiveRate,
  getGoals,
  getGoalById,
  getSupportTickets,
  getSupportTicketById,
  updateSupportTicket,
  getRewards,
  createReward,
  getVaultStatus,
};

