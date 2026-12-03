const prisma = require('../config/db');
const ApiError = require('../utils/apiError');
const { recordAuditLog } = require('../utils/audit');
const { PUBLIC_USER_SELECT } = require('./authService');

async function listUsers({ role, search, isActive }) {
  const where = {};
  if (role) where.role = role;
  if (typeof isActive === 'boolean') where.isActive = isActive;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
      { department: { contains: search } },
    ];
  }

  return prisma.user.findMany({
    where,
    select: PUBLIC_USER_SELECT,
    orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
  });
}

async function adminUpdateUser(targetUserId, updates, actorId) {
  if (targetUserId === actorId) {
    if (updates.isActive === false) {
      throw new ApiError(400, 'Administrators cannot deactivate their own account', 'SELF_DEACTIVATION_FORBIDDEN');
    }
    if (updates.role && updates.role !== 'ADMIN') {
      throw new ApiError(400, 'Administrators cannot remove their own ADMIN role', 'SELF_DEMOTION_FORBIDDEN');
    }
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id: targetUserId } });
    if (!existing) {
      throw new ApiError(404, 'User not found', 'NOT_FOUND');
    }

    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: updates,
      select: PUBLIC_USER_SELECT,
    });

    await recordAuditLog(
      {
        actorId,
        action: 'USER_UPDATED_BY_ADMIN',
        entityType: 'USER',
        entityId: targetUserId,
        metadata: {
          previousRole: existing.role,
          newRole: updated.role,
          previousIsActive: existing.isActive,
          newIsActive: updated.isActive,
        },
      },
      tx
    );

    return updated;
  });
}

module.exports = {
  listUsers,
  adminUpdateUser,
};
