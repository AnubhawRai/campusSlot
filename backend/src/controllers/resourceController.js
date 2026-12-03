const resourceService = require('../services/resourceService');

async function listResources(req, res, next) {
  try {
    const resources = await resourceService.listResources(req.query, req.user?.role || null);
    res.json({ success: true, data: { resources } });
  } catch (err) {
    next(err);
  }
}

async function getResource(req, res, next) {
  try {
    const { date } = req.query;
    const result = await resourceService.getResourceById(req.params.id, { date });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function createResource(req, res, next) {
  try {
    const resource = await resourceService.createResource(req.body, req.user.id);
    res.status(201).json({ success: true, data: { resource } });
  } catch (err) {
    next(err);
  }
}

async function updateResource(req, res, next) {
  try {
    const resource = await resourceService.updateResource(req.params.id, req.body, req.user.id);
    res.json({ success: true, data: { resource } });
  } catch (err) {
    next(err);
  }
}

async function deactivateResource(req, res, next) {
  try {
    const resource = await resourceService.deactivateResource(req.params.id, req.user.id);
    res.json({ success: true, data: { resource } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listResources,
  getResource,
  createResource,
  updateResource,
  deactivateResource,
};
