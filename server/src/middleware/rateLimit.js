import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export function createLimiter({ windowMs, max, code, message, forceEnable = false }) {
  if (env.disableRateLimit && !forceEnable) {
    return (_req, _res, next) => next();
  }
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: { code, message }
      });
    }
  });
}

export const globalLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  code: 'RATE_LIMIT_GLOBAL',
  message: 'Too many requests from this IP. Please try again shortly.'
});

export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  code: 'RATE_LIMIT_AUTH',
  message: 'Too many authentication attempts. Please try again in 15 minutes.'
});

export const swipeLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 200,
  code: 'RATE_LIMIT_SWIPE',
  message: 'Too many swipe requests. Please slow down.'
});

export const messageLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  code: 'RATE_LIMIT_MESSAGE',
  message: 'Message rate limit exceeded. Please wait a moment.'
});

export const reportLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15,
  code: 'RATE_LIMIT_REPORT',
  message: 'Too many reports submitted. Please try again later.'
});
