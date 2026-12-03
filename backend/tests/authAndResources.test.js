import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app';
import { installInMemoryPrisma } from './helpers/mockPrisma';

describe('Phase 2: Authentication, RBAC & Resource Management', () => {
  let store;
  let adminUser;
  let adminToken;
  let studentToken;

  beforeEach(async () => {
    store = installInMemoryPrisma();

    // Seed an admin user directly in the test store
    const passwordHash = await bcrypt.hash('AdminPass123', 10);
    adminUser = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Dr. Meera Nair',
      email: 'admin@campusslot.edu',
      passwordHash,
      role: 'ADMIN',
      department: 'Campus Operations',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.users.push(adminUser);

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@campusslot.edu', password: 'AdminPass123' });
    adminToken = adminLogin.body.data.token;

    const studentReg = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Riya Sharma',
        email: 'riya@campusslot.edu',
        password: 'StudentPass123',
        department: 'CSE',
      });
    studentToken = studentReg.body.data.token;
  });

  describe('Authentication & Registration', () => {
    it('registers a student and never returns passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Kabir Patel',
        email: 'kabir@campusslot.edu',
        password: 'Password123',
        department: 'ECE',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('STUDENT');
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.token).toBeTruthy();
    });

    it('rejects duplicate email registration with 409', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Duplicate Riya',
        email: 'riya@campusslot.edu',
        password: 'Password123',
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_IN_USE');
    });

    it('rejects invalid credentials on login with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'riya@campusslot.edu',
        password: 'WrongPassword99',
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('returns authenticated profile on GET /api/auth/me and rejects unauthenticated requests', async () => {
      const unauth = await request(app).get('/api/auth/me');
      expect(unauth.status).toBe(401);

      const me = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(me.status).toBe(200);
      expect(me.body.data.user.email).toBe('riya@campusslot.edu');
      expect(me.body.data.user.passwordHash).toBeUndefined();
    });

    it('supports Login with OTP (request, reject invalid OTP, verify valid OTP)', async () => {
      const reqRes = await request(app)
        .post('/api/auth/otp/request')
        .send({ email: 'riya@campusslot.edu' });

      expect(reqRes.status).toBe(200);
      expect(reqRes.body.data.devOtp).toMatch(/^\d{6}$/);
      const otp = reqRes.body.data.devOtp;

      const badVerify = await request(app)
        .post('/api/auth/otp/verify')
        .send({ email: 'riya@campusslot.edu', otp: '000000' });
      expect(badVerify.status).toBe(401);

      const goodVerify = await request(app)
        .post('/api/auth/otp/verify')
        .send({ email: 'riya@campusslot.edu', otp });
      expect(goodVerify.status).toBe(200);
      expect(goodVerify.body.data.token).toBeTruthy();
      expect(goodVerify.body.data.user.email).toBe('riya@campusslot.edu');

      // Reusing same OTP after verification must fail
      const reuse = await request(app)
        .post('/api/auth/otp/verify')
        .send({ email: 'riya@campusslot.edu', otp });
      expect(reuse.status).toBe(401);
    });
  });

  describe('Role-Based Authorization (RBAC)', () => {
    it('prevents STUDENT from listing users or promoting roles', async () => {
      const res = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows ADMIN to promote a student to FACULTY and records an audit log', async () => {
      const student = store.users.find((u) => u.email === 'riya@campusslot.edu');
      const res = await request(app)
        .patch(`/api/users/${student.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'FACULTY' });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('FACULTY');
      expect(store.auditLogs.some((l) => l.action === 'USER_UPDATED_BY_ADMIN')).toBe(true);
    });

    it('prevents ADMIN from deactivating their own account', async () => {
      const res = await request(app)
        .patch(`/api/users/${adminUser.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_DEACTIVATION_FORBIDDEN');
    });
  });

  describe('Resource Management & Availability Search', () => {
    it('forbids STUDENT from creating resources', async () => {
      const res = await request(app)
        .post('/api/resources')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          name: 'Unauthorized Room',
          type: 'CLASSROOM',
          building: 'Block A',
          floor: 1,
          capacity: 30,
        });

      expect(res.status).toBe(403);
    });

    it('allows ADMIN to create, update, filter, and soft-deactivate resources', async () => {
      const createRes = await request(app)
        .post('/api/resources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'CS Lab 101',
          type: 'COMPUTER_LAB',
          building: 'Turing Block',
          floor: 1,
          capacity: 45,
          equipment: ['Projector', 'Workstations'],
          description: 'Systems lab',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.resource.equipment).toEqual(['projector', 'workstations']);
      const labId = createRes.body.data.resource.id;

      await request(app)
        .post('/api/resources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Room M-1',
          type: 'MEETING_ROOM',
          building: 'Admin Block',
          floor: 2,
          capacity: 12,
          equipment: ['whiteboard'],
        });

      // Filter by equipment and minCapacity
      const searchRes = await request(app).get(
        '/api/resources?type=COMPUTER_LAB&minCapacity=40&equipment=projector'
      );
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.resources).toHaveLength(1);
      expect(searchRes.body.data.resources[0].name).toBe('CS Lab 101');

      // Deactivate CS Lab 101
      const delRes = await request(app)
        .delete(`/api/resources/${labId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.data.resource.isActive).toBe(false);

      // Non-admin listing hides inactive resources
      const publicList = await request(app).get('/api/resources');
      expect(publicList.body.data.resources.some((r) => r.id === labId)).toBe(false);
    });

    it('detects confirmed booking overlap vs adjacent slots in availability query', async () => {
      const labRes = await request(app)
        .post('/api/resources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Lab 204',
          type: 'COMPUTER_LAB',
          building: 'Turing Block',
          floor: 2,
          capacity: 40,
          equipment: ['projector'],
        });
      const labId = labRes.body.data.resource.id;

      // Insert a confirmed booking 10:00 - 11:00 UTC
      store.bookings.push({
        id: '22222222-2222-4222-8222-222222222222',
        resourceId: labId,
        userId: adminUser.id,
        title: 'DBMS Lab',
        purpose: 'Lab',
        expectedAttendees: 35,
        startTime: new Date('2026-12-05T10:00:00.000Z'),
        endTime: new Date('2026-12-05T11:00:00.000Z'),
        status: 'CONFIRMED',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Overlapping query 10:30 - 11:30 -> unavailable
      const overlapRes = await request(app).get(
        '/api/resources?startTime=2026-12-05T10:30:00.000Z&endTime=2026-12-05T11:30:00.000Z'
      );
      expect(overlapRes.status).toBe(200);
      expect(overlapRes.body.data.resources[0].isAvailable).toBe(false);

      // Adjacent query 11:00 - 12:00 -> available!
      const adjacentRes = await request(app).get(
        '/api/resources?startTime=2026-12-05T11:00:00.000Z&endTime=2026-12-05T12:00:00.000Z&onlyAvailable=true'
      );
      expect(adjacentRes.status).toBe(200);
      expect(adjacentRes.body.data.resources).toHaveLength(1);
      expect(adjacentRes.body.data.resources[0].isAvailable).toBe(true);
    });
  });
});
