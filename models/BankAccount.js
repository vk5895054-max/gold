import mongoose from 'mongoose';

const bankAccountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    bankName: {
      type: String,
      required: true,
      trim: true,
      default: 'HDFC Bank',
    },
    accountNumber: {
      type: String,
      required: true,
      trim: true,
    },
    maskedAccountNumber: {
      type: String,
      default: '•••• 4219',
    },
    ifscCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      default: 'HDFC0000128',
    },
    accountHolderName: {
      type: String,
      required: true,
      trim: true,
      default: 'Prince Kumar',
    },
    accountType: {
      type: String,
      enum: ['Savings', 'Current'],
      default: 'Savings',
    },
    isPrimary: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

bankAccountSchema.pre('save', function () {
  if (this.accountNumber && this.accountNumber.length > 4) {
    this.maskedAccountNumber = `•••• ${this.accountNumber.slice(-4)}`;
  }
});

const BankAccount = mongoose.model('BankAccount', bankAccountSchema);
export default BankAccount;
