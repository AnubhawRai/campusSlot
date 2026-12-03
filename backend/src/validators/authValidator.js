const { z } = require('zod');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Valid university email is required').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100)
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
  department: z.string().trim().max(120).optional().or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    department: z.string().trim().max(120).nullable().optional(),
    currentPassword: z.string().min(1).optional(),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(100)
      .regex(/[A-Za-z]/, 'New password must include at least one letter')
      .regex(/[0-9]/, 'New password must include at least one number')
      .optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) return false;
      return true;
    },
    {
      message: 'Current password is required to set a new password',
      path: ['currentPassword'],
    }
  );

const adminUpdateUserSchema = z
  .object({
    role: z.enum(['STUDENT', 'FACULTY', 'ADMIN']).optional(),
    isActive: z.boolean().optional(),
    department: z.string().trim().max(120).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field (role, isActive, department) must be provided',
  });

const otpRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid university email is required'),
});

const otpVerifySchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid university email is required'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  adminUpdateUserSchema,
  otpRequestSchema,
  otpVerifySchema,
};
