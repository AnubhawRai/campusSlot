const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validateRequest = require('../middleware/validateRequest');
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  otpRequestSchema,
  otpVerifySchema,
} = require('../validators/authValidator');

const router = express.Router();

router.post('/register', validateRequest(registerSchema), authController.register);
router.post('/login', validateRequest(loginSchema), authController.login);
router.post('/otp/request', validateRequest(otpRequestSchema), authController.requestOtp);
router.post('/otp/verify', validateRequest(otpVerifySchema), authController.verifyOtp);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.getMe);
router.patch('/me', authenticate, validateRequest(updateProfileSchema), authController.updateMe);

module.exports = router;
