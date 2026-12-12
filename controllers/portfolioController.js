import User from '../models/User.js';
import LiveRate from '../models/LiveRate.js';
import GullakGoal from '../models/GullakGoal.js';
import Transaction from '../models/Transaction.js';
import { DEFAULT_RATES } from '../config/constants.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

/**
 * @desc    Get aggregated total portfolio summary across Gold and Silver
 * @route   GET /api/v1/portfolio/summary
 * @access  Private
 */
const getPortfolioSummary = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 'User not found.', 404);
    }

    const goldRateDoc = await LiveRate.findOne({ metal: 'gold' });
    const silverRateDoc = await LiveRate.findOne({ metal: 'silver' });

    const goldLiveRate = goldRateDoc ? goldRateDoc.buyPricePerGram : DEFAULT_RATES.GOLD.buyPricePerGram;
    const silverLiveRate = silverRateDoc ? silverRateDoc.buyPricePerGram : DEFAULT_RATES.SILVER.buyPricePerGram;

    const goldGrams = user.goldVaultBalanceGrams || 0;
    const goldInvested = user.totalGoldInvestedAmount || 0;
    const goldCurrentValue = Math.round(goldGrams * goldLiveRate * 100) / 100;
    const goldGain = Math.round((goldCurrentValue - goldInvested) * 100) / 100;
    const goldGainPct = goldInvested > 0 ? Math.round((goldGain / goldInvested) * 10000) / 100 : 0;
    const goldAvgPrice = goldGrams > 0 ? Math.round((goldInvested / goldGrams) * 100) / 100 : 0;

    const silverGrams = user.silverVaultBalanceGrams || 0;
    const silverInvested = user.totalSilverInvestedAmount || 0;
    const silverCurrentValue = Math.round(silverGrams * silverLiveRate * 100) / 100;
    const silverGain = Math.round((silverCurrentValue - silverInvested) * 100) / 100;
    const silverGainPct = silverInvested > 0 ? Math.round((silverGain / silverInvested) * 10000) / 100 : 0;
    const silverAvgPrice = silverGrams > 0 ? Math.round((silverInvested / silverGrams) * 100) / 100 : 0;

    const totalPortfolioValue = Math.round((goldCurrentValue + silverCurrentValue) * 100) / 100;
    const totalInvested = Math.round((goldInvested + silverInvested) * 100) / 100;
    const totalGain = Math.round((totalPortfolioValue - totalInvested) * 100) / 100;
    const totalGainPct = totalInvested > 0 ? Math.round((totalGain / totalInvested) * 10000) / 100 : 0;

    return sendSuccess(res, 'Portfolio summary retrieved successfully', {
      totalPortfolioValue,
      totalInvested,
      totalGain,
      totalGainPercentage: totalGainPct,
      gullakCashBalance: user.gullakCashBalance ?? 0.00,
      gold: {
        grams: goldGrams,
        liveRate: goldLiveRate,
        currentValue: goldCurrentValue,
        investedAmount: goldInvested,
        gainAmount: goldGain,
        gainPercentage: goldGainPct,
        averagePricePerGram: goldAvgPrice,
      },
      silver: {
        grams: silverGrams,
        liveRate: silverLiveRate,
        currentValue: silverCurrentValue,
        investedAmount: silverInvested,
        gainAmount: silverGain,
        gainPercentage: silverGainPct,
        averagePricePerGram: silverAvgPrice,
      },
      lowestPriceBanner: {
        title: 'Lowest Gold Price in Last 6 Months',
        badge: 'INVEST SMARTER',
        subtitle: 'Best time to buy and grow your savings.',
        lowestRate: 12860.00,
        lowestDate: '15 Aug 2026',
        discountBonusNotice: 'Get Extra 5% Gold FREE',
      },
    });
  } catch (error) {
    return sendError(res, `Failed to fetch portfolio: ${error.message}`, 500);
  }
};

/**
 * @desc    Get detailed holdings & goal allocations for specific metal (Gold or Silver)
 * @route   GET /api/v1/portfolio/metal/:metalType
 * @access  Private
 */
const getMetalHoldings = async (req, res) => {
  try {
    const metal = req.params.metalType.toLowerCase();
    if (!['gold', 'silver'].includes(metal)) {
      return sendError(res, 'Invalid metal type. Must be "gold" or "silver".', 400);
    }

    const user = await User.findById(req.user._id);
    const rateDoc = await LiveRate.findOne({ metal });
    const liveRate = rateDoc ? rateDoc.buyPricePerGram : DEFAULT_RATES[metal.toUpperCase()].buyPricePerGram;

    const isGold = metal === 'gold';
    const grams = isGold ? user.goldVaultBalanceGrams : user.silverVaultBalanceGrams;
    const invested = isGold ? user.totalGoldInvestedAmount : user.totalSilverInvestedAmount;
    const currentValue = Math.round(grams * liveRate * 100) / 100;
    const gain = Math.round((currentValue - invested) * 100) / 100;
    const gainPct = invested > 0 ? Math.round((gain / invested) * 10000) / 100 : 0;
    const avgPrice = grams > 0 ? Math.round((invested / grams) * 100) / 100 : 0;

    // Fetch active user goals for this metal
    const goals = await GullakGoal.find({ userId: user._id, metal }).sort({ createdAt: -1 });

    const allocatedGrams = goals.reduce((acc, g) => acc + (g.savedGrams || 0), 0);
    const freeGrams = Math.max(0, parseFloat((grams - allocatedGrams).toFixed(4)));
    const freeValue = Math.round(freeGrams * liveRate * 100) / 100;

    const goalAllocations = goals.map((g) => ({
      id: g._id,
      title: g.title,
      prefix: g.prefix,
      grams: g.savedGrams,
      targetAmount: g.targetAmount,
      savedAmount: g.savedAmount,
      progressPercentage: g.progressPercentage,
      cleanImageAsset: g.cleanImageAsset,
      tag: g.frequency ? `Active ${g.frequency}` : 'Active',
      status: g.status,
    }));

    // Add flexible/free unallocated gold item matching frontend
    goalAllocations.push({
      id: 'free-flexible-balance',
      title: `Flexible (Free) ${isGold ? 'Gold' : 'Silver'}`,
      prefix: '',
      grams: freeGrams,
      targetAmount: 0,
      savedAmount: freeValue,
      progressPercentage: 100,
      cleanImageAsset: null,
      tag: `Free ${isGold ? 'Gold' : 'Silver'}`,
      status: 'active',
    });

    const defaultChartPoints = isGold
      ? [11500, 11620, 11480, 11750, 11600, 11890, 11780, 12050, 11980, 12177.31]
      : [2750, 2820, 2790, 2890, 2950, 3020, 3110, 3180, 3210, 3270.97];

    return sendSuccess(res, `${metal.toUpperCase()} holdings retrieved successfully`, {
      metal,
      metalTitle: isGold ? 'Gold (24K)' : 'Silver (999)',
      grams,
      liveRate,
      currentValue,
      investedAmount: invested,
      gainAmount: gain,
      gainPercentage: gainPct,
      averagePricePerGram: avgPrice,
      allocatedGrams,
      freeUnallocatedGrams: freeGrams,
      goalAllocations,
      chartPoints: defaultChartPoints,
    });
  } catch (error) {
    return sendError(res, `Failed to fetch metal holdings: ${error.message}`, 500);
  }
};

/**
 * @desc    Get complete portfolio investment statement
 * @route   GET /api/v1/portfolio/statement
 * @access  Private
 */
const getStatement = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const transactions = await Transaction.find({ userId: user._id }).sort({ createdAt: -1 });

    return sendSuccess(res, 'Portfolio statement generated successfully', {
      user: {
        name: user.fullName,
        phone: `${user.countryCode} ${user.phoneNumber}`,
        pan: user.panNumber,
        kycStatus: user.kycStatus,
      },
      holdings: {
        goldGrams: user.goldVaultBalanceGrams,
        silverGrams: user.silverVaultBalanceGrams,
        gullakCashBalance: user.gullakCashBalance,
        totalGoldInvested: user.totalGoldInvestedAmount,
        totalSilverInvested: user.totalSilverInvestedAmount,
      },
      transactionsCount: transactions.length,
      transactions,
      generatedAt: new Date(),
    });
  } catch (error) {
    return sendError(res, `Failed to generate statement: ${error.message}`, 500);
  }
};

export {
  getPortfolioSummary,
  getMetalHoldings,
  getStatement,
};
