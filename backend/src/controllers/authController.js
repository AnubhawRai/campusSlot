const authService = require('../services/authService');

async function register(req, res, next) {
  try {
    const result = await authService.registerUser(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function logout(_req, res) {
  res.json({
    success: true,
    data: { message: 'Logged out successfully. Discard your client access token.' },
  });
}

async function getMe(req, res) {
  res.json({ success: true, data: { user: req.user } });
}

async function updateMe(req, res, next) {
  try {
    const user = await authService.updateOwnProfile(req.user.id, req.body);
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

async function requestOtp(req, res, next) {
  try {
    const result = await authService.requestOtp(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function verifyOtp(req, res, next) {
  try {
    const result = await authService.verifyOtp(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  getMe,
  updateMe,
  requestOtp,
  verifyOtp,
};
