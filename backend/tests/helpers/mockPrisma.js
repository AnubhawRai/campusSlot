const { randomUUID } = require('crypto');
const prisma = require('../../src/config/db');
const { intervalsOverlap } = require('../../src/utils/timeRange');

function createInMemoryStore() {
  return {
    users: [],
    otpCodes: [],
    resources: [],
    bookings: [],
    notifications: [],
    auditLogs: [],
  };
}

function pickFields(record, select) {
  if (!record) return null;
  if (!select) return { ...record };
  const out = {};
  for (const [k, v] of Object.entries(select)) {
    if (v === true) out[k] = record[k];
  }
  return out;
}

function matchesWhere(record, where = {}) {
  for (const [key, cond] of Object.entries(where)) {
    if (key === 'OR' && Array.isArray(cond)) {
      if (!cond.some((branch) => matchesWhere(record, branch))) return false;
      continue;
    }
    if (cond === undefined) continue;
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('contains' in cond) {
        const val = String(record[key] || '');
        const needle = String(cond.contains);
        if (!val.toLowerCase().includes(needle.toLowerCase())) {
          return false;
        }
      }
      if ('gte' in cond && !(record[key] >= cond.gte)) return false;
      if ('gt' in cond && !(new Date(record[key]) > new Date(cond.gt))) return false;
      if ('lt' in cond && !(new Date(record[key]) < new Date(cond.lt))) return false;
      if ('lte' in cond && !(new Date(record[key]) <= new Date(cond.lte))) return false;
      if ('in' in cond && !cond.in.includes(record[key])) return false;
      if ('not' in cond && record[key] === cond.not) return false;
      if ('hasEvery' in cond) {
        const arr = record[key] || [];
        if (!cond.hasEvery.every((item) => arr.includes(item))) return false;
      }
      continue;
    }
    if (record[key] !== cond) return false;
  }
  return true;
}

function installInMemoryPrisma() {
  const store = createInMemoryStore();

  const txClient = {
    user: {
      findUnique: async ({ where, select }) => {
        const found = store.users.find((u) =>
          where.id ? u.id === where.id : u.email === where.email
        );
        return pickFields(found, select);
      },
      findMany: async ({ where, select } = {}) => {
        return store.users
          .filter((u) => matchesWhere(u, where))
          .map((u) => pickFields(u, select));
      },
      create: async ({ data, select }) => {
        if (store.users.some((u) => u.email === data.email)) {
          const err = new Error('Unique constraint failed');
          err.code = 'P2002';
          throw err;
        }
        const now = new Date();
        const user = {
          id: data.id || randomUUID(),
          role: 'STUDENT',
          department: null,
          isActive: true,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        store.users.push(user);
        return pickFields(user, select);
      },
      update: async ({ where, data, select }) => {
        const idx = store.users.findIndex((u) => u.id === where.id);
        if (idx === -1) throw new Error('User not found');
        store.users[idx] = { ...store.users[idx], ...data, updatedAt: new Date() };
        return pickFields(store.users[idx], select);
      },
    },

    otpCode: {
      findFirst: async ({ where } = {}) => {
        const matched = store.otpCodes
          .filter((o) => matchesWhere(o, where))
          .sort((a, b) => b.createdAt - a.createdAt);
        return matched[0] || null;
      },
      create: async ({ data }) => {
        const row = {
          id: data.id || randomUUID(),
          attempts: 0,
          usedAt: null,
          ...data,
          createdAt: new Date(),
        };
        store.otpCodes.push(row);
        return { ...row };
      },
      update: async ({ where, data }) => {
        const idx = store.otpCodes.findIndex((o) => o.id === where.id);
        if (idx === -1) throw new Error('OTP not found');
        store.otpCodes[idx] = { ...store.otpCodes[idx], ...data };
        return { ...store.otpCodes[idx] };
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (let i = 0; i < store.otpCodes.length; i += 1) {
          if (matchesWhere(store.otpCodes[i], where)) {
            store.otpCodes[i] = { ...store.otpCodes[i], ...data };
            count += 1;
          }
        }
        return { count };
      },
    },

    resource: {
      findUnique: async ({ where }) => {
        return store.resources.find((r) => (where.id ? r.id === where.id : r.name === where.name)) || null;
      },
      findMany: async ({ where } = {}) => {
        return store.resources
          .filter((r) => matchesWhere(r, where))
          .sort((a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name));
      },
      create: async ({ data }) => {
        if (store.resources.some((r) => r.name === data.name)) {
          const err = new Error('Unique constraint failed');
          err.code = 'P2002';
          throw err;
        }
        const now = new Date();
        const resource = {
          id: data.id || randomUUID(),
          equipment: [],
          description: '',
          requiresApproval: true,
          isActive: true,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        store.resources.push(resource);
        return { ...resource };
      },
      update: async ({ where, data }) => {
        const idx = store.resources.findIndex((r) => r.id === where.id);
        if (idx === -1) throw new Error('Resource not found');
        store.resources[idx] = { ...store.resources[idx], ...data, updatedAt: new Date() };
        return { ...store.resources[idx] };
      },
    },

    booking: {
      findUnique: async ({ where, include } = {}) => {
        const b = store.bookings.find((item) => item.id === where.id);
        if (!b) return null;
        return attachBookingRelations(b, include);
      },
      findMany: async ({ where, select, include } = {}) => {
        const matched = store.bookings.filter((b) => matchesWhere(b, where));
        if (select) return matched.map((b) => pickFields(b, select));
        return matched.map((b) => attachBookingRelations(b, include));
      },
      findFirst: async ({ where } = {}) => {
        return store.bookings.find((b) => matchesWhere(b, where)) || null;
      },
      create: async ({ data, include } = {}) => {
        const now = new Date();
        const booking = {
          id: data.id || randomUUID(),
          purpose: '',
          status: 'PENDING',
          reviewedBy: null,
          reviewedAt: null,
          rejectionReason: null,
          cancellationReason: null,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        if (booking.status === 'CONFIRMED') {
          enforceNoOverlap(booking);
        }
        store.bookings.push(booking);
        return attachBookingRelations(booking, include);
      },
      update: async ({ where, data, include } = {}) => {
        const idx = store.bookings.findIndex((b) => b.id === where.id);
        if (idx === -1) throw new Error('Booking not found');
        const candidate = { ...store.bookings[idx], ...data, updatedAt: new Date() };
        if (candidate.status === 'CONFIRMED') {
          enforceNoOverlap(candidate);
        }
        store.bookings[idx] = candidate;
        return attachBookingRelations(candidate, include);
      },
      count: async ({ where } = {}) => {
        return store.bookings.filter((b) => matchesWhere(b, where)).length;
      },
    },

    notification: {
      findMany: async ({ where } = {}) => {
        return store.notifications
          .filter((n) => matchesWhere(n, where))
          .sort((a, b) => b.createdAt - a.createdAt);
      },
      create: async ({ data }) => {
        const n = {
          id: randomUUID(),
          bookingId: null,
          isRead: false,
          ...data,
          createdAt: new Date(),
        };
        store.notifications.push(n);
        return { ...n };
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (let i = 0; i < store.notifications.length; i += 1) {
          if (matchesWhere(store.notifications[i], where)) {
            store.notifications[i] = { ...store.notifications[i], ...data };
            count += 1;
          }
        }
        return { count };
      },
    },

    auditLog: {
      findMany: async ({ where, include } = {}) => {
        return store.auditLogs
          .filter((a) => matchesWhere(a, where))
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((log) => {
            if (!include?.actor) return log;
            const actor = store.users.find((u) => u.id === log.actorId);
            return {
              ...log,
              actor: actor ? { id: actor.id, name: actor.name, email: actor.email, role: actor.role } : null,
            };
          });
      },
      create: async ({ data }) => {
        const log = {
          id: randomUUID(),
          actorId: null,
          metadata: {},
          ...data,
          createdAt: new Date(),
        };
        store.auditLogs.push(log);
        return { ...log };
      },
    },

    $queryRaw: async () => [{ id: 'locked' }],
    $executeRaw: async () => 1,
  };

  function enforceNoOverlap(candidate) {
    const conflict = store.bookings.find(
      (b) =>
        b.id !== candidate.id &&
        b.resourceId === candidate.resourceId &&
        b.status === 'CONFIRMED' &&
        intervalsOverlap(b.startTime, b.endTime, candidate.startTime, candidate.endTime)
    );
    if (conflict) {
      const err = new Error('Exclusion constraint violation');
      err.code = '23P01';
      throw err;
    }
  }

  function attachBookingRelations(b, include) {
    const out = { ...b };
    if (include?.resource) {
      out.resource = store.resources.find((r) => r.id === b.resourceId) || null;
    }
    if (include?.user) {
      const u = store.users.find((usr) => usr.id === b.userId);
      out.user = u ? { id: u.id, name: u.name, email: u.email, role: u.role, department: u.department } : null;
    }
    if (include?.reviewer) {
      const rev = store.users.find((usr) => usr.id === b.reviewedBy);
      out.reviewer = rev ? { id: rev.id, name: rev.name, email: rev.email } : null;
    }
    return out;
  }

  let txQueue = Promise.resolve();
  Object.assign(prisma, txClient);
  prisma.$transaction = async (fn) => {
    const run = txQueue.then(() => fn(txClient));
    txQueue = run.catch(() => {});
    return run;
  };

  return store;
}

module.exports = { installInMemoryPrisma };
