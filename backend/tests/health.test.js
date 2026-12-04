import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import vercelApp from '../api/index';

describe('Health Check, Vercel Entrypoint & CORS', () => {
  it('GET /api/health returns 200 OK with service status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('campusslot-pro-api');
  });

  it('Vercel serverless entrypoint exports Express app cleanly', async () => {
    const res = await request(vercelApp).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('blocks disallowed CORS origins and allows configured origin', async () => {
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-untrusted-site.example.com');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CORS_FORBIDDEN');
  });

  it('GET /api/unknown-route returns structured 404 error', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
