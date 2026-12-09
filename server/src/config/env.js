import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function deriveDummyUri(uri) {
  try {
    const parsed = new URL(uri);
    const dbName = parsed.pathname.replace(/^\//, '') || 'teamup';
    parsed.pathname = `/${dbName}_dummy`;
    return parsed.toString();
  } catch {
    return 'mongodb://127.0.0.1:27017/teamup_dummy';
  }
}

const DEV_FALLBACK_JWT = 'teamup_fallback_dev_secret_do_not_use_in_prod';
const port = Number(process.env.PORT) || 5000;
const nodeEnv = process.env.NODE_ENV || 'development';
const useDummyData = String(process.env.USE_DUMMY_DATA || '').toLowerCase() === 'true';
const realMongoUri = process.env.MONGODB_URI || (nodeEnv === 'production' ? '' : 'mongodb://127.0.0.1:27017/teamup');
const dummyMongoUri = process.env.MONGODB_DUMMY_URI || deriveDummyUri(realMongoUri);

const jwtSecret = (process.env.JWT_SECRET || '').trim() || (nodeEnv === 'production' ? '' : DEV_FALLBACK_JWT);
const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
const githubClientId = (process.env.GITHUB_CLIENT_ID || '').trim();
const githubClientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
const adminName = (process.env.ADMIN_NAME || 'TeamUp Admin').trim();
const adminEmail = (process.env.ADMIN_EMAIL || (nodeEnv === 'production' ? '' : 'admin@teamup.dev'))
  .trim()
  .toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || (nodeEnv === 'production' ? '' : 'Admin@1234');

if (nodeEnv === 'production') {
  if (!jwtSecret || jwtSecret === DEV_FALLBACK_JWT || jwtSecret.length < 32) {
    throw new Error('[Config] FATAL: JWT_SECRET must be set to at least 32 characters in production.');
  }
  if (!realMongoUri) {
    throw new Error('[Config] FATAL: MONGODB_URI must be configured in production.');
  }
  if (!adminEmail || !adminPassword || adminPassword === 'Admin@1234' || adminPassword.length < 10) {
    throw new Error('[Config] FATAL: Strong ADMIN_EMAIL and ADMIN_PASSWORD (>= 10 chars) are required in production.');
  }
}

export const env = {
  port,
  nodeEnv,
  useDummyData,
  dataMode: useDummyData ? 'dummy' : 'real',
  realMongoUri,
  dummyMongoUri,
  mongoUri: useDummyData ? dummyMongoUri : realMongoUri,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  serverUrl: (process.env.SERVER_URL || `http://localhost:${port}`).replace(/\/+$/, ''),
  googleClientId,
  googleClientSecret,
  googleEnabled: Boolean(googleClientId && googleClientSecret),
  githubClientId,
  githubClientSecret,
  githubEnabled: Boolean(githubClientId && githubClientSecret),
  adminName,
  adminEmail,
  adminPassword,
  disableRateLimit: process.env.DISABLE_RATE_LIMIT === 'true' && nodeEnv === 'test'
};
