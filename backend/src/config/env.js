const path = require('path');
const dotenv = require('dotenv');

// Load from backend/.env first, then workspace root .env if present (no-op on Vercel)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

function requireEnv(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const rawFrontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
const frontendOrigins = rawFrontendUrl
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const jwtSecret = requireEnv(
  'JWT_SECRET',
  isProduction ? undefined : 'dev_only_campusslot_secret_change_in_prod_32chars'
);

if (isProduction && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

const databaseUrl = isTest
  ? process.env.DATABASE_URL || 'mysql://campusslot:campusslot_dev_password@localhost:3306/campusslot_pro_test'
  : isProduction
  ? requireEnv('DATABASE_URL')
  : process.env.DATABASE_URL || '';

const env = {
  NODE_ENV: nodeEnv,
  IS_PRODUCTION: isProduction,
  PORT: Number(process.env.PORT || 5000),
  DATABASE_URL: databaseUrl,
  FRONTEND_URL: frontendOrigins[0] || 'http://localhost:5173',
  FRONTEND_ORIGINS: frontendOrigins,
  ALLOW_VERCEL_PREVIEWS: process.env.ALLOW_VERCEL_PREVIEWS === 'true',
  ALLOW_DEMO_OTP_PREVIEW: process.env.ALLOW_DEMO_OTP_PREVIEW === 'true',
  JWT_SECRET: jwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  AI_PROVIDER: process.env.AI_PROVIDER || 'gemini',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  RATE_LIMIT_WINDOW_MS: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 200),
  AI_RATE_LIMIT_MAX_REQUESTS: Number(process.env.AI_RATE_LIMIT_MAX_REQUESTS || 30),
};

module.exports = env;
