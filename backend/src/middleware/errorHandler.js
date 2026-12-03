const env = require('../config/env');
const ApiError = require('../utils/apiError');

function errorHandler(err, req, res, _next) {
  // Zod validation errors
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: err.errors.map((e) => ({
          path: e.path.join('.'),
          message: e.message,
        })),
      },
    });
  }

  // PostgreSQL exclusion constraint violation (23P01) or Prisma unique violation (P2002)
  if (err?.code === '23P01' || (err?.code === 'P2010' && String(err?.meta?.code) === '23P01')) {
    return res.status(409).json({
      success: false,
      error: {
        code: 'BOOKING_CONFLICT',
        message: 'This resource is already confirmed for an overlapping time slot.',
      },
    });
  }

  if (
    err?.name === 'PrismaClientInitializationError' ||
    err?.code === 'P1000' ||
    err?.code === 'P1001' ||
    err?.code === 'P2021'
  ) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database tables are not ready or connection failed. Run prisma migrate deploy and ensure MySQL is running.',
      },
    });
  }

  if (err?.code === 'P2002') {
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RECORD',
        message: 'A record with this unique value already exists.',
      },
    });
  }

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (env.NODE_ENV !== 'test') {
    console.error('[Unhandled Error]', err);
  }

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' ? 'An unexpected error occurred.' : err.message || 'Internal server error',
    },
  });
}

module.exports = errorHandler;
