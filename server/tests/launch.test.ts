import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import type {
  AuditLogDto,
  CampaignDto,
  LaunchedChannelDto,
  Paginated,
  RegistrationFormContent,
} from '../../shared/src';
import { AUDIT_ACTIONS } from '../../shared/src';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import {
  approveAllAssets,
  createCampaignWithAssets,
  createCampaignWithRecommendations,
  loginMarketing,
  makeBrief,
  resetDatabase,
} from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetDatabase();
});

function registrationPayloadFor(campaign: CampaignDto) {
  const form = campaign.assets.find((asset) => asset.type === 'REGISTRATION_FORM')!
    .content as RegistrationFormContent;
  const programField = form.fields.find((field) => field.key === 'programInterest');
  return {
    fullName: 'Alex Rivera',
    email: 'Alex.Rivera@example.com',
    phone: '+1 555 0100',
    programInterest: programField?.options?.[0] ?? '',
    consent: true,
  };
}

describe('simulated launch gates, idempotency and persistence', () => {
  it('refuses to launch until every required asset is approved, then launches exactly the selected campaigns once', async () => {
    const { agent, user } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 4000 });
    const required = campaign.assets.length;
    expect(required).toBe(campaign.recommendations.filter((rec) => rec.isSelected).length + 2);

    // Authenticated user may fetch, but basic unauthenticated launch is denied elsewhere.
    const tooEarly = await agent.post(`/api/campaigns/${campaign.id}/launch`).expect(409);
    expect(tooEarly.body.error.code).toBe('ASSETS_NOT_APPROVED');
    expect(tooEarly.body.error.details).toHaveLength(required);
    expect(tooEarly.body.error.message).toMatch(/still awaiting approval/i);

    // Approve all but the registration form.
    const form = campaign.assets.find((asset) => asset.type === 'REGISTRATION_FORM')!;
    for (const asset of campaign.assets.filter((item) => item.id !== form.id)) {
      await agent.post(`/api/assets/${asset.id}/approve`).expect(200);
    }
    const almost = await agent.post(`/api/campaigns/${campaign.id}/launch`).expect(409);
    expect(almost.body.error.code).toBe('ASSETS_NOT_APPROVED');
    expect(almost.body.error.details).toHaveLength(1);
    expect(almost.body.error.details[0].path).toBe(form.id);
    expect(await prisma.launch.count()).toBe(0);

    const approvedForm = await agent.post(`/api/assets/${form.id}/approve`).expect(200);
    expect(approvedForm.body.data.status).toBe('APPROVED');
    const ready = (await agent.get(`/api/campaigns/${campaign.id}`).expect(200)).body
      .data as CampaignDto;
    expect(ready.status).toBe('READY_TO_LAUNCH');
    expect(ready.readiness).toMatchObject({
      ready: true,
      approvedAssetCount: required,
      requiredAssetCount: required,
    });
    expect(ready.launch).toBeNull();

    const launchedResponse = await agent.post(`/api/campaigns/${campaign.id}/launch`).expect(200);
    const launched = launchedResponse.body.data as CampaignDto;
    expect(launched.status).toBe('LAUNCHED');
    expect(launched.launchedAt).toEqual(expect.any(String));
    expect(launched.launch).not.toBeNull();
    const launch = launched.launch!;
    expect(launch.simulated).toBe(true);
    expect(launch.launchedAt).toBe(launched.launchedAt);
    expect(launch.launchedBy?.name).toBe('Maya Chen');

    const selected = launched.recommendations.filter((rec) => rec.isSelected);
    expect(launch.channels).toHaveLength(selected.length);
    expect(launch.channels.map((entry) => entry.recommendationId)).toEqual(
      selected.map((rec) => rec.id),
    );
    for (const entry of launch.channels as LaunchedChannelDto[]) {
      const rec = selected.find((item) => item.id === entry.recommendationId)!;
      const adAsset = launched.assets.find(
        (asset) => asset.type === 'AD_COPY' && asset.recommendationId === rec.id,
      )!;
      expect(entry).toMatchObject({
        channel: rec.channel,
        name: rec.name,
        allocatedBudgetCents: rec.allocatedBudgetCents,
        estimatedRegistrations: rec.estimatedRegistrations,
        adCopyAssetId: adAsset.id,
        adCopyVersion: adAsset.version,
      });
      expect(rec.launchedAt).toBe(launch.launchedAt);
      expect(adAsset.status).toBe('APPROVED');
    }
    expect(launch.totalAllocatedCents).toBe(
      selected.reduce((sum, rec) => sum + rec.allocatedBudgetCents, 0),
    );
    expect(launch.estimatedRegistrations).toBe(
      selected.reduce((sum, rec) => sum + rec.estimatedRegistrations, 0),
    );
    expect(launched.readiness.ready).toBe(false);
    expect(launched.readiness.blockers.join(' ')).toMatch(/already been launched/i);

    // Duplicate launches are rejected by the API and the database enforces one launch row.
    const duplicate = await agent.post(`/api/campaigns/${campaign.id}/launch`).expect(409);
    expect(duplicate.body.error.code).toBe('ALREADY_LAUNCHED');
    expect(await prisma.launch.count({ where: { campaignId: campaign.id } })).toBe(1);
    await expect(
      prisma.launch.create({
        data: {
          campaignId: campaign.id,
          launchedById: user.id,
          simulated: true,
          channelsJson: '[]',
          totalAllocatedCents: 0,
          estimatedRegistrations: 0,
        },
      }),
    ).rejects.toThrow();

    // Everything about a launched campaign is locked.
    const landing = launched.assets.find((asset) => asset.type === 'LANDING_PAGE')!;
    const assetEdit = await agent
      .put(`/api/assets/${landing.id}`)
      .send({ content: landing.content })
      .expect(409);
    expect(assetEdit.body.error.code).toBe('CAMPAIGN_LOCKED');
    const regenerate = await agent.post(`/api/assets/${landing.id}/regenerate`).expect(409);
    expect(regenerate.body.error.code).toBe('CAMPAIGN_LOCKED');
    const approve = await agent.post(`/api/assets/${landing.id}/approve`).expect(409);
    expect(approve.body.error.code).toBe('CAMPAIGN_LOCKED');
    const editBrief = await agent
      .put(`/api/campaigns/${campaign.id}`)
      .send(makeBrief())
      .expect(409);
    expect(editBrief.body.error.code).toBe('CAMPAIGN_LOCKED');
    const regenerateAssets = await agent
      .post(`/api/campaigns/${campaign.id}/assets/generate`)
      .expect(409);
    expect(regenerateAssets.body.error.code).toBe('CAMPAIGN_LOCKED');

    // Audit trail records launch confirmation and launch completion exactly once.
    const initiated = await agent
      .get(`/api/audit-logs?action=LAUNCH_INITIATED&campaignId=${campaign.id}`)
      .expect(200);
    expect(initiated.body.data.total).toBe(1);
    expect(initiated.body.data.items[0].metadata).toMatchObject({
      simulation: true,
      totalAllocatedCents: launch.totalAllocatedCents,
    });
    expect(initiated.body.data.items[0].metadata.channels).toHaveLength(selected.length);
    const completed = await agent
      .get(`/api/audit-logs?action=CAMPAIGN_LAUNCHED&campaignId=${campaign.id}`)
      .expect(200);
    expect(completed.body.data.total).toBe(1);
    expect(completed.body.data.items[0].details).toMatch(
      /No real advertising platforms were contacted/i,
    );
    expect(completed.body.data.items[0].metadata.channels).toHaveLength(selected.length);

    // Dashboard stats are computed from persisted rows.
    const stats = (await agent.get('/api/dashboard/stats').expect(200)).body.data;
    expect(stats.counts).toMatchObject({ total: 1, draft: 0, approved: 0, launched: 1 });
    expect(stats.breakdown.launched).toBe(1);
    expect(stats.recentCampaigns[0]).toMatchObject({ id: campaign.id, status: 'LAUNCHED' });
    expect(stats.recentCampaigns[0].launchedAt).toBe(launch.launchedAt);
    expect(
      stats.recentActivity.some((entry: AuditLogDto) => entry.action === 'CAMPAIGN_LAUNCHED'),
    ).toBe(true);

    // Completed campaigns still accept registrations and record them as launch-sourced.
    const registration = await agent
      .post(`/api/campaigns/${campaign.id}/registrations`)
      .send(registrationPayloadFor(launched))
      .expect(201);
    expect(registration.body.data.source).toBe('LAUNCHED');
    expect(registration.body.data.message).toMatch(/confirmation would be sent/i);
  });

  it('blocks launch before plan approval and before assets exist', async () => {
    const { agent } = await loginMarketing(app);
    const generated = await createCampaignWithRecommendations(agent, { paidBudget: 3000 });

    const beforePlan = await agent.post(`/api/campaigns/${generated.id}/launch`).expect(409);
    expect(beforePlan.body.error.code).toBe('PLAN_NOT_APPROVED');

    await agent.post(`/api/campaigns/${generated.id}/approve-plan`).expect(200);
    const beforeAssets = await agent.post(`/api/campaigns/${generated.id}/launch`).expect(409);
    expect(beforeAssets.body.error.code).toBe('ASSETS_NOT_GENERATED');

    const afterAssets = await agent
      .post(`/api/campaigns/${generated.id}/assets/generate`)
      .expect(201);
    const campaign = afterAssets.body.data as CampaignDto;
    expect(campaign.status).toBe('IN_REVIEW');
    expect(campaign.assets.every((asset) => asset.status === 'DRAFT')).toBe(true);
    const blocked = await agent.post(`/api/campaigns/${generated.id}/launch`).expect(409);
    expect(blocked.body.error.code).toBe('ASSETS_NOT_APPROVED');

    // Approve everything, then mark one asset invalid via an edit: the campaign drops out of READY_TO_LAUNCH.
    const ready = await approveAllAssets(agent, campaign);
    expect(ready.readiness.ready).toBe(true);
    const meta = ready.assets.find((asset) => asset.channel === 'META_ADS')!;
    await agent
      .put(`/api/assets/${meta.id}`)
      .send({
        content: {
          ...(meta.content as Record<string, unknown>),
          primaryText: 'Guaranteed admission for every attendee.',
        },
      })
      .expect(200);
    const noLongerReady = (await agent.get(`/api/campaigns/${generated.id}`).expect(200)).body
      .data as CampaignDto;
    expect(noLongerReady.status).toBe('IN_REVIEW');
    expect(noLongerReady.readiness.ready).toBe(false);
    expect(noLongerReady.readiness.pendingAssets.map((asset) => asset.id)).toContain(meta.id);
    expect(noLongerReady.readiness.failedValidation.map((asset) => asset.id)).toContain(meta.id);
    const launchBlocked = await agent.post(`/api/campaigns/${generated.id}/launch`).expect(409);
    expect(launchBlocked.body.error.code).toBe('ASSETS_NOT_APPROVED');
    expect(await prisma.launch.count()).toBe(0);
  });

  it('survives app restarts and retains sessions, campaign state, assets and audit logs', async () => {
    const { agent, user } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, {
      paidBudget: 2500,
      eventTitle: 'Data Science Preview Night',
    });
    const ready = await approveAllAssets(agent, campaign);
    await agent.post(`/api/campaigns/${ready.id}/launch`).expect(200);
    const beforeRestart = (await agent.get(`/api/campaigns/${ready.id}`).expect(200)).body
      .data as CampaignDto;

    // Simulate a process restart by building a completely new Express app.
    const restarted = createApp();
    // The existing session cookie still works because sessions live in SQLite.
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.data.user.id).toBe(user.id);
    const viaOldApp = await agent.get(`/api/campaigns/${ready.id}`).expect(200);
    expect(viaOldApp.body.data.status).toBe('LAUNCHED');

    // A brand-new login against the restarted app also sees the full persisted campaign.
    const fresh = await loginMarketing(restarted);
    const persisted = (await fresh.agent.get(`/api/campaigns/${ready.id}`).expect(200)).body
      .data as CampaignDto;
    expect(persisted).toMatchObject({
      id: beforeRestart.id,
      title: 'Data Science Preview Night',
      status: 'LAUNCHED',
      launchedAt: beforeRestart.launchedAt,
    });
    expect(persisted.plan).not.toBeNull();
    expect(persisted.launch!.id).toBe(beforeRestart.launch!.id);
    expect(persisted.launch!.channels).toEqual(beforeRestart.launch!.channels);
    expect(persisted.assets).toHaveLength(beforeRestart.assets.length);
    expect(persisted.assets.every((asset) => asset.status === 'APPROVED')).toBe(true);
    expect(persisted.recommendations.map((rec) => rec.id)).toEqual(
      beforeRestart.recommendations.map((rec) => rec.id),
    );

    const logsBefore = await agent
      .get(`/api/audit-logs?campaignId=${ready.id}&pageSize=100`)
      .expect(200);
    const logsAfter = await fresh.agent
      .get(`/api/audit-logs?campaignId=${ready.id}&pageSize=100`)
      .expect(200);
    expect(logsAfter.body.data.total).toBe(logsBefore.body.data.total);
    expect(logsAfter.body.data.items.map((item: AuditLogDto) => item.id)).toEqual(
      logsBefore.body.data.items.map((item: AuditLogDto) => item.id),
    );
    const duplicate = await fresh.agent.post(`/api/campaigns/${ready.id}/launch`).expect(409);
    expect(duplicate.body.error.code).toBe('ALREADY_LAUNCHED');

    // Logout invalidates the session persistently.
    await fresh.agent.post('/api/auth/logout').expect(200);
    await fresh.agent.get('/api/auth/me').expect(401);
  });

  it('captures preview registrations with form-level validation before launch', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 4000 });
    const payload = registrationPayloadFor(campaign);
    expect(payload.programInterest).toBeTruthy();

    const preview = await agent
      .post(`/api/campaigns/${campaign.id}/registrations`)
      .send(payload)
      .expect(201);
    expect(preview.body.data).toMatchObject({ source: 'PREVIEW' });
    expect(preview.body.data.message).toMatch(/Preview registration captured/i);

    const stored = await prisma.registration.findUnique({
      where: { id: preview.body.data.registrationId },
    });
    expect(stored).toMatchObject({
      campaignId: campaign.id,
      fullName: 'Alex Rivera',
      email: 'alex.rivera@example.com',
      consentGiven: true,
      source: 'PREVIEW',
    });

    const noConsent = await agent
      .post(`/api/campaigns/${campaign.id}/registrations`)
      .send({ ...payload, consent: false })
      .expect(422);
    expect(noConsent.body.error.code).toBe('VALIDATION_ERROR');
    expect(noConsent.body.error.details.map((detail: { path: string }) => detail.path)).toContain(
      'consent',
    );

    const missingName = await agent
      .post(`/api/campaigns/${campaign.id}/registrations`)
      .send({ ...payload, fullName: '' })
      .expect(422);
    expect(missingName.body.error.code).toBe('VALIDATION_ERROR');

    // Removing the form's email consent requirement also closes registration intake.
    const formAsset = campaign.assets.find((asset) => asset.type === 'REGISTRATION_FORM')!;
    const formContent = formAsset.content as RegistrationFormContent;
    await agent
      .put(`/api/assets/${formAsset.id}`)
      .send({ content: { ...formContent, emailConsent: null } })
      .expect(200);
    const closed = await agent
      .post(`/api/campaigns/${campaign.id}/registrations`)
      .send(payload)
      .expect(422);
    expect(closed.body.error.code).toBe('EMAIL_CONSENT_MISSING');

    const unknownCampaign = await agent
      .post('/api/campaigns/not-real/registrations')
      .send(payload)
      .expect(404);
    expect(unknownCampaign.body.error.code).toBe('CAMPAIGN_NOT_FOUND');
  });

  it('serves a filterable, paginated, append-only audit log with every required action label available', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 2000 });
    const approved = await approveAllAssets(agent, campaign);
    await agent.post(`/api/campaigns/${approved.id}/launch`).expect(200);

    const all = (await agent.get('/api/audit-logs?pageSize=100').expect(200)).body
      .data as Paginated<AuditLogDto>;
    const actions = new Set(all.items.map((item) => item.action));
    for (const expected of [
      'CAMPAIGN_CREATED',
      'RECOMMENDATIONS_GENERATED',
      'PLAN_APPROVED',
      'ASSET_GENERATED',
      'ASSET_APPROVED',
      'LAUNCH_INITIATED',
      'CAMPAIGN_LAUNCHED',
    ]) {
      expect(
        actions.has(expected as AuditLogDto['action']),
        `missing audit action ${expected}`,
      ).toBe(true);
    }
    expect(all.total).toBe(all.items.length);
    expect(all.hasMore).toBe(false);
    for (const item of all.items) {
      expect(item.user).not.toBeNull();
      expect(item.userRole).toBe('MARKETING');
      expect(item.details.length).toBeGreaterThan(10);
      expect(new Date(item.createdAt).toString()).not.toBe('Invalid Date');
    }
    // Newest first.
    const timestamps = all.items.map((item) => new Date(item.createdAt).getTime());
    expect([...timestamps].sort((a, b) => b - a)).toEqual(timestamps);

    const page1 = (await agent.get('/api/audit-logs?page=1&pageSize=3').expect(200)).body
      .data as Paginated<AuditLogDto>;
    const page2 = (await agent.get('/api/audit-logs?page=2&pageSize=3').expect(200)).body
      .data as Paginated<AuditLogDto>;
    expect(page1.items).toHaveLength(3);
    expect(page1.hasMore).toBe(true);
    expect(page2.items).toHaveLength(3);
    expect(page1.items.map((item) => item.id)).not.toEqual(page2.items.map((item) => item.id));

    const filtered = (
      await agent.get('/api/audit-logs?action=ASSET_GENERATED&pageSize=100').expect(200)
    ).body.data;
    expect(filtered.items.length).toBe(approved.assets.length);
    expect(filtered.items.every((item: AuditLogDto) => item.action === 'ASSET_GENERATED')).toBe(
      true,
    );

    const unknownAction = await agent.get('/api/audit-logs?action=DROP_TABLE').expect(400);
    expect(unknownAction.body.error.code).toBe('INVALID_ACTION');
    const badPage = await agent.get('/api/audit-logs?page=0').expect(400);
    expect(badPage.body.error.code).toBe('INVALID_QUERY');

    // Audit logs are immutable through the API: no update/delete endpoints exist.
    await agent.delete('/api/audit-logs').expect(404);
    await agent.delete('/api/audit-logs/some-id').expect(404);
    await agent.put('/api/audit-logs/some-id').send({ details: 'tampered' }).expect(404);
    await agent.patch('/api/audit-logs/some-id').send({ details: 'tampered' }).expect(404);
    expect(await prisma.auditLog.count()).toBe(all.total);
    expect(AUDIT_ACTIONS).toEqual(
      expect.arrayContaining([
        'CAMPAIGN_CREATED',
        'BRIEF_UPDATED',
        'RECOMMENDATIONS_GENERATED',
        'CAMPAIGN_SELECTED',
        'CAMPAIGN_DESELECTED',
        'BUDGET_UPDATED',
        'PLAN_APPROVED',
        'ASSET_GENERATED',
        'ASSET_EDITED',
        'ASSET_REGENERATED',
        'ASSET_APPROVED',
        'ASSET_APPROVAL_BLOCKED',
        'LAUNCH_INITIATED',
        'CAMPAIGN_LAUNCHED',
      ]),
    );
  });

  it('exposes planning assumptions and enabled generator configuration honestly', async () => {
    const { agent } = await loginMarketing(app);
    const response = await agent.get('/api/planning/assumptions').expect(200);
    expect(response.body.data.assumptions.currency).toBe('USD');
    expect(
      response.body.data.assumptions.paidChannels.GOOGLE_SEARCH_ADS.costPerRegistrationCents,
    ).toBeGreaterThan(0);
    expect(response.body.data.assumptions.organic.estimatedRegistrations).toBeGreaterThan(0);
    expect(response.body.data.assumptions.disclaimer).toMatch(/illustrative|estimate/i);
    expect(response.body.data.generation.configuredProvider).toBe('template');
    expect(response.body.data.generation.llmReady).toBe(false);
    expect(JSON.stringify(response.body)).not.toMatch(/apiKey|secret/i);
  });
});
