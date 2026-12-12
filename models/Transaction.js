import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['buy', 'sell', 'gift', 'delivery', 'gullak_sip'],
      required: true,
    },
    metal: {
      type: String,
      enum: ['gold', 'silver'],
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    grams: {
      type: Number,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    ratePerGram: {
      type: Number,
      required: true,
    },
    basePrice: {
      type: Number,
      default: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
    },
    isCredit: {
      type: Boolean,
      required: true,
      default: false, // true = money coming into user account (e.g. Sell), false = user paid money (Buy)
    },
    status: {
      type: String,
      enum: ['completed', 'pending', 'failed', 'refunded'],
      default: 'completed',
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'NET_BANKING', 'CARD', 'WALLET', 'DIRECT_BANK_PAYOUT', 'ORO_POCKET'],
      default: 'UPI',
    },
    bankAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BankAccount',
      default: null,
    },
    destinationDetails: {
      type: String,
      default: null, // e.g. "HDFC Bank A/C •••• 4219" or "Physical Vault"
    },
    gullakGoalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GullakGoal',
      default: null,
    },
    goalName: {
      type: String,
      default: null,
    },
    receiptNumber: {
      type: String,
      default: null,
    },
    invoiceUrl: {
      type: String,
      default: null,
    },
    deliveryAddressId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DeliveryAddress',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ userId: 1, createdAt: -1 });

const Transaction = mongoose.model('Transaction', transactionSchema);
export default Transaction;
