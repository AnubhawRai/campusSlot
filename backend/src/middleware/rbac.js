const ApiError = require('../utils/apiError');

/**
 * Enforces role-based access control on the backend.
 * Example: requireRole('ADMIN') or requireRole('FACULTY', 'ADMIN')
 */
function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Access denied. Required role: ${allowedRoles.join(' or ')}`,
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
}

module.exports = { requireRole };
