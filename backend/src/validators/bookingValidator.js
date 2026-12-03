const { z } = require('zod');

const MIN_BOOKING_MINUTES = 15;
const MAX_BOOKING_HOURS = 12;

const createBookingSchema = z
  .object({
    resourceId: z.string().uuid('Valid resourceId UUID is required'),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
    purpose: z.string().trim().max(1000).default(''),
    expectedAttendees: z.coerce.number().int().min(1, 'At least 1 attendee is required').max(5000),
    startTime: z.string().datetime({ offset: true, message: 'Valid ISO startTime is required' }),
    endTime: z.string().datetime({ offset: true, message: 'Valid ISO endTime is required' }),
  })
  .superRefine((data, ctx) => {
    const start = new Date(data.startTime);
    const end = new Date(data.endTime);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return;
    }

    if (end <= start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be strictly after start time',
      });
      return;
    }

    const durationMinutes = (end.getTime() - start.getTime()) / (1000 * 60);
    if (durationMinutes < MIN_BOOKING_MINUTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: `Booking duration must be at least ${MIN_BOOKING_MINUTES} minutes`,
      });
    }

    if (durationMinutes > MAX_BOOKING_HOURS * 60) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: `Booking duration cannot exceed ${MAX_BOOKING_HOURS} hours`,
      });
    }

    // Allow 2 minutes of clock skew for requests starting "now"
    const twoMinutesAgo = Date.now() - 2 * 60 * 1000;
    if (start.getTime() < twoMinutesAgo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startTime'],
        message: 'Booking start time cannot be in the past',
      });
    }
  });

const checkConflictsSchema = z
  .object({
    resourceId: z.string().uuid('Valid resourceId UUID is required'),
    startTime: z.string().datetime({ offset: true }),
    endTime: z.string().datetime({ offset: true }),
    excludeBookingId: z.string().uuid().optional(),
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'endTime must be strictly after startTime',
    path: ['endTime'],
  });

const listBookingsQuerySchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED']).optional(),
  resourceId: z.string().uuid().optional(),
  scope: z.enum(['mine', 'all']).default('mine'),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const rejectBookingSchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters').max(500),
});

const cancelBookingSchema = z.object({
  reason: z.string().trim().max(500).optional().default('Cancelled by requester'),
});

module.exports = {
  createBookingSchema,
  checkConflictsSchema,
  listBookingsQuerySchema,
  rejectBookingSchema,
  cancelBookingSchema,
};
