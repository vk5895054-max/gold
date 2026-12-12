import mongoose from 'mongoose';

const liveRateSchema = new mongoose.Schema(
  {
    metal: {
      type: String,
      enum: ['gold', 'silver'],
      required: true,
      unique: true,
    },
    purity: {
      type: String,
      required: true,
      default: '24K 99.9%',
    },
    buyPricePerGram: {
      type: Number,
      required: true,
    },
    sellPricePerGram: {
      type: Number,
      required: true,
    },
    gstPercentage: {
      type: Number,
      default: 3.0,
    },
    changeTodayPercentage: {
      type: Number,
      default: 0.8,
    },
    changeValue: {
      type: Number,
      default: 112.30,
    },
    marketStatus: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
    },
    lastUpdatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Virtual for buy price without GST
liveRateSchema.virtual('baseBuyPricePerGram').get(function () {
  return this.buyPricePerGram / (1 + this.gstPercentage / 100);
});

liveRateSchema.set('toJSON', { virtuals: true });
liveRateSchema.set('toObject', { virtuals: true });

const LiveRate = mongoose.model('LiveRate', liveRateSchema);
export default LiveRate;
