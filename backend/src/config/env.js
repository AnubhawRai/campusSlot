const path = require('path');
const dotenv = require('dotenv');

// Load from backend/.env first, then workspace root .env if present
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function requireEnv(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const isTest = process.env.NODE_ENV === 'test';

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 5000),
  DATABASE_URL:
    process.env.DATABASE_URL ||
    (isTest
      ? 'mysql://campusslot:campusslot_dev_password@localhost:3306/campusslot_pro_test'
      : ''),
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  JWT_SECRET: requireEnv(
    'JWT_SECRET',
    process.env.NODE_ENV === 'production' ? undefined : 'dev_only_campusslot_secret_change_in_prod_32chars'
  ),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  AI_PROVIDER: process.env.AI_PROVIDER || 'gemini',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  RATE_LIMIT_WINDOW_MS: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 200),
  AI_RATE_LIMIT_MAX_REQUESTS: Number(process.env.AI_RATE_LIMIT_MAX_REQUESTS || 30),
};

module.exports = env;
