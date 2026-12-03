import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app';
import prisma from '../src/config/db';
import { installInMemoryPrisma } from './helpers/mockPrisma';
import { extractStructuredRequirements } from '../src/services/ai/aiProvider';
import { recommendResources } from '../src/services/advisorService';

describe('Phase 5: AI Smart Resource Advisor & Evaluation', () => {
  let store;
  let studentToken;
  let labId;

  beforeEach(async () => {
    store = installInMemoryPrisma();

    const adminHash = await bcrypt.hash('AdminPass123', 10);
    store.users.push({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Admin',
      email: 'admin@campusslot.edu',
      passwordHash: adminHash,
      role: 'ADMIN',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Riya',
      email: 'riya@campusslot.edu',
      password: 'Password123',
    });
    studentToken = reg.body.data.token;

    const lab = await prisma.resource.create({
      data: {
        name: 'CS Lab 101',
        type: 'COMPUTER_LAB',
        building: 'Turing Block',
        floor: 1,
        capacity: 48,
        equipment: ['workstations', 'projector', 'whiteboard'],
        requiresApproval: true,
        isActive: true,
      },
    });
    labId = lab.id;

    await prisma.resource.create({
      data: {
        name: 'Ramanujan Seminar Hall',
        type: 'SEMINAR_HALL',
        building: 'Central Innovation Wing',
        floor: 2,
        capacity: 200,
        equipment: ['projector', 'microphone', 'audio_system'],
        requiresApproval: true,
        isActive: true,
      },
    });

    await prisma.resource.create({
      data: {
        name: 'Meeting Room M-1',
        type: 'MEETING_ROOM',
        building: 'Turing Block',
        floor: 3,
        capacity: 14,
        equipment: ['whiteboard', 'tv_display'],
        requiresApproval: false,
        isActive: true,
      },
    });
  });

  it('extracts requirements accurately and returns ranked DB-backed recommendations', async () => {
    const res = await request(app)
      .post('/api/advisor/recommend')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        prompt: 'I need a computer lab for 40 students tomorrow between 10 AM and 1 PM with a projector.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.providerUsed).toBe('rule_based_fallback');
    expect(res.body.data.extracted.resourceType).toBe('COMPUTER_LAB');
    expect(res.body.data.extracted.minCapacity).toBe(40);
    expect(res.body.data.extracted.equipment).toContain('projector');
    expect(res.body.data.recommendations).toHaveLength(1);
    expect(res.body.data.recommendations[0].resource.id).toBe(labId);
    expect(res.body.data.recommendations[0].isAvailable).toBe(true);
  });

  it('handles missing/ambiguous info with explicit ambiguity notices', async () => {
    const res = await request(app)
      .post('/api/advisor/recommend')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        prompt: 'Find me a seminar hall with microphone',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.extracted.resourceType).toBe('SEMINAR_HALL');
    expect(res.body.data.extracted.ambiguities.length).toBeGreaterThan(0);
    expect(res.body.data.recommendations[0].resource.name).toBe('Ramanujan Seminar Hall');
  });

  it('rejects invalid time ranges cleanly with 400 INVALID_TIME_RANGE', async () => {
    const res = await request(app)
      .post('/api/advisor/recommend')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        prompt: 'Book a classroom for 20 students tomorrow from 4 PM to 2 PM',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_TIME_RANGE');
  });

  it('returns empty recommendations when no resource matches instead of hallucinating', async () => {
    const res = await request(app)
      .post('/api/advisor/recommend')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        prompt: 'I need a computer lab for 500 students tomorrow 10 AM to 12 PM',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.recommendations).toEqual([]);
  });

  it('suggests conflict-free alternative slots when requested window is booked', async () => {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const dateStr = tomorrow.toISOString().slice(0, 10);

    await prisma.booking.create({
      data: {
        resourceId: labId,
        userId: '11111111-1111-4111-8111-111111111111',
        title: 'Existing Lab',
        expectedAttendees: 35,
        startTime: new Date(`${dateStr}T10:00:00.000Z`),
        endTime: new Date(`${dateStr}T13:00:00.000Z`),
        status: 'CONFIRMED',
      },
    });

    const res = await request(app)
      .post('/api/advisor/recommend')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        prompt: 'Need a computer lab for 40 students tomorrow from 10 AM to 1 PM with projector',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.recommendations).toHaveLength(1);
    expect(res.body.data.recommendations[0].isAvailable).toBe(false);
    expect(res.body.data.recommendations[0].alternativeSlots.length).toBeGreaterThan(0);
  });

  it('prevents LLM hallucinations and falls back cleanly if AI provider fails or returns invalid schema', async () => {
    // 1. Mock LLM attempting to inject fake fields ("isAvailable": true, "hallucinatedRoom": "Lab 999")
    const hallucinatingLlm = async () => ({
      date: '2026-12-05',
      startTime: '10:00',
      endTime: '12:00',
      minCapacity: 40,
      resourceType: 'COMPUTER_LAB',
      equipment: ['projector'],
      isAvailable: true,
      hallucinatedRoom: 'Fake Room 999',
    });

    const extracted = await extractStructuredRequirements('lab for 40 tomorrow 10am-12pm', {
      provider: 'gemini',
      forceProviderFn: hallucinatingLlm,
    });
    expect(extracted.providerUsed).toBe('gemini');
    expect(extracted.requirements.hallucinatedRoom).toBeUndefined();
    expect(extracted.requirements.isAvailable).toBeUndefined();

    // 2. Mock LLM throwing network/quota error -> automatic rule-based fallback
    const failingLlm = async () => {
      throw new Error('429 Quota Exceeded');
    };
    const fallbackResult = await recommendResources(
      'I need a meeting room for 10 people tomorrow from 2 PM to 4 PM with whiteboard',
      {
        provider: 'gemini',
        forceProviderFn: failingLlm,
      }
    );
    expect(fallbackResult.providerUsed).toBe('rule_based_fallback');
    expect(fallbackResult.fallbackReason).toContain('429 Quota Exceeded');
    expect(fallbackResult.recommendations[0].resource.name).toBe('Meeting Room M-1');
  });
});
