import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      trim: true,
      default: '',
    },
    countryCode: {
      type: String,
      required: true,
      default: '+91',
    },
    phoneNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    password: {
      type: String,
      select: false, // Never return password in queries by default
      default: null,
    },
    avatarInitials: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    isPhoneVerified: {
      type: Boolean,
      default: false,
    },
    isProfileComplete: {
      type: Boolean,
      default: false,
      index: true,
    },
    kycStatus: {
      type: String,
      enum: ['unverified', 'pending', 'verified', 'rejected'],
      default: 'unverified',
    },
    panNumber: {
      type: String,
      default: null,
    },
    aadhaarNumber: {
      type: String,
      default: null,
    },
    // Precious Metals Holdings (Vault)
    goldVaultBalanceGrams: {
      type: Number,
      default: 0,
      min: 0,
    },
    silverVaultBalanceGrams: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Cash / Wallet Balance (OroPocket / Gullak Cash)
    gullakCashBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalGoldInvestedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalSilverInvestedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    referralCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    referredBy: {
      type: String,
      default: null,
    },
    notificationSettings: {
      rateAlerts: { type: Boolean, default: true },
      orderUpdates: { type: Boolean, default: true },
      promotions: { type: Boolean, default: true },
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
    lastLogoutAt: {
      type: Date,
      default: null,
    },
    refreshTokens: [
      {
        token: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

/**
 * Pre-save hook: Hash user password before saving if modified
 */
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }
  // If already a bcrypt hash, don't re-hash
  if (/^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(this.password)) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Compare plain text password against stored hashed password
 */
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password || !enteredPassword) {
    return false;
  }
  return await bcrypt.compare(enteredPassword, this.password);
};

/**
 * Checks whether user has completed profile registration.
 * Handles legacy/demo profiles smoothly while enforcing completion for new users.
 */
userSchema.methods.checkProfileComplete = function () {
  if (this.isProfileComplete === true) {
    return true;
  }

  // Pre-seeded demo account is always complete
  if (this.phoneNumber === '9876543210') {
    this.isProfileComplete = true;
    return true;
  }

  // If a real full name is present (not empty, not default placeholder)
  if (
    this.fullName &&
    this.fullName.trim().length >= 2 &&
    this.fullName !== 'New User' &&
    !/^User\s+\d{4}$/i.test(this.fullName)
  ) {
    this.isProfileComplete = true;
    return true;
  }

  return false;
};

/**
 * Generate Access Token (short-lived or standard expiry)
 */
userSchema.methods.generateAuthToken = function () {
  const secret = process.env.JWT_SECRET || 'golden_super_secret_jwt_key_2026_secure';
  const expiresIn = process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '1h';

  return jwt.sign(
    {
      id: this._id,
      phoneNumber: this.phoneNumber,
      countryCode: this.countryCode,
      role: this.role,
      tokenType: 'access',
    },
    secret,
    { expiresIn }
  );
};

/**
 * Generate Refresh Token (long-lived, with unique identifier)
 */
userSchema.methods.generateRefreshToken = function () {
  const refreshSecret =
    process.env.JWT_REFRESH_SECRET ||
    (process.env.JWT_SECRET || 'golden_super_secret_jwt_key_2026_secure') + '_refresh_2026_secret';
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '30d';

  const jti =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : Math.random().toString(36).substring(2) + Date.now().toString(36);

  return jwt.sign(
    {
      id: this._id,
      phoneNumber: this.phoneNumber,
      tokenType: 'refresh',
      jti,
    },
    refreshSecret,
    { expiresIn }
  );
};

const User = mongoose.model('User', userSchema);
export default User;
