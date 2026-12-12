import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import TokenBlacklist from '../models/TokenBlacklist.js';
import { sendError } from '../utils/responseHelper.js';

/**
 * Mandatory authentication middleware for protected routes
 */
export const authenticate = async (req, res, next) => {
  try {
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.query?.token) {
      token = req.query.token;
    }

    if (!token) {
      return sendError(res, 'Authentication token missing. Please sign in.', 401);
    }

    // 1. Check if token has been explicitly invalidated / logged out
    const isBlacklisted = await TokenBlacklist.exists({ token });
    if (isBlacklisted) {
      return sendError(res, 'Token has been invalidated. Please sign in again.', 401);
    }

    // 2. Verify token signature
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'golden_super_secret_jwt_key_2026_secure'
    );

    // 3. Ensure token is an access token (not a refresh token)
    if (decoded.tokenType && decoded.tokenType !== 'access') {
      return sendError(res, 'Invalid token type. Access token is required.', 401);
    }

    // 4. Retrieve user
    const user = await User.findById(decoded.id);
    if (!user) {
      return sendError(res, 'User session has expired or user not found.', 401);
    }

    // 5. Invalidate if token was issued prior to user's recorded logout timestamp
    if (
      user.lastLogoutAt &&
      decoded.iat &&
      decoded.iat * 1000 <= user.lastLogoutAt.getTime() + 500
    ) {
      return sendError(res, 'Session has ended due to logout. Please sign in again.', 401);
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return sendError(res, 'Authentication token has expired. Please refresh your token.', 401, {
        tokenExpired: true,
      });
    }
    if (error.name === 'JsonWebTokenError') {
      return sendError(res, 'Invalid authentication token.', 401);
    }
    return sendError(res, `Authentication error: ${error.message}`, 500);
  }
};

/**
 * Optional authentication middleware for public endpoints with optional user context
 */
export const optionalAuth = async (req, res, next) => {
  try {
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.query?.token) {
      token = req.query.token;
    }

    if (token) {
      const isBlacklisted = await TokenBlacklist.exists({ token });
      if (!isBlacklisted) {
        const decoded = jwt.verify(
          token,
          process.env.JWT_SECRET || 'golden_super_secret_jwt_key_2026_secure'
        );

        if (!decoded.tokenType || decoded.tokenType === 'access') {
          const user = await User.findById(decoded.id);
          if (
            user &&
            (!user.lastLogoutAt || !decoded.iat || decoded.iat * 1000 > user.lastLogoutAt.getTime() + 500)
          ) {
            req.user = user;
            req.token = token;
          }
        }
      }
    }
  } catch (error) {
    // If token is invalid in optionalAuth, proceed as unauthenticated
    req.user = null;
  }
  next();
};

/**
 * Middleware to ensure the authenticated user has completed their profile.
 */
export const requireProfileComplete = (req, res, next) => {
  if (!req.user) {
    return sendError(res, 'Authentication required.', 401);
  }

  const isComplete = typeof req.user.checkProfileComplete === 'function'
    ? req.user.checkProfileComplete()
    : req.user.isProfileComplete === true;

  if (!isComplete) {
    return sendError(res, 'Profile completion is required to access this resource.', 403, {
      requiresProfileCompletion: true,
      nextStep: 'COMPLETE_PROFILE',
    });
  }

  next();
};

/**
 * Role-based authorization middleware: restricts access strictly to admin users
 */
export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return sendError(res, 'Authentication required. Please sign in as an administrator.', 401);
  }

  if (req.user.role !== 'admin') {
    return sendError(res, 'Access denied. Administrator privileges required to access this resource.', 403);
  }

  next();
};

export default {
  authenticate,
  optionalAuth,
  requireProfileComplete,
  requireAdmin,
};

