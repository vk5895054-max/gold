import BankAccount from '../models/BankAccount.js';
import { sendSuccess, sendError } from '../utils/responseHelper.js';

/**
 * @desc    Get user's linked bank accounts
 * @route   GET /api/v1/bank-accounts
 * @access  Private
 */
const getBankAccounts = async (req, res) => {
  try {
    const accounts = await BankAccount.find({ userId: req.user._id }).sort({ isPrimary: -1, createdAt: -1 });
    return sendSuccess(res, 'Bank accounts retrieved successfully', accounts);
  } catch (error) {
    return sendError(res, `Failed to fetch bank accounts: ${error.message}`, 500);
  }
};

/**
 * @desc    Link a new bank account
 * @route   POST /api/v1/bank-accounts
 * @access  Private
 */
const addBankAccount = async (req, res) => {
  try {
    const { bankName, accountNumber, ifscCode, accountHolderName, accountType = 'Savings', isPrimary = false } = req.body;

    if (!bankName || !accountNumber || !ifscCode || !accountHolderName) {
      return sendError(res, 'bankName, accountNumber, ifscCode, and accountHolderName are required.', 400);
    }

    // If marked primary or first account, reset other primary flags
    const existingCount = await BankAccount.countDocuments({ userId: req.user._id });
    const shouldBePrimary = isPrimary || existingCount === 0;

    if (shouldBePrimary) {
      await BankAccount.updateMany({ userId: req.user._id }, { isPrimary: false });
    }

    const masked = `•••• ${accountNumber.slice(-4)}`;

    const bankAccount = await BankAccount.create({
      userId: req.user._id,
      bankName,
      accountNumber,
      maskedAccountNumber: masked,
      ifscCode: ifscCode.toUpperCase(),
      accountHolderName,
      accountType,
      isPrimary: shouldBePrimary,
      isVerified: true, // auto-verified for simulation
    });

    return sendSuccess(res, 'Bank account linked and verified successfully', bankAccount, 201);
  } catch (error) {
    return sendError(res, `Failed to add bank account: ${error.message}`, 500);
  }
};

/**
 * @desc    Get single bank account
 * @route   GET /api/v1/bank-accounts/:id
 * @access  Private
 */
const getBankAccountById = async (req, res) => {
  try {
    const account = await BankAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) {
      return sendError(res, 'Bank account not found.', 404);
    }
    return sendSuccess(res, 'Bank account details retrieved successfully', account);
  } catch (error) {
    return sendError(res, `Failed to fetch bank account: ${error.message}`, 500);
  }
};

/**
 * @desc    Set account as primary payout account
 * @route   PUT /api/v1/bank-accounts/:id/primary
 * @access  Private
 */
const setPrimaryBankAccount = async (req, res) => {
  try {
    const account = await BankAccount.findOne({ _id: req.params.id, userId: req.user._id });
    if (!account) {
      return sendError(res, 'Bank account not found.', 404);
    }

    await BankAccount.updateMany({ userId: req.user._id }, { isPrimary: false });
    account.isPrimary = true;
    await account.save();

    return sendSuccess(res, 'Bank account marked as primary for payouts', account);
  } catch (error) {
    return sendError(res, `Failed to update primary account: ${error.message}`, 500);
  }
};

/**
 * @desc    Remove linked bank account
 * @route   DELETE /api/v1/bank-accounts/:id
 * @access  Private
 */
const deleteBankAccount = async (req, res) => {
  try {
    const account = await BankAccount.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!account) {
      return sendError(res, 'Bank account not found.', 404);
    }
    return sendSuccess(res, 'Bank account removed successfully');
  } catch (error) {
    return sendError(res, `Failed to remove bank account: ${error.message}`, 500);
  }
};

export {
  getBankAccounts,
  addBankAccount,
  getBankAccountById,
  setPrimaryBankAccount,
  deleteBankAccount,
};
