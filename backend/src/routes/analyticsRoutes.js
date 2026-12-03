const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

const router = express.Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/overview', analyticsController.getOverview);
router.get('/audit-logs', analyticsController.getAuditLogs);

module.exports = router;
