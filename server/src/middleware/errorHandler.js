import { ZodError } from 'zod';
import { sendError } from '../utils/apiResponse.js';

export function errorHandler(err, req, res, _next) {
  if (err?.isOperational) {
    return sendError(res, err.code, err.message, err.statusCode);
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues?.[0];
    const message = firstIssue
      ? `${firstIssue.path.join('.') || 'input'}: ${firstIssue.message}`
      : 'Validation failed';
    return sendError(res, 'VALIDATION_ERROR', message, 400);
  }

  if (err?.name === 'CastError') {
    return sendError(res, 'INVALID_ID', `Invalid ${err.path || 'identifier'} format`, 400);
  }

  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return sendError(res, 'VALIDATION_ERROR', messages[0] || 'Database validation error', 400);
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'resource';
    return sendError(res, 'DUPLICATE_RESOURCE', `Duplicate ${field}`, 409);
  }

  if (err?.name === 'TokenExpiredError') {
    return sendError(res, 'TOKEN_EXPIRED', 'Session expired, please log in again', 401);
  }

  if (err?.name === 'JsonWebTokenError') {
    return sendError(res, 'TOKEN_INVALID', 'Invalid authentication token', 401);
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[ErrorHandler]', err);
  }

  return sendError(res, 'INTERNAL_ERROR', 'An unexpected server error occurred', 500);
}
