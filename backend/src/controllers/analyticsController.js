const analyticsService = require('../services/analyticsService');

async function getOverview(req, res, next) {
  try {
    const overview = await analyticsService.getAnalyticsOverview(req.query.days);
    res.json({ success: true, data: overview });
  } catch (err) {
    next(err);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    const logs = await analyticsService.getAuditLogs(req.query.limit);
    res.json({ success: true, data: { logs } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  getAuditLogs,
};
