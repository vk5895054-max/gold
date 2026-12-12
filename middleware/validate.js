import { validationResult } from 'express-validator';
import { sendError } from '../utils/responseHelper.js';

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(
      res,
      'Validation failed. Please verify the supplied inputs.',
      422,
      errors.array().map((err) => ({
        field: err.path || err.param,
        message: err.msg,
      }))
    );
  }
  next();
};

export default validate;
