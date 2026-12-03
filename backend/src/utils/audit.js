const prisma = require('../config/db');

/**
 * Records an immutable audit trail entry. Accepts an optional Prisma transaction client `tx`
 * so audit logging participates atomically in the enclosing database transaction.
 */
async function recordAuditLog({ actorId, action, entityType, entityId, metadata = {} }, tx = prisma) {
  return tx.auditLog.create({
    data: {
      actorId: actorId || null,
      action,
      entityType,
      entityId,
      metadata,
    },
  });
}

module.exports = { recordAuditLog };
