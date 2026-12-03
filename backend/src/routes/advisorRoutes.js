const express = require('express');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const advisorController = require('../controllers/advisorController');
const { authenticate } = require('../middleware/auth');
const validateRequest = require('../middleware/validateRequest');
const { advisorRequestSchema } = require('../validators/advisorValidator');

const router = express.Router();

const aiLimiter =
  env.NODE_ENV === 'test'
    ? (_req, _res, next) => next()
    : rateLimit({
        windowMs: env.RATE_LIMIT_WINDOW_MS,
        max: env.AI_RATE_LIMIT_MAX_REQUESTS,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          success: false,
          error: {
            code: 'AI_RATE_LIMIT_EXCEEDED',
            message: 'Too many AI advisor requests. Please wait before trying again.',
          },
        },
      });

router.post(
  '/recommend',
  authenticate,
  aiLimiter,
  validateRequest(advisorRequestSchema),
  advisorController.recommend
);

module.exports = router;
