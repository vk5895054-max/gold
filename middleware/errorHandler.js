import { sendError } from '../utils/responseHelper.js';

export const errorHandler = (err, req, res, next) => {
  console.error('[Error Caught]:', err.stack || err.message);

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return sendError(res, `Duplicate field value entered for '${field}'. Please provide a unique value.`, 409);
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((el) => ({
      field: el.path,
      message: el.message,
    }));
    return sendError(res, 'Database validation error', 422, errors);
  }

  // CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    return sendError(res, `Resource not found with id: ${err.value}`, 404);
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  return sendError(res, message, statusCode);
};

export default errorHandler;
