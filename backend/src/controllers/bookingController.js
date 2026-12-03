const bookingService = require('../services/bookingService');

async function createBooking(req, res, next) {
  try {
    const booking = await bookingService.createBooking(req.body, req.user);
    res.status(201).json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
}

async function checkConflicts(req, res, next) {
  try {
    const result = await bookingService.checkConflicts(req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function listBookings(req, res, next) {
  try {
    const result = await bookingService.listBookings(req.query, req.user);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function getBooking(req, res, next) {
  try {
    const booking = await bookingService.getBookingById(req.params.id, req.user);
    res.json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
}

async function approveBooking(req, res, next) {
  try {
    const booking = await bookingService.approveBooking(req.params.id, req.user);
    res.json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
}

async function rejectBooking(req, res, next) {
  try {
    const booking = await bookingService.rejectBooking(req.params.id, req.user, req.body.reason);
    res.json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
}

async function cancelBooking(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking(req.params.id, req.user, req.body?.reason);
    res.json({ success: true, data: { booking } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createBooking,
  checkConflicts,
  listBookings,
  getBooking,
  approveBooking,
  rejectBooking,
  cancelBooking,
};
