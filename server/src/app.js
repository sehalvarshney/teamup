import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { mongoSanitizeMiddleware } from './middleware/sanitize.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import chatRoutes from './routes/chat.routes.js';
import deckRoutes from './routes/deck.routes.js';
import eventRoutes from './routes/event.routes.js';
import matchRoutes from './routes/match.routes.js';
import profileRoutes from './routes/profile.routes.js';
import safetyRoutes from './routes/safety.routes.js';
import skillRoutes from './routes/skill.routes.js';
import swipeRoutes from './routes/swipe.routes.js';
import teamRoutes from './routes/team.routes.js';
import { sendError, sendSuccess } from './utils/apiResponse.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

if (env.nodeEnv === 'production') {
  app.use((req, res, next) => {
    const proto = req.headers['x-forwarded-proto'];
    if (proto && proto !== 'https') {
      return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    }
    return next();
  });
}

app.use(
  helmet({
    hsts: env.nodeEnv === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false
  })
);
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(mongoSanitizeMiddleware);
app.use('/api/v1', globalLimiter);

app.get('/api/v1/health', (_req, res) => {
  return sendSuccess(
    res,
    {
      status: 'ok',
      service: 'teamup-api',
      dataMode: env.dataMode,
      useDummyData: env.useDummyData
    },
    'TeamUp API is healthy'
  );
});

app.get('/api/v1/config', (_req, res) => {
  return sendSuccess(
    res,
    {
      dataMode: env.dataMode,
      useDummyData: env.useDummyData,
      oauth: {
        google: env.googleEnabled,
        github: env.githubEnabled
      }
    },
    'Active runtime config fetched'
  );
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1', profileRoutes);
app.use('/api/v1/skills', skillRoutes);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1/events', deckRoutes);
app.use('/api/v1', swipeRoutes);
app.use('/api/v1/matches', matchRoutes);
app.use('/api/v1/matches', chatRoutes);
app.use('/api/v1', teamRoutes);
app.use('/api/v1', safetyRoutes);
app.use('/api/v1/admin', adminRoutes);

app.use((_req, res) => {
  return sendError(res, 'NOT_FOUND', 'API endpoint not found', 404);
});

app.use(errorHandler);

export default app;
