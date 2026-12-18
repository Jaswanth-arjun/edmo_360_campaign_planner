import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { SESSION_COOKIE_NAME } from '../../shared/src';
import { createApp } from '../src/app';
import {
  TEST_PASSWORD,
  advisorUser,
  loginAdvisor,
  loginMarketing,
  makeBrief,
  marketingUser,
  resetDatabase,
} from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetDatabase();
});

const marketingEndpoints: Array<['get' | 'post' | 'put', string]> = [
  ['get', '/api/dashboard/stats'],
  ['get', '/api/campaigns'],
  ['post', '/api/campaigns'],
  ['get', '/api/campaigns/does-not-exist'],
  ['get', '/api/assets'],
  ['get', '/api/audit-logs'],
  ['get', '/api/planning/assumptions'],
];

describe('authentication and RBAC', () => {
  it('rejects unauthenticated access to every business endpoint with 401', async () => {
    for (const [method, path] of marketingEndpoints) {
      const response = await request(app)[method](path).send({});
      expect(response.status, `${method.toUpperCase()} ${path}`).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHENTICATED');
      expect(response.body.data).toBeUndefined();
    }
    const launch = await request(app).post('/api/campaigns/abc/launch');
    expect(launch.status).toBe(401);
    const me = await request(app).get('/api/auth/me');
    expect(me.status).toBe(401);
  });

  it('keeps the health check public and returns a consistent 404 envelope for unknown API routes', async () => {
    const health = await request(app).get('/api/health').expect(200);
    expect(health.body.data.status).toBe('ok');
    expect(health.body.data.database).toBe('ok');

    const missing = await request(app).get('/api/not-a-real-route').expect(404);
    expect(missing.body.error.code).toBe('ENDPOINT_NOT_FOUND');
    expect(typeof missing.body.error.message).toBe('string');
  });

  it('signs in seeded users and exposes the current user through /auth/me without password data', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: '  MAYA.CHEN@example.edu ', password: TEST_PASSWORD })
      .expect(200);
    expect(response.body.data.user).toMatchObject({
      name: marketingUser.name,
      email: marketingUser.email,
      role: 'MARKETING',
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.headers['set-cookie'][0]).toMatch(new RegExp(`^${SESSION_COOKIE_NAME}=`));
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);

    const cookie = response.headers['set-cookie'];
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
    expect(me.body.data.user.email).toBe(marketingUser.email);
    expect(me.body.data.expiresAt).toEqual(expect.any(String));
  });

  it('rejects wrong passwords and unknown emails with the same generic 401', async () => {
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: marketingUser.email, password: 'WrongPassword!1' })
      .expect(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');

    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.edu', password: 'WrongPassword!1' })
      .expect(401);
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.message).toBe(wrong.body.error.message);

    const malformed = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email' })
      .expect(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(malformed.body)).not.toContain('WrongPassword');
  });

  it('forbids Admissions Advisors from every marketing endpoint with 403 ROLE_FORBIDDEN', async () => {
    const { agent, user } = await loginAdvisor(app);
    expect(user.role).toBe('ADMISSIONS_ADVISOR');

    for (const [method, path] of marketingEndpoints) {
      const response = await agent[method](path).send(makeBrief());
      expect(response.status, `${method.toUpperCase()} ${path}`).toBe(403);
      expect(response.body.error.code).toBe('ROLE_FORBIDDEN');
      expect(response.body.data).toBeUndefined();
    }
    await agent.post('/api/campaigns/some-id/assets/generate').expect(403);
    await agent.post('/api/campaigns/some-id/approve-plan').expect(403);
    await agent.post('/api/campaigns/some-id/launch').expect(403);
    await agent.post('/api/assets/some-id/approve').expect(403);
    await agent.put('/api/assets/some-id').send({ content: {} }).expect(403);

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.data.user.role).toBe('ADMISSIONS_ADVISOR');
    expect(me.body.data.user.email).toBe(advisorUser.email);
  });

  it('allows Marketing users through the role gate and creates no campaign from a rejected advisor request', async () => {
    const { agent: advisor } = await loginAdvisor(app);
    await advisor.post('/api/campaigns').send(makeBrief()).expect(403);

    const { agent } = await loginMarketing(app);
    const created = await agent.post('/api/campaigns').send(makeBrief()).expect(201);
    expect(created.body.data.status).toBe('DRAFT');

    const stats = await agent.get('/api/dashboard/stats').expect(200);
    expect(stats.body.data.counts.total).toBe(1);
    expect(stats.body.data.counts.draft).toBe(1);
    expect(stats.body.data.recentCampaigns).toHaveLength(1);
    // The advisor's forbidden request must not have created anything.
    const list = await agent.get('/api/campaigns').expect(200);
    expect(list.body.data).toHaveLength(1);
  });

  it('revokes the session server-side on logout so a copied cookie can no longer authenticate', async () => {
    const { agent } = await loginMarketing(app);
    const loginCookie = (
      await agent
        .post('/api/auth/login')
        .send({ email: marketingUser.email, password: TEST_PASSWORD })
    ).headers['set-cookie'];
    // Re-login above produced a fresh agent cookie; use the raw cookie header for a strict revocation check.
    const rawCookie = String(loginCookie[0]).split(';')[0];

    await request(app).get('/api/auth/me').set('Cookie', rawCookie).expect(200);
    await request(app).post('/api/auth/logout').set('Cookie', rawCookie).expect(200);

    const afterLogout = await request(app).get('/api/auth/me').set('Cookie', rawCookie).expect(401);
    expect(afterLogout.body.error.code).toBe('UNAUTHENTICATED');
    await request(app).get('/api/campaigns').set('Cookie', rawCookie).expect(401);

    // Logout is idempotent and succeeds without a session.
    await request(app).post('/api/auth/logout').expect(200);
  });

  it('rejects malformed JSON bodies with a clean 400 envelope', async () => {
    const { agent } = await loginMarketing(app);
    const response = await agent
      .post('/api/campaigns')
      .set('Content-Type', 'application/json')
      .send('{"eventType": "WEBINAR",');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});
