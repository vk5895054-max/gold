import mongoose from 'mongoose';

const pricePointSchema = new mongoose.Schema(
  {
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    price: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

const priceHistorySchema = new mongoose.Schema(
  {
    metal: {
      type: String,
      enum: ['gold', 'silver'],
      required: true,
    },
    timeframe: {
      type: String,
      enum: ['1D', '1W', '1M', '6M', '1Y', 'ALL'],
      required: true,
    },
    highPrice: {
      type: Number,
      required: true,
    },
    lowPrice: {
      type: Number,
      required: true,
    },
    avgPrice: {
      type: Number,
      required: true,
    },
    changePercentage: {
      type: Number,
      required: true,
    },
    points: [pricePointSchema],
  },
  {
    timestamps: true,
  }
);

priceHistorySchema.index({ metal: 1, timeframe: 1 }, { unique: true });

const PriceHistory = mongoose.model('PriceHistory', priceHistorySchema);
export default PriceHistory;
