import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { sendSuccess, sendError, escapeRegex } from '../utils/responseHelper.js';

/**
 * @desc    Get paginated transactions with type, metal, and status filters
 * @route   GET /api/v1/transactions
 * @access  Private
 */
const getTransactions = async (req, res) => {
  try {
    const { type, metal, status, page = 1, limit = 20, search } = req.query;

    const query = { userId: req.user._id };

    if (type && type.toLowerCase() !== 'all') {
      const typeMap = {
        buy: 'buy',
        sell: 'sell',
        gifts: 'gift',
        gift: 'gift',
        delivery: 'delivery',
        gullak: 'gullak_sip',
      };
      const cleanType = typeMap[type.toLowerCase()] || type.toLowerCase();
      query.type = cleanType;
    }

    if (metal && metal.toLowerCase() !== 'all') {
      query.metal = metal.toLowerCase();
    }

    if (status) {
      query.status = status.toLowerCase();
    }

    if (search) {
      const sanitized = escapeRegex(search);
      query.$or = [
        { orderId: { $regex: sanitized, $options: 'i' } },
        { title: { $regex: sanitized, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const total = await Transaction.countDocuments(query);
    const transactions = await Transaction.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return sendSuccess(res, 'Transactions retrieved successfully', {
      transactions,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    return sendError(res, `Failed to fetch transactions: ${error.message}`, 500);
  }
};

/**
 * @desc    Get recent 5 activity transactions for HomeScreen widget
 * @route   GET /api/v1/transactions/recent
 * @access  Private
 */
const getRecentTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(5);

    return sendSuccess(res, 'Recent activity retrieved successfully', transactions);
  } catch (error) {
    return sendError(res, `Failed to fetch recent transactions: ${error.message}`, 500);
  }
};


/**
 * @desc    Get single transaction details
 * @route   GET /api/v1/transactions/:id
 * @access  Private
 */
const getTransactionById = async (req, res) => {
  try {
    const isMongoId = mongoose.Types.ObjectId.isValid(req.params.id);
    const query = isMongoId
      ? { $or: [{ _id: req.params.id }, { orderId: req.params.id }], userId: req.user._id }
      : { orderId: req.params.id, userId: req.user._id };

    const transaction = await Transaction.findOne(query);

    if (!transaction) {
      return sendError(res, 'Transaction not found.', 404);
    }

    return sendSuccess(res, 'Transaction details retrieved successfully', transaction);
  } catch (error) {
    return sendError(res, `Failed to fetch transaction: ${error.message}`, 500);
  }
};

/**
 * @desc    Get detailed digital tax invoice
 * @route   GET /api/v1/transactions/:id/invoice
 * @access  Private
 */
const getInvoice = async (req, res) => {
  try {
    const isMongoId = mongoose.Types.ObjectId.isValid(req.params.id);
    const query = isMongoId
      ? { $or: [{ _id: req.params.id }, { orderId: req.params.id }], userId: req.user._id }
      : { orderId: req.params.id, userId: req.user._id };

    const transaction = await Transaction.findOne(query);

    if (!transaction) {
      return sendError(res, 'Transaction not found.', 404);
    }

    const user = await User.findById(req.user._id);

    const invoiceData = {
      invoiceNumber: `INV-${transaction.orderId}`,
      invoiceDate: transaction.createdAt,
      sellerDetails: {
        companyName: 'Golden Bullion Digital Vaults Pvt. Ltd.',
        gstin: '07AAAAA0000A1Z5',
        address: 'Brink\'s Secure Vault Complex, Financial District, New Delhi, India',
        supportEmail: 'care@golden.com',
      },
      buyerDetails: {
        name: user.fullName,
        phone: `${user.countryCode} ${user.phoneNumber}`,
        pan: user.panNumber,
      },
      itemDetails: {
        orderId: transaction.orderId,
        metal: transaction.metal === 'gold' ? '24 Karat 99.9% Pure Hallmarked Digital Gold' : '99.9% Pure Digital Silver',
        hsnCode: transaction.metal === 'gold' ? '7108' : '7106',
        quantityGrams: transaction.grams,
        ratePerGram: transaction.ratePerGram,
        taxableBaseAmount: transaction.basePrice,
        cgstPercentage: 1.5,
        cgstAmount: Math.round((transaction.gstAmount / 2) * 100) / 100,
        sgstPercentage: 1.5,
        sgstAmount: Math.round((transaction.gstAmount / 2) * 100) / 100,
        totalGstAmount: transaction.gstAmount,
        totalPayableAmount: transaction.amount,
      },
      paymentDetails: {
        paymentMethod: transaction.paymentMethod,
        receiptNumber: transaction.receiptNumber,
        status: transaction.status,
      },
      vaultStorageDetails: {
        vaultProvider: 'Brink\'s Global Services',
        storageType: 'Insured Dedicated Physical Metal Vaulting',
        vaultCharges: 'FREE (Lifetime Included)',
      },
    };

    return sendSuccess(res, 'Invoice details fetched successfully', invoiceData);
  } catch (error) {
    return sendError(res, `Failed to generate invoice: ${error.message}`, 500);
  }
};

export {
  getTransactions,
  getRecentTransactions,
  getTransactionById,
  getInvoice,
};
