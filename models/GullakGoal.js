import mongoose from 'mongoose';

const gullakGoalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    categoryId: {
      type: String,
      required: true,
      default: 'gold',
    },
    prefix: {
      type: String,
      default: '',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    cleanImageAsset: {
      type: String,
      default: 'assets/clean_gold_savings.png',
    },
    titleColor: {
      type: String,
      default: '#451A03',
    },
    gradientColors: {
      type: [String],
      default: ['#FFFBEB', '#FEF3C7'],
    },
    targetAmount: {
      type: Number,
      required: true,
      min: 1000,
    },
    savedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    savedGrams: {
      type: Number,
      default: 0,
      min: 0,
    },
    metal: {
      type: String,
      enum: ['gold', 'silver'],
      default: 'gold',
    },
    frequency: {
      type: String,
      enum: ['Daily', 'Weekly', 'Monthly'],
      default: 'Daily',
    },
    autoDebitEnabled: {
      type: Boolean,
      default: true,
    },
    autoDebitAmount: {
      type: Number,
      default: 100,
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'completed', 'broken'],
      default: 'active',
    },
    targetDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Virtual for progress percentage
gullakGoalSchema.virtual('progressPercentage').get(function () {
  if (!this.targetAmount || this.targetAmount === 0) return 0;
  const pct = (this.savedAmount / this.targetAmount) * 100;
  return Math.min(Math.round(pct * 100) / 100, 100);
});

gullakGoalSchema.set('toJSON', { virtuals: true });
gullakGoalSchema.set('toObject', { virtuals: true });

const GullakGoal = mongoose.model('GullakGoal', gullakGoalSchema);
export default GullakGoal;
