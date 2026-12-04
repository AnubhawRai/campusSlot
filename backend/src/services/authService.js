const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/apiError');
const { recordAuditLog } = require('../utils/audit');

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

async function registerUser({ name, email, password, department }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists', 'EMAIL_IN_USE');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // Public self-registration is strictly scoped to STUDENT role to prevent privilege escalation.
  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: 'STUDENT',
      department: department || null,
    },
    select: PUBLIC_USER_SELECT,
  });

  const token = signAccessToken(user);
  return { user, token };
}

async function loginUser({ email, password }) {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Please contact an administrator.', 'ACCOUNT_DISABLED');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  const token = signAccessToken(safeUser);
  return { user: safeUser, token };
}

async function updateOwnProfile(userId, { name, department, currentPassword, newPassword }) {
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) {
    throw new ApiError(404, 'User not found', 'NOT_FOUND');
  }

  const updateData = {};
  if (name !== undefined) updateData.name = name;
  if (department !== undefined) updateData.department = department;

  if (newPassword) {
    const matches = await bcrypt.compare(currentPassword, existing.passwordHash);
    if (!matches) {
      throw new ApiError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
    }
    updateData.passwordHash = await bcrypt.hash(newPassword, 10);
  }

  if (Object.keys(updateData).length === 0) {
    return {
      id: existing.id,
      name: existing.name,
      email: existing.email,
      role: existing.role,
      department: existing.department,
      isActive: existing.isActive,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
    };
  }

  return prisma.user.update({
    where: { id: userId },
    data: updateData,
    select: PUBLIC_USER_SELECT,
  });
}

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

async function requestOtp({ email }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new ApiError(404, 'No account found with this email. Please register first.', 'USER_NOT_FOUND');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Please contact an administrator.', 'ACCOUNT_DISABLED');
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const codeHash = await bcrypt.hash(otp, 8);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.otpCode.updateMany({
      where: { email, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.otpCode.create({
      data: {
        userId: user.id,
        email,
        codeHash,
        expiresAt,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'OTP_REQUESTED',
        entityType: 'USER',
        entityId: user.id,
        metadata: { email },
      },
      tx
    );
  });

  const showOtpPreview = env.NODE_ENV !== 'production' || env.ALLOW_DEMO_OTP_PREVIEW;

  return {
    message: showOtpPreview
      ? 'A 6-digit OTP has been generated for your account.'
      : 'OTP generated. Contact your administrator or enable demo preview if SMTP is not configured.',
    expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
    ...(showOtpPreview ? { devOtp: otp } : {}),
  };
}

async function verifyOtp({ email, otp }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new ApiError(401, 'Invalid email or OTP', 'INVALID_OTP');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Please contact an administrator.', 'ACCOUNT_DISABLED');
  }

  const record = await prisma.otpCode.findFirst({
    where: {
      email,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw new ApiError(401, 'OTP is invalid or has expired. Please request a new code.', 'INVALID_OTP');
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    throw new ApiError(429, 'Too many invalid OTP attempts. Please request a new code.', 'OTP_LOCKED');
  }

  const matches = await bcrypt.compare(otp, record.codeHash);
  if (!matches) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { attempts: record.attempts + 1 },
    });
    throw new ApiError(401, 'Incorrect OTP code. Please try again.', 'INVALID_OTP');
  }

  await prisma.$transaction(async (tx) => {
    await tx.otpCode.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'USER_OTP_LOGIN',
        entityType: 'USER',
        entityId: user.id,
        metadata: { email },
      },
      tx
    );
  });

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  const token = signAccessToken(safeUser);
  return { user: safeUser, token };
}

module.exports = {
  PUBLIC_USER_SELECT,
  registerUser,
  loginUser,
  updateOwnProfile,
  requestOtp,
  verifyOtp,
};
