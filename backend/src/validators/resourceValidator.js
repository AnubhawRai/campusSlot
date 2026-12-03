const { z } = require('zod');

const resourceTypeEnum = z.enum(['CLASSROOM', 'COMPUTER_LAB', 'SEMINAR_HALL', 'MEETING_ROOM']);

const createResourceSchema = z.object({
  name: z.string().trim().min(2, 'Resource name must be at least 2 characters').max(120),
  type: resourceTypeEnum,
  building: z.string().trim().min(2, 'Building name is required').max(120),
  floor: z.coerce.number().int().min(-5).max(100),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(5000),
  equipment: z
    .array(z.string().trim().toLowerCase().min(1).max(60))
    .max(30)
    .default([]),
  description: z.string().trim().max(1000).default(''),
  requiresApproval: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

const updateResourceSchema = createResourceSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided to update a resource' }
);

const listResourcesQuerySchema = z
  .object({
    type: resourceTypeEnum.optional(),
    building: z.string().trim().max(120).optional(),
    minCapacity: z.coerce.number().int().min(1).optional(),
    equipment: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .transform((val) => {
        if (!val) return [];
        const items = Array.isArray(val) ? val : val.split(',');
        return items.map((s) => s.trim().toLowerCase()).filter(Boolean);
      }),
    search: z.string().trim().max(120).optional(),
    startTime: z.string().datetime({ offset: true }).optional(),
    endTime: z.string().datetime({ offset: true }).optional(),
    onlyAvailable: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
    includeInactive: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
  })
  .refine(
    (q) => {
      if ((q.startTime && !q.endTime) || (!q.startTime && q.endTime)) return false;
      if (q.startTime && q.endTime) {
        return new Date(q.endTime) > new Date(q.startTime);
      }
      return true;
    },
    {
      message: 'Both startTime and endTime must be valid ISO timestamps with endTime > startTime',
      path: ['endTime'],
    }
  );

module.exports = {
  resourceTypeEnum,
  createResourceSchema,
  updateResourceSchema,
  listResourcesQuerySchema,
};
