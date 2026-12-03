const { z } = require('zod');
const { resourceTypeEnum } = require('./resourceValidator');

const advisorRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(5, 'Please describe the room or lab you need (at least 5 characters)')
    .max(500, 'Request prompt cannot exceed 500 characters'),
});

// Strict schema for structured JSON output returned by any AI provider or fallback parser.
// Notice .strip() ensures any hallucinated properties (like "isAvailable" or "roomId") are discarded.
const extractedRequirementsSchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
      .nullable()
      .default(null),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'startTime must be HH:MM (24-hour)')
      .nullable()
      .default(null),
    endTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'endTime must be HH:MM (24-hour)')
      .nullable()
      .default(null),
    minCapacity: z.coerce.number().int().min(1).max(5000).nullable().default(null),
    resourceType: resourceTypeEnum.nullable().default(null),
    equipment: z.array(z.string().trim().toLowerCase().min(1).max(60)).max(15).default([]),
    building: z.string().trim().max(120).nullable().default(null),
    ambiguities: z.array(z.string().trim().max(200)).max(5).default([]),
  })
  .strip();

module.exports = {
  advisorRequestSchema,
  extractedRequirementsSchema,
};
