import { v4 as uuidv4 } from 'uuid';
import LiveRate from '../models/LiveRate.js';
import PriceHistory from '../models/PriceHistory.js';
import { DEFAULT_RATES, TAX, PRICE_LOCK_DURATION_SECONDS } from '../config/constants.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

// In-memory price locks cache: quoteId -> { metal, ratePerGram, expiresAt, basePrice, gstAmount }
export const priceLocks = new Map();

/**
 * Clean up expired price locks from in-memory cache to prevent memory leaks
 */
export const pruneExpiredPriceLocks = () => {
  const now = Date.now();
  for (const [quoteId, lock] of priceLocks.entries()) {
    if (lock.expiresAt && new Date(lock.expiresAt).getTime() <= now) {
      priceLocks.delete(quoteId);
    }
  }
};

/**
 * @desc    Get live buying and selling rates for Gold and Silver
 * @route   GET /api/v1/rates/live
 * @access  Public
 */
export const getLiveRates = async (req, res) => {
  try {
    let goldRate = await LiveRate.findOne({ metal: 'gold' });
    let silverRate = await LiveRate.findOne({ metal: 'silver' });

    // Fallback defaults if not yet seeded
    if (!goldRate) {
      goldRate = DEFAULT_RATES.GOLD;
    }
    if (!silverRate) {
      silverRate = DEFAULT_RATES.SILVER;
    }

    const formatRateResponse = (metalDoc, metalName) => {
      const buyPrice = metalDoc.buyPricePerGram;
      const sellPrice = metalDoc.sellPricePerGram;
      const gstPercentage = metalDoc.gstPercentage || TAX.GST_PERCENTAGE;
      const baseBuyPrice = Math.round((buyPrice / (1 + gstPercentage / 100)) * 100) / 100;
      const gstAmount = Math.round((buyPrice - baseBuyPrice) * 100) / 100;

      return {
        metal: metalName,
        purity: metalDoc.purity,
        buyPricePerGram: buyPrice,
        baseBuyPricePerGram: baseBuyPrice,
        gstPercentage: gstPercentage,
        gstAmountPerGram: gstAmount,
        sellPricePerGram: sellPrice,
        spreadPerGram: Math.round((buyPrice - sellPrice) * 100) / 100,
        changeTodayPercentage: metalDoc.changeTodayPercentage,
        changeValue: metalDoc.changeValue,
        marketStatus: metalDoc.marketStatus || 'open',
        lastUpdatedAt: metalDoc.lastUpdatedAt || new Date(),
        currency: 'INR',
        unit: 'gram',
      };
    };

    return sendSuccess(res, 'Live rates fetched successfully', {
      gold: formatRateResponse(goldRate, 'gold'),
      silver: formatRateResponse(silverRate, 'silver'),
      taxNotice: 'Prices are live and include applicable 3% GST. Rates may change based on market conditions.',
    });
  } catch (error) {
    return sendError(res, `Failed to fetch live rates: ${error.message}`, 500);
  }
};

/**
 * @desc    Generate a 5-minute price lock quote for purchasing
 * @route   POST /api/v1/rates/lock-quote
 * @access  Public
 */
export const getPriceLockQuote = async (req, res) => {
  try {
    const { metal = 'gold' } = req.body;
    const cleanMetal = metal.toLowerCase();

    // Auto-prune stale price locks
    pruneExpiredPriceLocks();

    if (!['gold', 'silver'].includes(cleanMetal)) {
      return sendError(res, 'Invalid metal type. Must be "gold" or "silver".', 400);
    }

    const rateDoc = await LiveRate.findOne({ metal: cleanMetal });
    const currentRate = rateDoc ? rateDoc.buyPricePerGram : DEFAULT_RATES[cleanMetal.toUpperCase()].buyPricePerGram;

    const quoteId = `QUOTE-${uuidv4()}`;
    const expiresAt = new Date(Date.now() + PRICE_LOCK_DURATION_SECONDS * 1000);

    const quoteData = {
      quoteId,
      metal: cleanMetal,
      ratePerGram: currentRate,
      gstPercentage: TAX.GST_PERCENTAGE,
      lockedAt: new Date(),
      expiresAt,
      durationSeconds: PRICE_LOCK_DURATION_SECONDS,
    };

    priceLocks.set(quoteId, quoteData);

    return sendSuccess(res, `Price locked for ${PRICE_LOCK_DURATION_SECONDS / 60} minutes`, quoteData);
  } catch (error) {
    return sendError(res, `Failed to generate price lock: ${error.message}`, 500);
  }
};

/**
 * @desc    Get historical price charts
 * @route   GET /api/v1/rates/history
 * @access  Public
 */
export const getPriceHistory = async (req, res) => {
  try {
    const { metal = 'gold', range = '6M' } = req.query;
    const cleanMetal = metal.toLowerCase();
    const cleanRange = range.toUpperCase();

    if (!['gold', 'silver'].includes(cleanMetal)) {
      return sendError(res, 'Invalid metal type. Must be "gold" or "silver".', 400);
    }

    if (!['1D', '1W', '1M', '6M', '1Y', 'ALL'].includes(cleanRange)) {
      return sendError(res, 'Invalid timeframe range. Allowed: 1D, 1W, 1M, 6M, 1Y, ALL.', 400);
    }

    let historyDoc = await PriceHistory.findOne({ metal: cleanMetal, timeframe: cleanRange });

    // Fallback if specific timeframe wasn't seeded yet
    if (!historyDoc) {
      historyDoc = await PriceHistory.findOne({ metal: cleanMetal });
    }

    if (!historyDoc) {
      // Default sample trajectory
      const defaultPoints = cleanMetal === 'gold'
        ? [13800, 14950, 15500, 13400, 12860, 13600, 14200, 15100, 14700, 14370.20]
        : [88.5, 89.2, 88.0, 90.1, 89.4, 91.0, 90.2, 91.8, 91.2, 92.14];

      return sendSuccess(res, 'Price history fetched successfully', {
        metal: cleanMetal,
        timeframe: cleanRange,
        highPrice: cleanMetal === 'gold' ? 15500.00 : 92.14,
        lowPrice: cleanMetal === 'gold' ? 12860.00 : 88.00,
        avgPrice: cleanMetal === 'gold' ? 14160.00 : 90.20,
        changePercentage: cleanMetal === 'gold' ? 4.13 : 4.11,
        points: defaultPoints.map((val, idx) => ({
          timestamp: new Date(Date.now() - (defaultPoints.length - idx) * 15 * 24 * 60 * 60 * 1000),
          price: val,
        })),
      });
    }

    return sendSuccess(res, 'Price history fetched successfully', historyDoc);
  } catch (error) {
    return sendError(res, `Failed to fetch price history: ${error.message}`, 500);
  }
};

/**
 * @desc    Update live rates (Admin / Market simulation)
 * @route   POST /api/v1/rates/update
 * @access  Public
 */
export const updateLiveRate = async (req, res) => {
  try {
    const { metal, buyPricePerGram, sellPricePerGram, changeTodayPercentage, changeValue } = req.body;

    if (!metal || !buyPricePerGram || !sellPricePerGram) {
      return sendError(res, 'metal, buyPricePerGram and sellPricePerGram are required.', 400);
    }

    const cleanMetal = metal.toLowerCase();
    let rateDoc = await LiveRate.findOne({ metal: cleanMetal });

    if (!rateDoc) {
      rateDoc = new LiveRate({ metal: cleanMetal });
    }

    rateDoc.buyPricePerGram = buyPricePerGram;
    rateDoc.sellPricePerGram = sellPricePerGram;
    if (changeTodayPercentage !== undefined) rateDoc.changeTodayPercentage = changeTodayPercentage;
    if (changeValue !== undefined) rateDoc.changeValue = changeValue;
    rateDoc.lastUpdatedAt = new Date();

    await rateDoc.save();

    return sendSuccess(res, `Live rate updated for ${cleanMetal}`, rateDoc);
  } catch (error) {
    return sendError(res, `Failed to update rate: ${error.message}`, 500);
  }
};

export default {
  getLiveRates,
  getPriceLockQuote,
  getPriceHistory,
  updateLiveRate,
  priceLocks,
};
