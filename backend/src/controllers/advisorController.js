const advisorService = require('../services/advisorService');

async function recommend(req, res, next) {
  try {
    const result = await advisorService.recommendResources(req.body.prompt);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { recommend };
