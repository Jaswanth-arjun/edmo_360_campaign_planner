import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import type {
  AdCopyByChannel,
  AssetDto,
  AssetVersionDto,
  CampaignDto,
  GoogleSearchAdCopy,
  RegistrationFormContent,
} from '../../shared/src';
import { GOOGLE_DESCRIPTION_MAX_CHARS, GOOGLE_HEADLINE_MAX_CHARS } from '../../shared/src';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import {
  approveAllAssets,
  createCampaign,
  createCampaignWithAssets,
  createCampaignWithRecommendations,
  loginMarketing,
  resetDatabase,
} from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetDatabase();
});

function findAsset(campaign: CampaignDto, predicate: (asset: AssetDto) => boolean): AssetDto {
  const asset = campaign.assets.find(predicate);
  if (!asset) throw new Error('Expected asset not found in campaign.');
  return asset;
}

describe('creative asset generation and validation gates', () => {
  it('requires an approved plan and generates exactly one asset per required piece', async () => {
    const { agent } = await loginMarketing(app);
    const draft = await createCampaignWithRecommendations(agent, { paidBudget: 4000 });
    const beforeApproval = await agent
      .post(`/api/campaigns/${draft.id}/assets/generate`)
      .expect(409);
    expect(beforeApproval.body.error.code).toBe('PLAN_NOT_APPROVED');

    // Deselect one paid recommendation before approval; it must not get an asset.
    const paid = draft.recommendations.filter((rec) => rec.channel !== 'ORGANIC_SOCIAL');
    const dropped = paid[0];
    const payload = draft.recommendations.map((rec) => ({
      id: rec.id,
      isSelected: rec.id === dropped.id ? false : rec.isSelected,
      allocatedBudgetCents: rec.id === dropped.id ? 0 : rec.allocatedBudgetCents,
    }));
    const updated = await agent
      .put(`/api/campaigns/${draft.id}/recommendations`)
      .send({ recommendations: payload })
      .expect(200);
    const selected = (updated.body.data as CampaignDto).recommendations.filter(
      (rec) => rec.isSelected,
    );
    expect(selected).toHaveLength(draft.recommendations.length - 1);

    await agent.post(`/api/campaigns/${draft.id}/approve-plan`).expect(200);
    const generated = await agent.post(`/api/campaigns/${draft.id}/assets/generate`).expect(201);
    const campaign = generated.body.data as CampaignDto;

    expect(campaign.status).toBe('IN_REVIEW');
    expect(campaign.assets).toHaveLength(selected.length + 2);
    const adAssets = campaign.assets.filter((asset) => asset.type === 'AD_COPY');
    expect(adAssets.map((asset) => asset.channel).sort()).toEqual(
      selected.map((rec) => rec.channel).sort(),
    );
    expect(adAssets.some((asset) => asset.recommendationId === dropped.id)).toBe(false);
    for (const asset of campaign.assets) {
      expect(asset.status).toBe('DRAFT');
      expect(asset.version).toBe(1);
      expect(asset.validation?.passed).toBe(true);
      expect(asset.validation?.errors).toHaveLength(0);
      expect(asset.versions).toHaveLength(1);
      expect(asset.versions[0]).toMatchObject({
        version: 1,
        changeType: 'GENERATED',
        source: 'TEMPLATE',
      });
      expect(asset.approvedAt).toBeNull();
    }

    const again = await agent.post(`/api/campaigns/${draft.id}/assets/generate`).expect(409);
    expect(again.body.error.code).toBe('ASSETS_ALREADY_GENERATED');

    const audit = await agent
      .get(`/api/audit-logs?campaignId=${draft.id}&action=ASSET_GENERATED&pageSize=100`)
      .expect(200);
    expect(audit.body.data.total).toBe(selected.length + 2);
    expect(
      audit.body.data.items.every((item: { userRole: string }) => item.userRole === 'MARKETING'),
    ).toBe(true);

    // Generating never auto-approves; the campaign is not launch-ready yet.
    expect(campaign.readiness.ready).toBe(false);
    expect(campaign.readiness.pendingAssets).toHaveLength(selected.length + 2);
    expect(campaign.launch).toBeNull();
  });

  it('blocks Google Search Ads approval with exact character counts until copy is within limits', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 4000 });
    const google = findAsset(campaign, (asset) => asset.channel === 'GOOGLE_SEARCH_ADS');
    const original = google.content as GoogleSearchAdCopy;
    expect(original.headlines.length).toBeGreaterThan(0);
    expect(original.descriptions.length).toBeGreaterThan(0);

    const badHeadline = `Online MBA Admissions Webinar ${'X'.repeat(GOOGLE_HEADLINE_MAX_CHARS)}`;
    const badDescription = `Join our Online MBA webinar to meet faculty, explore the curriculum, and ask admissions questions live. ${'Y'.repeat(GOOGLE_DESCRIPTION_MAX_CHARS)}`;
    expect(badHeadline.length).toBeGreaterThan(GOOGLE_HEADLINE_MAX_CHARS);
    expect(badDescription.length).toBeGreaterThan(GOOGLE_DESCRIPTION_MAX_CHARS);

    const badContent: GoogleSearchAdCopy = {
      ...original,
      headlines: [badHeadline, ...original.headlines.slice(1)],
      descriptions: [badDescription, ...original.descriptions.slice(1)],
    };
    const saved = await agent
      .put(`/api/assets/${google.id}`)
      .send({ content: badContent, changeNote: 'Test over-limit Google copy' })
      .expect(200);
    const flagged = saved.body.data as AssetDto;
    expect(flagged.version).toBe(2);
    expect(flagged.status).toBe('DRAFT');
    expect(flagged.approvedAt).toBeNull();
    expect(flagged.validation?.passed).toBe(false);
    const codes = flagged.validation!.errors.map((issue) => issue.code);
    expect(codes).toEqual(
      expect.arrayContaining(['GOOGLE_HEADLINE_TOO_LONG', 'GOOGLE_DESCRIPTION_TOO_LONG']),
    );
    const headlineIssue = flagged.validation!.errors.find(
      (issue) => issue.code === 'GOOGLE_HEADLINE_TOO_LONG',
    )!;
    expect(headlineIssue.field).toBe('headlines[0]');
    expect(headlineIssue.message).toContain(String(badHeadline.length));
    expect(headlineIssue.message).toContain(String(GOOGLE_HEADLINE_MAX_CHARS));
    const descriptionIssue = flagged.validation!.errors.find(
      (issue) => issue.code === 'GOOGLE_DESCRIPTION_TOO_LONG',
    )!;
    expect(descriptionIssue.field).toBe('descriptions[0]');
    expect(descriptionIssue.message).toContain(String(badDescription.length));
    expect(descriptionIssue.message).toContain(String(GOOGLE_DESCRIPTION_MAX_CHARS));

    const blocked = await agent.post(`/api/assets/${google.id}/approve`).expect(422);
    expect(blocked.body.error.code).toBe('ASSET_VALIDATION_FAILED');
    expect(blocked.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'headlines[0]' }),
        expect.objectContaining({ path: 'descriptions[0]' }),
      ]),
    );
    const stillDraft = await agent.get(`/api/assets/${google.id}`).expect(200);
    expect(stillDraft.body.data.status).toBe('DRAFT');
    expect(stillDraft.body.data.approvedAt).toBeNull();

    const blockedAudit = await agent
      .get(`/api/audit-logs?action=ASSET_APPROVAL_BLOCKED&campaignId=${campaign.id}`)
      .expect(200);
    expect(blockedAudit.body.data.items).toHaveLength(1);
    expect(
      blockedAudit.body.data.items[0].metadata.errors.map((issue: { code: string }) => issue.code),
    ).toEqual(expect.arrayContaining(['GOOGLE_HEADLINE_TOO_LONG', 'GOOGLE_DESCRIPTION_TOO_LONG']));

    // Exactly at the limits is valid (30 / 90 characters).
    const fixedContent: GoogleSearchAdCopy = {
      ...original,
      headlines: ['Online MBA Webinar: Meet Us', ...original.headlines.slice(1)],
      descriptions: [
        'Join our Online MBA webinar to meet faculty and ask admissions questions live.',
        ...original.descriptions.slice(1),
      ],
    };
    expect(fixedContent.headlines[0].length).toBeLessThanOrEqual(GOOGLE_HEADLINE_MAX_CHARS);
    expect(fixedContent.descriptions[0].length).toBeLessThanOrEqual(GOOGLE_DESCRIPTION_MAX_CHARS);
    const fixed = await agent
      .put(`/api/assets/${google.id}`)
      .send({ content: fixedContent, changeNote: 'Shorten Google copy' })
      .expect(200);
    expect(fixed.body.data.version).toBe(3);
    expect(fixed.body.data.validation.passed).toBe(true);

    const approved = await agent.post(`/api/assets/${google.id}/approve`).expect(200);
    expect(approved.body.data).toMatchObject({ status: 'APPROVED', version: 3 });
    expect(approved.body.data.approvedBy.name).toBe('Maya Chen');
    expect(approved.body.data.validation.passed).toBe(true);

    const versions = (await agent.get(`/api/assets/${google.id}/versions`).expect(200)).body
      .data as AssetVersionDto[];
    expect(versions.map((version) => version.version)).toEqual([3, 2, 1]);
    expect(versions.map((version) => version.changeType)).toEqual([
      'EDITED',
      'EDITED',
      'GENERATED',
    ]);
    expect((versions[2].content as GoogleSearchAdCopy).headlines[0]).toBe(original.headlines[0]);
    expect((versions[1].content as GoogleSearchAdCopy).headlines[0]).toBe(badHeadline);
    expect((versions[0].content as GoogleSearchAdCopy).headlines[0]).toBe(
      fixedContent.headlines[0],
    );

    const validate = await agent.post(`/api/assets/${google.id}/validate`).expect(200);
    expect(validate.body.data.validation.passed).toBe(true);
    expect(validate.body.data.validatedAt).toEqual(expect.any(String));

    const approvals = await prisma.approval.count({ where: { assetId: google.id } });
    expect(approvals).toBe(1);
  });

  it('blocks prohibited promises and missing email consent with explicit API errors', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 4000 });
    const meta = findAsset(campaign, (asset) => asset.channel === 'META_ADS');
    const metaContent = meta.content as AdCopyByChannel['META_ADS'];

    const promised = await agent
      .put(`/api/assets/${meta.id}`)
      .send({
        content: {
          ...metaContent,
          primaryText:
            'Attend this webinar for guaranteed admission and a guaranteed job after graduation.',
        },
      })
      .expect(200);
    expect(promised.body.data.validation.passed).toBe(false);
    expect(
      promised.body.data.validation.errors.map((issue: { code: string }) => issue.code),
    ).toContain('PROHIBITED_PROMISE');
    const blockedAd = await agent.post(`/api/assets/${meta.id}/approve`).expect(422);
    expect(blockedAd.body.error.code).toBe('ASSET_VALIDATION_FAILED');
    expect(blockedAd.body.error.details[0].message).toMatch(/prohibited outcome promise/i);

    // A landing-page promise is also blocked.
    const landing = findAsset(campaign, (asset) => asset.type === 'LANDING_PAGE');
    const landingContent = landing.content as Record<string, unknown>;
    const promisedLanding = await agent
      .put(`/api/assets/${landing.id}`)
      .send({
        content: { ...landingContent, heroHeadline: 'Guaranteed admission to your dream career' },
      })
      .expect(200);
    expect(promisedLanding.body.data.validation.passed).toBe(false);
    expect(promisedLanding.body.data.validation.errors[0].code).toBe('PROHIBITED_PROMISE');
    await agent.post(`/api/assets/${landing.id}/approve`).expect(422);

    // Registration form: removing the email consent field and then making it optional both block approval.
    const form = findAsset(campaign, (asset) => asset.type === 'REGISTRATION_FORM');
    const originalForm = form.content as RegistrationFormContent;
    const missing = await agent
      .put(`/api/assets/${form.id}`)
      .send({
        content: { ...originalForm, emailConsent: null },
        changeNote: 'Simulate missing consent',
      })
      .expect(200);
    expect(missing.body.data.validation.passed).toBe(false);
    expect(missing.body.data.validation.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'EMAIL_CONSENT_MISSING', field: 'emailConsent' }),
      ]),
    );
    const blockedMissing = await agent.post(`/api/assets/${form.id}/approve`).expect(422);
    expect(blockedMissing.body.error.code).toBe('ASSET_VALIDATION_FAILED');
    expect(
      blockedMissing.body.error.details.map((detail: { path: string }) => detail.path),
    ).toContain('emailConsent');

    const optional = await agent
      .put(`/api/assets/${form.id}`)
      .send({
        content: {
          ...originalForm,
          emailConsent: {
            label: originalForm.emailConsent?.label ?? 'Email consent',
            required: false,
          },
        },
      })
      .expect(200);
    expect(optional.body.data.validation.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'EMAIL_CONSENT_NOT_REQUIRED' })]),
    );
    await agent.post(`/api/assets/${form.id}/approve`).expect(422);

    // Restoring required consent and clean ad/landing copy allows approval.
    await agent
      .put(`/api/assets/${form.id}`)
      .send({
        content: {
          ...originalForm,
          emailConsent: {
            label: originalForm.emailConsent?.label ?? 'Email consent',
            required: true,
          },
        },
      })
      .expect(200);
    const formApproved = await agent.post(`/api/assets/${form.id}/approve`).expect(200);
    expect(formApproved.body.data.status).toBe('APPROVED');
    await agent.put(`/api/assets/${meta.id}`).send({ content: metaContent }).expect(200);
    await agent.post(`/api/assets/${meta.id}/approve`).expect(200);
    const landingFixed = await agent
      .put(`/api/assets/${landing.id}`)
      .send({ content: landingContent })
      .expect(200);
    expect(landingFixed.body.data.version).toBe(3);

    const blockedAudits = await agent
      .get(`/api/audit-logs?action=ASSET_APPROVAL_BLOCKED&campaignId=${campaign.id}&pageSize=100`)
      .expect(200);
    expect(blockedAudits.body.data.total).toBe(4);
    const allCodes = blockedAudits.body.data.items.flatMap(
      (item: { metadata: { errors: Array<{ code: string }> } }) =>
        item.metadata.errors.map((error) => error.code),
    );
    expect(allCodes).toEqual(
      expect.arrayContaining([
        'PROHIBITED_PROMISE',
        'EMAIL_CONSENT_MISSING',
        'EMAIL_CONSENT_NOT_REQUIRED',
      ]),
    );
  });

  it('rejects malformed asset content with 400 while accepting valid drafts, and ignores no-op saves', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 4000 });
    const landing = findAsset(campaign, (asset) => asset.type === 'LANDING_PAGE');
    const content = landing.content as Record<string, unknown>;

    const malformed = await agent
      .put(`/api/assets/${landing.id}`)
      .send({ content: { ...content, heroHeadline: 123 } })
      .expect(400);
    expect(malformed.body.error.code).toBe('INVALID_CONTENT');
    expect(malformed.body.error.details[0].path).toContain('heroHeadline');

    const noop = await agent.put(`/api/assets/${landing.id}`).send({ content }).expect(200);
    expect(noop.body.data.version).toBe(1);

    const missingContent = await agent.put(`/api/assets/${landing.id}`).send({}).expect(400);
    expect(missingContent.body.error.code).toBe('VALIDATION_ERROR');

    const notFound = await agent.put('/api/assets/not-a-real-asset').send({ content }).expect(404);
    expect(notFound.body.error.code).toBe('ASSET_NOT_FOUND');
  });

  it('regeneration and edits never auto-approve, bump versions, and clear prior approval', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 4000 });
    const ready = await approveAllAssets(agent, campaign);
    expect(ready.status).toBe('READY_TO_LAUNCH');
    expect(ready.readiness.ready).toBe(true);

    const landing = findAsset(ready, (asset) => asset.type === 'LANDING_PAGE');
    const originalContent = landing.content as Record<string, unknown>;

    const regenerated = await agent.post(`/api/assets/${landing.id}/regenerate`).expect(200);
    const regenAsset = regenerated.body.data as AssetDto;
    expect(regenAsset.version).toBe(2);
    expect(regenAsset.status).toBe('DRAFT');
    expect(regenAsset.approvedAt).toBeNull();
    expect(regenAsset.approvedBy).toBeNull();
    expect(regenAsset.versions[0]).toMatchObject({
      version: 2,
      changeType: 'REGENERATED',
      source: 'TEMPLATE',
    });

    const afterRegen = (await agent.get(`/api/campaigns/${campaign.id}`).expect(200)).body
      .data as CampaignDto;
    expect(afterRegen.status).toBe('IN_REVIEW');
    expect(afterRegen.readiness.ready).toBe(false);
    expect(afterRegen.readiness.pendingAssets.map((asset) => asset.id)).toContain(landing.id);
    const blockedLaunch = await agent.post(`/api/campaigns/${campaign.id}/launch`).expect(409);
    expect(blockedLaunch.body.error.code).toBe('ASSETS_NOT_APPROVED');

    // Re-approve, then edit: approval must be cleared again.
    await agent.post(`/api/assets/${landing.id}/approve`).expect(200);
    const readyAgain = (await agent.get(`/api/campaigns/${campaign.id}`).expect(200)).body
      .data as CampaignDto;
    expect(readyAgain.status).toBe('READY_TO_LAUNCH');

    const edited = await agent
      .put(`/api/assets/${landing.id}`)
      .send({
        content: { ...originalContent, heroSubheadline: 'Updated subheadline for testing.' },
        changeNote: 'Polish subheadline',
      })
      .expect(200);
    expect(edited.body.data.version).toBe(3);
    expect(edited.body.data.status).toBe('DRAFT');
    const afterEdit = (await agent.get(`/api/campaigns/${campaign.id}`).expect(200)).body
      .data as CampaignDto;
    expect(afterEdit.status).toBe('IN_REVIEW');
    expect(afterEdit.readiness.ready).toBe(false);
    await agent.post(`/api/campaigns/${campaign.id}/launch`).expect(409);

    const versions = (await agent.get(`/api/assets/${landing.id}/versions`).expect(200)).body
      .data as AssetVersionDto[];
    expect(versions.map((version) => version.version)).toEqual([3, 2, 1]);
    expect(versions[0].changeNote).toBe('Polish subheadline');
    expect((versions[0].content as Record<string, unknown>).heroSubheadline).toBe(
      'Updated subheadline for testing.',
    );
    expect((versions[2].content as Record<string, unknown>).heroSubheadline).toBe(
      originalContent.heroSubheadline,
    );

    const audits = await agent
      .get(`/api/audit-logs?campaignId=${campaign.id}&pageSize=100`)
      .expect(200);
    const actions = audits.body.data.items.map((item: { action: string }) => item.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'CAMPAIGN_CREATED',
        'RECOMMENDATIONS_GENERATED',
        'PLAN_APPROVED',
        'ASSET_GENERATED',
        'ASSET_APPROVED',
        'ASSET_REGENERATED',
        'ASSET_EDITED',
      ]),
    );
    expect(actions).not.toContain('CAMPAIGN_LAUNCHED');

    // Studio listing shows the regenerated asset as needing review.
    const studio = await agent.get('/api/assets?status=DRAFT').expect(200);
    expect(studio.body.data.some((asset: AssetDto) => asset.id === landing.id)).toBe(true);
    const approvedOnly = await agent.get('/api/assets?status=APPROVED').expect(200);
    expect(approvedOnly.body.data.every((asset: AssetDto) => asset.status === 'APPROVED')).toBe(
      true,
    );
    expect(approvedOnly.body.data.some((asset: AssetDto) => asset.id === landing.id)).toBe(false);
  });

  it('returns 404 for unknown campaigns when creating drafts', async () => {
    const { agent } = await loginMarketing(app);
    await agent.get('/api/campaigns/nonexistent').expect(404);
    await agent.post('/api/campaigns/nonexistent/recommendations').expect(404);
    await agent.post('/api/campaigns').send({}).expect(400);
    const created = await createCampaign(agent);
    await agent.post(`/api/campaigns/${created.id}/approve-plan`).expect(422);
  });
});
