const express = require('express');
const bookingController = require('../controllers/bookingController');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const validateRequest = require('../middleware/validateRequest');
const { validateUuidParam } = require('../middleware/validateParams');
const {
  createBookingSchema,
  checkConflictsSchema,
  listBookingsQuerySchema,
  rejectBookingSchema,
  cancelBookingSchema,
} = require('../validators/bookingValidator');

const router = express.Router();

router.use(authenticate);

router.post(
  '/check-conflicts',
  validateRequest(checkConflictsSchema),
  bookingController.checkConflicts
);

router.get('/', validateRequest(listBookingsQuerySchema, 'query'), bookingController.listBookings);

router.post('/', validateRequest(createBookingSchema), bookingController.createBooking);

router.get('/:id', validateUuidParam('id'), bookingController.getBooking);

router.patch(
  '/:id/approve',
  requireRole('ADMIN'),
  validateUuidParam('id'),
  bookingController.approveBooking
);

router.patch(
  '/:id/reject',
  requireRole('ADMIN'),
  validateUuidParam('id'),
  validateRequest(rejectBookingSchema),
  bookingController.rejectBooking
);

router.patch(
  '/:id/cancel',
  validateUuidParam('id'),
  validateRequest(cancelBookingSchema),
  bookingController.cancelBooking
);

module.exports = router;
