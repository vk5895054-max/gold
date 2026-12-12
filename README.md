# Golden Digital Gold & Silver Backend (Node.js)

Production-ready, highly reliable Node.js REST API backend supporting all frontend features of the **Golden** digital precious metals and micro-savings (Gullak) application.

---

## 🛠️ Technology Stack & Architecture

- **Runtime & Framework**: Node.js (v22.x LTS) with Express 5 framework
- **Database**: MongoDB (v8.x) with Mongoose 9 ODM
- **Authentication**: Stateless JSON Web Tokens (JWT) with HMAC SHA-256 signatures
- **Security**: Helmet HTTP security headers, CORS protection, parameter sanitization
- **Logging**: Morgan HTTP logger
- **Testing**: Native automated test suite covering all 44 endpoints and CRUD flows
- **Documentation**: Programmatic Microsoft Word document generation using `docx`

---

## 📁 Directory Structure

```text
Backend/
├── .env                          # Active environment variables
├── .env.example                  # Environment template
├── package.json                  # Scripts & dependencies
├── server.js                     # Main Express server entry point
├── Golden_API_Documentation.docx # Comprehensive Microsoft Word API Documentation
│
├── config/
│   ├── db.js                     # MongoDB connection with auto-reconnect
│   └── constants.js              # 3% GST rate, live metal defaults, Gullak goal catalog
│
├── models/                       # Mongoose Schemas with indices & virtuals
│   ├── User.js                   # User identity, KYC status, vaulted metal balances
│   ├── LiveRate.js               # Real-time buying & selling rates (24K Gold & 999 Silver)
│   ├── PriceHistory.js           # Historical chart data points (1D, 1W, 1M, 6M, 1Y, ALL)
│   ├── Transaction.js            # Immutable financial ledger (Buy, Sell, Gifts, Delivery)
│   ├── GullakGoal.js             # Micro-savings goals & auto-invest configurations
│   ├── BankAccount.js            # Verified destination bank accounts for payouts
│   ├── DeliveryAddress.js        # Doorstep delivery addresses
│   ├── Referral.js               # Viral referral tracking
│   ├── Reward.js                 # Scratch cards & unlocked gifts
│   └── SupportTicket.js          # In-app enquiries to 24/7 Gold Advisor
│
├── middleware/
│   ├── auth.js                   # JWT Bearer token authentication & optional auth
│   ├── errorHandler.js           # Centralized exception handler
│   └── validate.js               # Express-validator error handler
│
├── controllers/                  # Business logic & CRUD handlers
│   ├── authController.js         # Mobile OTP send, verify & token issuance
│   ├── userController.js         # Profile management & KYC verification
│   ├── ratesController.js        # Live market prices & 5-minute price lock quotes
│   ├── orderController.js        # Buy quotations, orders, and Sell IMPS withdrawals
│   ├── gullakController.js       # Savings goals, deposits & auto-invest triggers
│   ├── portfolioController.js    # Aggregated portfolio summary & metal allocations
│   ├── transactionController.js  # Ledger filtering & GST tax invoices
│   ├── bankAccountController.js  # Bank account linking & primary selection
│   ├── addressController.js      # Delivery address management
│   ├── referralController.js     # Viral referral codes & rewards
│   ├── rewardController.js       # Scratch cards & cashback claiming
│   └── supportController.js      # Support tickets & trust FAQs
│
├── routes/                       # Express router definitions
│   ├── authRoutes.js
│   ├── userRoutes.js
│   ├── ratesRoutes.js
│   ├── orderRoutes.js
│   ├── gullakRoutes.js
│   ├── portfolioRoutes.js
│   ├── transactionRoutes.js
│   ├── bankAccountRoutes.js
│   ├── addressRoutes.js
│   ├── referralRoutes.js
│   ├── rewardRoutes.js
│   └── supportRoutes.js
│
├── utils/
│   ├── responseHelper.js         # Standardized JSON response envelope
│   └── generateWordDoc.js        # Compiles Golden_API_Documentation.docx
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **MongoDB**: Running locally on `mongodb://127.0.0.1:27017` or cloud cluster URI

### 2. Install Dependencies
```bash
cd Backend
npm install
```

### 3. Environment Configuration
Verify or adjust `.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/golden_db
JWT_SECRET=golden_super_secret_jwt_key_2026_secure
JWT_EXPIRES_IN=30d
NODE_ENV=development
```

### 4. Run the Server
```bash
# Production mode:
npm start

# Development mode (with file watcher):
npm run dev
```
The server will boot on `http://localhost:5000`.
- Base API URL: `http://localhost:5000/api/v1`
- Health check: `http://localhost:5000/health`

### 5. Admin Panel Authentication & Seed Credentials
An administrative user is automatically seeded on server startup if not present. You can also seed or reset the admin account manually:
```bash
npm run seed:admin
```

**Predefined Admin Credentials:**
- **Admin Email**: `admin@golden.app`
- **Admin Password**: `Admin@Golden2026!`
- **Phone Number**: `9876543210`
- **Assigned Role**: `admin`
- **Storage**: Passwords are securely hashed with `bcryptjs` (salt rounds: 10). Passwords are never stored in plain text.
- **Access Level**: Only users with `role: "admin"` and a valid JWT token can access `/api/v1/admin/*` routes. Non-admin users are rejected with HTTP 403 Forbidden.

### 6. Re-generate Word Documentation (.docx)
```bash
npm run docs
```
Outputs `Golden_API_Documentation.docx` in both `Backend/` and the project root.

---

## 📡 API Endpoint Index Summary

| **Auth** | `POST` | `/api/v1/auth/check-user` | Check if user is registered vs new user | Public |
| **Auth** | `POST` | `/api/v1/auth/send-otp` | Send 6-digit OTP & registration status | Public |
| **Auth** | `POST` | `/api/v1/auth/verify-otp` | Verify OTP & issue access/refresh tokens | Public |
| **Auth** | `POST` | `/api/v1/auth/resend-otp` | Resend OTP with cooldown | Public |
| **Auth** | `POST` | `/api/v1/auth/refresh-token` | Refresh access token with rotation | Public |
| **Auth** | `POST` | `/api/v1/auth/logout` | Invalidate access & refresh tokens | Private |
| **Auth** | `POST` | `/api/v1/auth/complete-profile` | Complete profile for new/incomplete users | Private |
| **User** | `GET` | `/api/v1/user/profile` | Get user profile & vault balance | Private |
| **User** | `PUT` | `/api/v1/user/profile` | Update user personal details | Private |
| **User** | `POST` | `/api/v1/user/complete-profile` | Complete profile registration | Private |
| **User** | `GET` | `/api/v1/user/kyc/status` | Get PAN & Aadhaar KYC state | Private |
| **User** | `POST` | `/api/v1/user/kyc/submit` | Submit KYC documents | Private |
| **User** | `POST` | `/api/v1/user/logout` | Invalidate user session & tokens | Private |
| **Rates** | `GET` | `/api/v1/rates/live` | Realtime Gold & Silver rates (3% GST) | Public |
| **Rates** | `POST` | `/api/v1/rates/lock-quote` | 5-minute price lock quote | Public |
| **Rates** | `GET` | `/api/v1/rates/history` | Historical price chart points | Public |
| **Rates** | `POST` | `/api/v1/rates/update` | Market rate update simulation | Public |
| **Orders** | `POST` | `/api/v1/orders/buy/calculate` | Compute grams, base price & 3% GST | Public |
| **Orders** | `POST` | `/api/v1/orders/buy/initiate` | Create pending buy order & UPI intent | Private |
| **Orders** | `POST` | `/api/v1/orders/buy/confirm` | Confirm payment & credit vault | Private |
| **Orders** | `POST` | `/api/v1/orders/sell/calculate` | Compute sell payout & zero vault fee | Private |
| **Orders** | `POST` | `/api/v1/orders/sell/initiate` | Execute sell withdrawal via IMPS | Private |
| **Orders** | `GET` | `/api/v1/orders/:orderId` | Get order receipt & status | Private |
| **Gullak** | `GET` | `/api/v1/gullak/catalog` | Master 8 preset savings goals | Public |
| **Gullak** | `GET` | `/api/v1/gullak/goals` | List user active goals & progress | Private |
| **Gullak** | `POST` | `/api/v1/gullak/goals` | Create new Gullak goal | Private |
| **Gullak** | `GET` | `/api/v1/gullak/goals/:id` | Get goal details & contributions | Private |
| **Gullak** | `PUT` | `/api/v1/gullak/goals/:id` | Update target, frequency & auto-save | Private |
| **Gullak** | `POST` | `/api/v1/gullak/goals/:id/deposit` | Deposit funds directly into goal | Private |
| **Gullak** | `POST` | `/api/v1/gullak/goals/:id/withdraw` | Break goal & release gold | Private |
| **Gullak** | `DELETE` | `/api/v1/gullak/goals/:id` | Delete / archive goal | Private |
| **Portfolio** | `GET` | `/api/v1/portfolio/summary` | Total market value & returns | Private |
| **Portfolio** | `GET` | `/api/v1/portfolio/metal/:metalType` | Gold/Silver holding & goal allocation | Private |
| **Portfolio** | `GET` | `/api/v1/portfolio/statement` | Full investment audit statement | Private |
| **Transactions** | `GET` | `/api/v1/transactions` | Filtered & paginated activity ledger | Private |
| **Transactions** | `GET` | `/api/v1/transactions/recent` | Recent 5 activity transactions | Private |
| **Transactions** | `GET` | `/api/v1/transactions/:id` | Single transaction receipt | Private |
| **Transactions** | `GET` | `/api/v1/transactions/:id/invoice` | Official GST tax invoice | Private |
| **Bank Accounts** | `GET` | `/api/v1/bank-accounts` | List linked bank accounts | Private |
| **Bank Accounts** | `POST` | `/api/v1/bank-accounts` | Link new bank account | Private |
| **Bank Accounts** | `GET` | `/api/v1/bank-accounts/:id` | Get single bank account | Private |
| **Bank Accounts** | `PUT` | `/api/v1/bank-accounts/:id/primary` | Set primary payout account | Private |
| **Bank Accounts** | `DELETE` | `/api/v1/bank-accounts/:id` | Remove bank account | Private |
| **Addresses** | `GET` | `/api/v1/addresses` | List doorstep delivery addresses | Private |
| **Addresses** | `POST` | `/api/v1/addresses` | Add delivery address | Private |
| **Addresses** | `PUT` | `/api/v1/addresses/:id` | Update delivery address | Private |
| **Addresses** | `DELETE` | `/api/v1/addresses/:id` | Delete address | Private |
| **Referrals** | `GET` | `/api/v1/referrals/my-code` | Get referral code & share link | Private |
| **Referrals** | `POST` | `/api/v1/referrals/apply` | Apply friend's referral code | Private |
| **Referrals** | `GET` | `/api/v1/referrals/history` | Referral history ledger | Private |
| **Rewards** | `GET` | `/api/v1/rewards` | Get scratch cards & gifts | Private |
| **Rewards** | `POST` | `/api/v1/rewards/:id/claim` | Claim scratch card reward | Private |
| **Support** | `GET` | `/api/v1/support/faqs` | FAQs & trust pillars | Public |
| **Support** | `POST` | `/api/v1/support/ticket` | Message 24/7 dedicated Gold advisor | Public / Private |
| **Admin Auth** | `POST` | `/api/v1/admin/login` | Email/password login with JWT token | Public |
| **Admin Auth** | `GET` | `/api/v1/admin/me` | Authenticated admin profile verification | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/dashboard` | Dashboard metrics & aggregate summaries | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/users` | Manage investors with pagination & KYC search | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/users/:id` | Full customer details, metal balances & goals | Admin Only |
| **Admin** | `PUT` | `/api/v1/admin/users/:id` | Update KYC status & account suspension | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/transactions` | Full financial transactions ledger | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/vault` | 1:1 physical bullion custody audit | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/gullak` | Micro-savings Gullak goals oversight | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/rewards` | Scratch cards & referral tracking | Admin Only |
| **Admin** | `POST` | `/api/v1/admin/rewards` | Grant manual reward / bonus gold to user | Admin Only |
| **Admin** | `GET` | `/api/v1/admin/support` | 24/7 customer enquiry tickets | Admin Only |
| **Admin** | `PUT` | `/api/v1/admin/support/:id` | Update ticket resolution & advisor assignment | Admin Only |
#   g o l d  
 