const express = require('express');
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const validateRequest = require('../middleware/validateRequest');
const { validateUuidParam } = require('../middleware/validateParams');
const { adminUpdateUserSchema } = require('../validators/authValidator');

const router = express.Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', userController.listUsers);
router.patch(
  '/:id',
  validateUuidParam('id'),
  validateRequest(adminUpdateUserSchema),
  userController.updateUser
);

module.exports = router;
