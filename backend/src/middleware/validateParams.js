const { z } = require('zod');
const ApiError = require('../utils/apiError');

const uuidSchema = z.string().uuid('Invalid UUID parameter');

function validateUuidParam(paramName = 'id') {
  return (req, _res, next) => {
    const result = uuidSchema.safeParse(req.params[paramName]);
    if (!result.success) {
      return next(new ApiError(400, `Invalid ${paramName} format`, 'INVALID_ID'));
    }
    return next();
  };
}

module.exports = { validateUuidParam };
