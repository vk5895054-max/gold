import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import connectDB from '../config/db.js';

export const ADMIN_CREDENTIALS = {
  email: 'admin@golden.app',
  password: 'Admin@Golden2026!',
  phoneNumber: '9876543210',
  countryCode: '+91',
  fullName: 'Golden System Administrator',
  avatarInitials: 'GA',
  role: 'admin',
};

/**
 * Seeds or updates the primary system administrator account.
 * Guaranteed to be idempotent and prevents duplicate accounts.
 */
export async function seedAdminUser() {
  try {
    const { email, password, phoneNumber, countryCode, fullName, avatarInitials, role } = ADMIN_CREDENTIALS;

    // Hash the password with bcrypt (salt factor 10)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Check for existing user by email or phone
    let admin = await User.findOne({
      $or: [{ email }, { phoneNumber }],
    }).select('+password');

    if (admin) {
      // Update existing account to ensure it has administrator role and hashed password
      admin.fullName = fullName;
      admin.email = email;
      admin.phoneNumber = phoneNumber;
      admin.countryCode = countryCode;
      admin.role = role;
      admin.avatarInitials = avatarInitials;
      admin.password = hashedPassword;
      admin.isPhoneVerified = true;
      admin.isProfileComplete = true;
      admin.kycStatus = 'verified';
      if (!admin.referralCode) {
        admin.referralCode = 'GOLDADMIN01';
      }

      await admin.save();
      console.log(`[Admin Seed] ✅ Existing administrator account verified & updated: ${email}`);
    } else {
      // Create new administrator account
      admin = await User.create({
        fullName,
        email,
        phoneNumber,
        countryCode,
        role,
        avatarInitials,
        password: hashedPassword,
        isPhoneVerified: true,
        isProfileComplete: true,
        kycStatus: 'verified',
        panNumber: 'ADMINGOLD1',
        aadhaarNumber: '•••• •••• 9999',
        referralCode: 'GOLDADMIN01',
        goldVaultBalanceGrams: 5.0,
        silverVaultBalanceGrams: 150.0,
        gullakCashBalance: 2500.0,
        totalGoldInvestedAmount: 70000.0,
        totalSilverInvestedAmount: 13500.0,
      });
      console.log(`[Admin Seed] ✅ New administrator account created successfully: ${email}`);
    }

    return {
      success: true,
      email,
      password,
      role,
      user: {
        id: admin._id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
      },
    };
  } catch (error) {
    console.error(`[Admin Seed] ❌ Failed to seed admin user: ${error.message}`);
    throw error;
  }
}

// Standalone execution support
if (process.argv[1] && process.argv[1].endsWith('seedAdmin.js')) {
  (async () => {
    try {
      await connectDB();
      const result = await seedAdminUser();
      console.log('====================================================');
      console.log('🏆 GOLDEN ADMIN SEED SUMMARY');
      console.log('----------------------------------------------------');
      console.log(`Email:     ${result.email}`);
      console.log(`Password:  ${result.password}`);
      console.log(`Role:      ${result.role}`);
      console.log('====================================================');
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('Fatal seeding error:', err);
      process.exit(1);
    }
  })();
}

export default seedAdminUser;
