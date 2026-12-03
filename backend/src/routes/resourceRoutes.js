const express = require('express');
const resourceController = require('../controllers/resourceController');
const { authenticate, optionalAuthenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const validateRequest = require('../middleware/validateRequest');
const { validateUuidParam } = require('../middleware/validateParams');
const {
  createResourceSchema,
  updateResourceSchema,
  listResourcesQuerySchema,
} = require('../validators/resourceValidator');

const router = express.Router();

router.get(
  '/',
  optionalAuthenticate,
  validateRequest(listResourcesQuerySchema, 'query'),
  resourceController.listResources
);
router.get('/:id', validateUuidParam('id'), resourceController.getResource);

router.post(
  '/',
  authenticate,
  requireRole('ADMIN'),
  validateRequest(createResourceSchema),
  resourceController.createResource
);

router.patch(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validateUuidParam('id'),
  validateRequest(updateResourceSchema),
  resourceController.updateResource
);

router.delete(
  '/:id',
  authenticate,
  requireRole('ADMIN'),
  validateUuidParam('id'),
  resourceController.deactivateResource
);

module.exports = router;
