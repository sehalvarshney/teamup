import { Router } from 'express';
import { getMe, login, logout, register } from '../controllers/auth.controller.js';
import {
  exchangeOAuthSchema,
  exchangeOAuthSession,
  githubCallback,
  googleCallback,
  startGithubAuth,
  startGoogleAuth
} from '../controllers/oauth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);

// OAuth 2.0 routes (Google & GitHub)
router.get('/google', authLimiter, startGoogleAuth);
router.get('/google/callback', authLimiter, googleCallback);
router.get('/github', authLimiter, startGithubAuth);
router.get('/github/callback', authLimiter, githubCallback);
router.post('/oauth/exchange', authLimiter, validate({ body: exchangeOAuthSchema }), exchangeOAuthSession);

export default router;
