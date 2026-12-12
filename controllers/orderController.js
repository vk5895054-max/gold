import LiveRate from '../models/LiveRate.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import GullakGoal from '../models/GullakGoal.js';
import BankAccount from '../models/BankAccount.js';
import { DEFAULT_RATES, TAX } from '../config/constants.js';
import { priceLocks } from './ratesController.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

// Pending orders store for checkout flow: orderId -> orderDetails
export const pendingOrders = new Map();

/**
 * @desc    Calculate quotation for buying Gold / Silver
 * @route   POST /api/v1/orders/buy/calculate
 * @access  Public (or authenticated)
 */
export const calculateBuyQuote = async (req, res) => {
  try {
    const { metal = 'gold', amount, grams, quoteId } = req.body;
    const cleanMetal = metal.toLowerCase();

    if (!amount && !grams) {
      return sendError(res, 'Please provide either amount in INR or weight in grams.', 400);
    }

    let ratePerGram;
    if (quoteId && priceLocks.has(quoteId)) {
      const lock = priceLocks.get(quoteId);
      if (lock.expiresAt > Date.now() && lock.metal === cleanMetal) {
        ratePerGram = lock.ratePerGram;
      }
    }

    if (!ratePerGram) {
      const liveRate = await LiveRate.findOne({ metal: cleanMetal });
      ratePerGram = liveRate ? liveRate.buyPricePerGram : DEFAULT_RATES[cleanMetal.toUpperCase()].buyPricePerGram;
    }

    let totalAmount, calculatedGrams;
    if (amount) {
      totalAmount = parseFloat(amount);
      calculatedGrams = totalAmount / ratePerGram;
    } else {
      calculatedGrams = parseFloat(grams);
      totalAmount = calculatedGrams * ratePerGram;
    }

    // 3% GST calculation: basePrice + (3% of basePrice) = totalAmount
    // basePrice = totalAmount / 1.03
    const basePrice = totalAmount * (100 / (100 + TAX.GST_PERCENTAGE));
    const gstAmount = totalAmount - basePrice;

    return sendSuccess(res, 'Buy calculation completed', {
      metal: cleanMetal,
      ratePerGram: Math.round(ratePerGram * 100) / 100,
      grams: parseFloat(calculatedGrams.toFixed(4)),
      basePrice: Math.round(basePrice * 100) / 100,
      gstPercentage: TAX.GST_PERCENTAGE,
      gstAmount: Math.round(gstAmount * 100) / 100,
      vaultFee: 0.0,
      vaultFeeDescription: "Brink's Secure Vaulting: FREE (Lifetime)",
      totalPayableAmount: Math.round(totalAmount * 100) / 100,
    });
  } catch (error) {
    return sendError(res, `Calculation error: ${error.message}`, 500);
  }
};

/**
 * @desc    Initiate Buy order checkout
 * @route   POST /api/v1/orders/buy/initiate
 * @access  Private
 */
export const initiateBuyOrder = async (req, res) => {
  try {
    const {
      metal = 'gold',
      amount,
      grams,
      paymentMethod = 'UPI',
      goalName = null,
      gullakGoalId = null,
      quoteId = null,
    } = req.body;

    const cleanMetal = metal.toLowerCase();
    if (!amount && !grams) {
      return sendError(res, 'Please provide investment amount or grams to buy.', 400);
    }

    let ratePerGram;
    if (quoteId && priceLocks.has(quoteId)) {
      const lock = priceLocks.get(quoteId);
      if (lock.expiresAt > Date.now() && lock.metal === cleanMetal) {
        ratePerGram = lock.ratePerGram;
      }
    }

    if (!ratePerGram) {
      const liveRate = await LiveRate.findOne({ metal: cleanMetal });
      ratePerGram = liveRate ? liveRate.buyPricePerGram : DEFAULT_RATES[cleanMetal.toUpperCase()].buyPricePerGram;
    }

    const totalAmount = amount ? parseFloat(amount) : parseFloat(grams) * ratePerGram;
    const computedGrams = grams ? parseFloat(grams) : totalAmount / ratePerGram;

    const basePrice = totalAmount * (100 / (100 + TAX.GST_PERCENTAGE));
    const gstAmount = totalAmount - basePrice;

    const orderId = `GLD-BUY-${Date.now().toString().slice(-7)}`;

    const orderData = {
      orderId,
      userId: req.user._id,
      metal: cleanMetal,
      amount: Math.round(totalAmount * 100) / 100,
      grams: parseFloat(computedGrams.toFixed(4)),
      ratePerGram: Math.round(ratePerGram * 100) / 100,
      basePrice: Math.round(basePrice * 100) / 100,
      gstAmount: Math.round(gstAmount * 100) / 100,
      paymentMethod,
      goalName,
      gullakGoalId,
      status: 'pending',
      createdAt: new Date(),
    };

    pendingOrders.set(orderId, orderData);

    return sendSuccess(res, 'Buy order initiated successfully', {
      orderId,
      metal: cleanMetal,
      amount: orderData.amount,
      grams: orderData.grams,
      ratePerGram: orderData.ratePerGram,
      basePrice: orderData.basePrice,
      gstAmount: orderData.gstAmount,
      paymentMethod,
      paymentGateway: {
        gatewayUrl: 'https://api.golden.com/checkout/simulate',
        paymentOrderId: `PG-PAY-${orderId}`,
        upiIntent: `upi://pay?pa=golden@upi&pn=GoldenVault&am=${orderData.amount}&tr=${orderId}&cu=INR`,
      },
    }, 201);
  } catch (error) {
    return sendError(res, `Failed to initiate order: ${error.message}`, 500);
  }
};

/**
 * @desc    Confirm Buy order payment & credit vault balance
 * @route   POST /api/v1/orders/buy/confirm
 * @access  Private
 */
export const confirmBuyOrder = async (req, res) => {
  try {
    const { orderId, paymentTransactionId = `TXN-${Date.now()}` } = req.body;

    if (!orderId) {
      return sendError(res, 'orderId is required.', 400);
    }

    const pending = pendingOrders.get(orderId);
    if (!pending) {
      return sendError(res, 'Order not found or already processed.', 404);
    }

    // Security: Verify order belongs to the authenticated caller
    if (pending.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 'Unauthorized: This order does not belong to your account.', 403);
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 'User not found.', 404);
    }

    // Credit user's vault balance
    if (pending.metal === 'gold') {
      user.goldVaultBalanceGrams = parseFloat((user.goldVaultBalanceGrams + pending.grams).toFixed(4));
      user.totalGoldInvestedAmount = Math.round((user.totalGoldInvestedAmount + pending.amount) * 100) / 100;
    } else {
      user.silverVaultBalanceGrams = parseFloat((user.silverVaultBalanceGrams + pending.grams).toFixed(4));
      user.totalSilverInvestedAmount = Math.round((user.totalSilverInvestedAmount + pending.amount) * 100) / 100;
    }
    await user.save();

    // If Gullak Goal specified, credit goal balance
    let goalDoc = null;
    if (pending.gullakGoalId) {
      goalDoc = await GullakGoal.findById(pending.gullakGoalId);
      if (goalDoc) {
        goalDoc.savedAmount = Math.round((goalDoc.savedAmount + pending.amount) * 100) / 100;
        goalDoc.savedGrams = parseFloat((goalDoc.savedGrams + pending.grams).toFixed(4));
        if (goalDoc.savedAmount >= goalDoc.targetAmount) {
          goalDoc.status = 'completed';
        }
        await goalDoc.save();
      }
    }

    // Create transaction ledger record
    const receiptNumber = `RCP-${Date.now().toString().slice(-8)}`;
    const metalLabel = pending.metal === 'gold' ? '24K Gold' : '99.9% Silver';

    const transaction = await Transaction.create({
      userId: user._id,
      orderId: pending.orderId,
      type: 'buy',
      metal: pending.metal,
      title: `Bought ${pending.metal === 'gold' ? 'Gold' : 'Silver'}`,
      grams: pending.grams,
      amount: pending.amount,
      ratePerGram: pending.ratePerGram,
      basePrice: pending.basePrice,
      gstAmount: pending.gstAmount,
      isCredit: false,
      status: 'completed',
      paymentMethod: pending.paymentMethod,
      destinationDetails: "Brink's Secure Physical Vault",
      gullakGoalId: pending.gullakGoalId,
      goalName: pending.goalName,
      receiptNumber,
      invoiceUrl: `/api/v1/transactions/${pending.orderId}/invoice`,
    });

    // Remove from pending orders
    pendingOrders.delete(orderId);

    return sendSuccess(res, 'Purchase successful! Added to your physical secure vault.', {
      title: 'Purchase Successful!',
      subTitle: 'Added to your physical secure vault',
      orderId: pending.orderId,
      receiptNumber,
      paymentTransactionId,
      metal: pending.metal,
      metalName: metalLabel,
      grams: pending.grams,
      gramsDisplay: `${pending.grams.toFixed(4)} gm`,
      amount: pending.amount,
      amountDisplay: `₹${pending.amount.toFixed(2)}`,
      ratePerGram: pending.ratePerGram,
      rateDisplay: `₹${pending.ratePerGram.toFixed(2)} / gm`,
      basePrice: pending.basePrice,
      gstAmount: pending.gstAmount,
      destination: "Brink's Secure Physical Vault",
      vaultAssurance: "100% Insured • 24K Hallmark • Brink's Vaulted",
      goalAllocated: pending.goalName ? {
        goalName: pending.goalName,
        goalId: pending.gullakGoalId,
        savedAmount: goalDoc ? goalDoc.savedAmount : pending.amount,
        progressPercentage: goalDoc ? goalDoc.progressPercentage : null,
      } : null,
      vaultBalances: {
        goldGrams: user.goldVaultBalanceGrams,
        silverGrams: user.silverVaultBalanceGrams,
      },
      createdAt: transaction.createdAt,
    });
  } catch (error) {
    return sendError(res, `Failed to confirm order: ${error.message}`, 500);
  }
};

/**
 * @desc    Calculate payout quotation for selling / withdrawing
 * @route   POST /api/v1/orders/sell/calculate
 * @access  Private
 */
export const calculateSellQuote = async (req, res) => {
  try {
    const { metal = 'gold', grams, amount } = req.body;
    const cleanMetal = metal.toLowerCase();
    const user = await User.findById(req.user._id);

    if (!user) {
      return sendError(res, 'User not found.', 404);
    }

    const availableGrams = cleanMetal === 'gold' ? user.goldVaultBalanceGrams : user.silverVaultBalanceGrams;

    const liveRateDoc = await LiveRate.findOne({ metal: cleanMetal });
    const sellingRate = liveRateDoc ? liveRateDoc.sellPricePerGram : DEFAULT_RATES[cleanMetal.toUpperCase()].sellPricePerGram;

    let computedGrams, payoutAmount;
    if (grams) {
      computedGrams = parseFloat(grams);
      payoutAmount = computedGrams * sellingRate;
    } else if (amount) {
      payoutAmount = parseFloat(amount);
      computedGrams = payoutAmount / sellingRate;
    } else {
      return sendError(res, 'Please provide grams or amount to sell.', 400);
    }

    if (computedGrams > availableGrams) {
      return sendError(res, `Insufficient vault balance. Available: ${availableGrams} gm, requested: ${computedGrams} gm.`, 400);
    }

    // Verified bank account
    const bankAccount = await BankAccount.findOne({ userId: user._id, isPrimary: true });

    return sendSuccess(res, 'Sell calculation completed', {
      metal: cleanMetal,
      sellingRatePerGram: Math.round(sellingRate * 100) / 100,
      gramsToSell: parseFloat(computedGrams.toFixed(4)),
      availableGramsInVault: availableGrams,
      availableTotalValue: Math.round(availableGrams * sellingRate * 100) / 100,
      processingFees: 0.0,
      feeDescription: 'Zero Fee IMPS Instant Bank Payout',
      netPayoutAmount: Math.round(payoutAmount * 100) / 100,
      destinationBank: bankAccount ? {
        bankName: bankAccount.bankName,
        maskedAccountNumber: bankAccount.maskedAccountNumber,
        ifscCode: bankAccount.ifscCode,
        isVerified: bankAccount.isVerified,
      } : {
        bankName: 'HDFC Bank',
        maskedAccountNumber: '•••• 4219',
        ifscCode: 'HDFC0000128',
        isVerified: true,
      },
    });
  } catch (error) {
    return sendError(res, `Sell calculation error: ${error.message}`, 500);
  }
};

/**
 * @desc    Initiate sell withdrawal order & direct bank payout
 * @route   POST /api/v1/orders/sell/initiate
 * @access  Private
 */
export const initiateSellOrder = async (req, res) => {
  try {
    const { metal = 'gold', grams, bankAccountId = null } = req.body;
    const cleanMetal = metal.toLowerCase();

    if (!grams || parseFloat(grams) <= 0) {
      return sendError(res, 'Quantity in grams must be greater than zero.', 400);
    }

    const sellGrams = parseFloat(parseFloat(grams).toFixed(4));
    const liveRateDoc = await LiveRate.findOne({ metal: cleanMetal });
    const sellingRate = liveRateDoc ? liveRateDoc.sellPricePerGram : DEFAULT_RATES[cleanMetal.toUpperCase()].sellPricePerGram;

    const payoutAmount = Math.round(sellGrams * sellingRate * 100) / 100;

    // Security: Atomically check & debit vault balance to prevent double-spending race conditions
    const balanceField = cleanMetal === 'gold' ? 'goldVaultBalanceGrams' : 'silverVaultBalanceGrams';
    const user = await User.findOneAndUpdate(
      { _id: req.user._id, [balanceField]: { $gte: sellGrams } },
      { $inc: { [balanceField]: -sellGrams } },
      { new: true }
    );

    if (!user) {
      const currentUser = await User.findById(req.user._id);
      const availableGrams = cleanMetal === 'gold' ? currentUser?.goldVaultBalanceGrams : currentUser?.silverVaultBalanceGrams;
      return sendError(res, `Insufficient vault balance. Available: ${availableGrams || 0} gm`, 400);
    }

    // Check bank account
    let bankAccount = null;
    if (bankAccountId) {
      bankAccount = await BankAccount.findById(bankAccountId);
    }
    if (!bankAccount) {
      bankAccount = await BankAccount.findOne({ userId: user._id, isPrimary: true });
    }

    const bankStr = bankAccount
      ? `${bankAccount.bankName} •••• ${bankAccount.accountNumber.slice(-4)}`
      : 'HDFC Bank •••• 4219';

    const orderId = `GLD-SELL-${Date.now().toString().slice(-7)}`;
    const receiptNumber = `RCP-${Date.now().toString().slice(-8)}`;

    const transaction = await Transaction.create({
      userId: user._id,
      orderId,
      type: 'sell',
      metal: cleanMetal,
      title: `Sold ${cleanMetal === 'gold' ? 'Gold' : 'Silver'}`,
      grams: sellGrams,
      amount: payoutAmount,
      ratePerGram: sellingRate,
      isCredit: true,
      status: 'completed',
      paymentMethod: 'DIRECT_BANK_PAYOUT',
      bankAccountId: bankAccount ? bankAccount._id : null,
      destinationDetails: bankStr,
      receiptNumber,
    });

    return sendSuccess(res, 'Withdrawal initiated successfully! Amount will reflect in account within 15 mins.', {
      title: 'Withdrawal Initiated!',
      subTitle: 'Amount will reflect in your account within 15 mins',
      orderId,
      receiptNumber,
      metal: cleanMetal,
      metalName: cleanMetal === 'gold' ? '24K Gold' : '99.9% Silver',
      gramsWithdrawn: sellGrams,
      gramsDisplay: `${sellGrams.toFixed(4)} gm`,
      sellingRatePerGram: sellingRate,
      rateDisplay: `₹${sellingRate.toFixed(2)} / gm`,
      payoutAmount,
      payoutDisplay: `₹${payoutAmount.toFixed(2)}`,
      destinationAccount: bankStr,
      processingTime: 'Instant IMPS (under 15 mins)',
      remainingVaultBalance: {
        goldGrams: user.goldVaultBalanceGrams,
        silverGrams: user.silverVaultBalanceGrams,
      },
      createdAt: transaction.createdAt,
    }, 201);
  } catch (error) {
    return sendError(res, `Failed to process sell order: ${error.message}`, 500);
  }
};

/**
 * @desc    Get order details by orderId
 * @route   GET /api/v1/orders/:orderId
 * @access  Private
 */
export const getOrderDetails = async (req, res) => {
  try {
    const { orderId } = req.params;
    const transaction = await Transaction.findOne({ orderId, userId: req.user._id });

    if (!transaction) {
      return sendError(res, 'Order not found.', 404);
    }

    return sendSuccess(res, 'Order details fetched successfully', transaction);
  } catch (error) {
    return sendError(res, `Failed to fetch order: ${error.message}`, 500);
  }
};

export default {
  calculateBuyQuote,
  initiateBuyOrder,
  confirmBuyOrder,
  calculateSellQuote,
  initiateSellOrder,
  getOrderDetails,
};
