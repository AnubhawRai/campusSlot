import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app';
import { installInMemoryPrisma } from './helpers/mockPrisma';

function futureIso(daysOffset, hour, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysOffset);
  d.setUTCHours(hour, minute, 0, 0);
  return d.toISOString();
}

describe('Phase 3: Bookings, Conflict Detection, Concurrency, Notifications & Analytics', () => {
  let store;
  let adminToken;
  let studentToken;
  let otherStudentToken;
  let approvalLabId;
  let autoConfirmRoomId;

  beforeEach(async () => {
    store = installInMemoryPrisma();

    const adminHash = await bcrypt.hash('AdminPass123', 10);
    store.users.push({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Admin User',
      email: 'admin@campusslot.edu',
      passwordHash: adminHash,
      role: 'ADMIN',
      department: 'Operations',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@campusslot.edu', password: 'AdminPass123' });
    adminToken = adminLogin.body.data.token;

    const s1 = await request(app).post('/api/auth/register').send({
      name: 'Riya',
      email: 'riya@campusslot.edu',
      password: 'Password123',
      department: 'CSE',
    });
    studentToken = s1.body.data.token;

    const s2 = await request(app).post('/api/auth/register').send({
      name: 'Kabir',
      email: 'kabir@campusslot.edu',
      password: 'Password123',
      department: 'ECE',
    });
    otherStudentToken = s2.body.data.token;

    const labRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'CS Lab 101',
        type: 'COMPUTER_LAB',
        building: 'Turing Block',
        floor: 1,
        capacity: 40,
        equipment: ['projector', 'workstations'],
        requiresApproval: true,
      });
    approvalLabId = labRes.body.data.resource.id;

    const autoRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Meeting Room M-1',
        type: 'MEETING_ROOM',
        building: 'Turing Block',
        floor: 3,
        capacity: 12,
        equipment: ['whiteboard'],
        requiresApproval: false,
      });
    autoConfirmRoomId = autoRes.body.data.resource.id;
  });

  it('creates PENDING booking for approval-required resource and CONFIRMED for auto-confirm resource', async () => {
    const pendingRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: approvalLabId,
        title: 'AI Study Group',
        expectedAttendees: 25,
        startTime: futureIso(2, 10, 0),
        endTime: futureIso(2, 12, 0),
      });

    expect(pendingRes.status).toBe(201);
    expect(pendingRes.body.data.booking.status).toBe('PENDING');

    const autoRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: autoConfirmRoomId,
        title: 'Team Standup',
        expectedAttendees: 6,
        startTime: futureIso(2, 10, 0),
        endTime: futureIso(2, 11, 0),
      });

    expect(autoRes.status).toBe(201);
    expect(autoRes.body.data.booking.status).toBe('CONFIRMED');
  });

  it('rejects invalid time ranges, past timestamps, and over-capacity bookings', async () => {
    const invalidRange = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: autoConfirmRoomId,
        title: 'Backwards Slot',
        expectedAttendees: 4,
        startTime: futureIso(2, 14, 0),
        endTime: futureIso(2, 13, 0),
      });
    expect(invalidRange.status).toBe(400);

    const pastSlot = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: autoConfirmRoomId,
        title: 'Yesterday Slot',
        expectedAttendees: 4,
        startTime: futureIso(-2, 10, 0),
        endTime: futureIso(-2, 11, 0),
      });
    expect(pastSlot.status).toBe(400);

    const overCap = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: autoConfirmRoomId,
        title: 'Too Crowded',
        expectedAttendees: 50,
        startTime: futureIso(2, 10, 0),
        endTime: futureIso(2, 11, 0),
      });
    expect(overCap.status).toBe(400);
    expect(overCap.body.error.code).toBe('CAPACITY_EXCEEDED');
  });

  it('rejects overlapping bookings and allows exact adjacent [start, end) slots', async () => {
    // 10:00 - 11:00 CONFIRMED
    const first = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: autoConfirmRoomId,
        title: 'Slot 1',
        expectedAttendees: 5,
        startTime: futureIso(3, 10, 0),
        endTime: futureIso(3, 11, 0),
      });
    expect(first.status).toBe(201);

    // 10:30 - 11:30 overlaps -> 409 Conflict
    const overlap = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${otherStudentToken}`)
      .send({
        resourceId: autoConfirmRoomId,
        title: 'Overlapping Slot',
        expectedAttendees: 5,
        startTime: futureIso(3, 10, 30),
        endTime: futureIso(3, 11, 30),
      });
    expect(overlap.status).toBe(409);
    expect(overlap.body.error.code).toBe('BOOKING_CONFLICT');

    // 11:00 - 12:00 adjacent -> 201 Created!
    const adjacent = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${otherStudentToken}`)
      .send({
        resourceId: autoConfirmRoomId,
        title: 'Adjacent Slot',
        expectedAttendees: 5,
        startTime: futureIso(3, 11, 0),
        endTime: futureIso(3, 12, 0),
      });
    expect(adjacent.status).toBe(201);
    expect(adjacent.body.data.booking.status).toBe('CONFIRMED');
  });

  it('allows only one of two simultaneous concurrent requests for the same slot', async () => {
    const payloadA = {
      resourceId: autoConfirmRoomId,
      title: 'Concurrent Request A',
      expectedAttendees: 4,
      startTime: futureIso(4, 15, 0),
      endTime: futureIso(4, 16, 0),
    };
    const payloadB = {
      resourceId: autoConfirmRoomId,
      title: 'Concurrent Request B',
      expectedAttendees: 4,
      startTime: futureIso(4, 15, 0),
      endTime: futureIso(4, 16, 0),
    };

    const [resA, resB] = await Promise.all([
      request(app).post('/api/bookings').set('Authorization', `Bearer ${studentToken}`).send(payloadA),
      request(app).post('/api/bookings').set('Authorization', `Bearer ${otherStudentToken}`).send(payloadB),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
  });

  it('prevents approving a second pending request that overlaps a newly approved booking', async () => {
    const req1 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: approvalLabId,
        title: 'Pending One',
        expectedAttendees: 20,
        startTime: futureIso(5, 10, 0),
        endTime: futureIso(5, 12, 0),
      });
    const req2 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${otherStudentToken}`)
      .send({
        resourceId: approvalLabId,
        title: 'Pending Two',
        expectedAttendees: 20,
        startTime: futureIso(5, 11, 0),
        endTime: futureIso(5, 13, 0),
      });

    expect(req1.status).toBe(201);
    expect(req2.status).toBe(201);

    // Concurrent admin approvals for overlapping pending requests -> only 1 succeeds
    const [app1, app2] = await Promise.all([
      request(app)
        .patch(`/api/bookings/${req1.body.data.booking.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .patch(`/api/bookings/${req2.body.data.booking.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`),
    ]);

    const statuses = [app1.status, app2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);
  });

  it('enforces booking privacy, cancellation, notifications, and admin analytics', async () => {
    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        resourceId: approvalLabId,
        title: 'Workshop',
        expectedAttendees: 30,
        startTime: futureIso(6, 9, 0),
        endTime: futureIso(6, 11, 0),
      });
    const bookingId = created.body.data.booking.id;

    // Another student cannot view or cancel Riya's booking
    const spyRes = await request(app)
      .get(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${otherStudentToken}`);
    expect(spyRes.status).toBe(403);

    const hijackCancel = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherStudentToken}`)
      .send({ reason: 'Unauthorized attempt' });
    expect(hijackCancel.status).toBe(403);

    // Admin rejects the booking -> notification sent to Riya
    const rejectRes = await request(app)
      .patch(`/api/bookings/${bookingId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Lab undergoing maintenance' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.booking.status).toBe('REJECTED');

    // Riya checks notifications and marks all read
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(2);
    expect(notifRes.body.data.notifications.some((n) => n.type === 'BOOKING_REJECTED')).toBe(true);

    const markAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(markAll.status).toBe(200);

    // Analytics blocked for STUDENT, accessible to ADMIN
    const studentAnalytics = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentAnalytics.status).toBe(403);

    const adminAnalytics = await request(app)
      .get('/api/analytics/overview?days=14')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAnalytics.status).toBe(200);
    expect(adminAnalytics.body.data.summary.totalBookings).toBe(1);
    expect(adminAnalytics.body.data.summary.REJECTED).toBe(1);

    const logsRes = await request(app)
      .get('/api/analytics/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs.some((l) => l.action === 'BOOKING_REJECTED')).toBe(true);
  });
});
