import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import type { CampaignDto, RecommendationDto, UpdateRecommendationsInput } from '../../shared/src';
import { CHANNELS } from '../../shared/src';
import { createApp } from '../src/app';
import {
  approveAllAssets,
  createCampaign,
  createCampaignWithAssets,
  createCampaignWithRecommendations,
  loginMarketing,
  makeBrief,
  recommendationsPayload,
  resetDatabase,
} from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

beforeEach(async () => {
  await resetDatabase();
});

function isPaid(rec: RecommendationDto): boolean {
  return rec.channel !== 'ORGANIC_SOCIAL';
}

function selectionPayload(
  campaign: CampaignDto,
  overrides: Record<string, { isSelected?: boolean; allocatedBudgetCents?: number }> = {},
): UpdateRecommendationsInput {
  return {
    recommendations: campaign.recommendations.map((rec) => ({
      id: rec.id,
      isSelected: overrides[rec.id]?.isSelected ?? rec.isSelected,
      allocatedBudgetCents: overrides[rec.id]?.allocatedBudgetCents ?? rec.allocatedBudgetCents,
    })),
  };
}

describe('campaign brief, recommendations and plan approval', () => {
  it('validates the event brief at the API edge and returns field-level details', async () => {
    const { agent } = await loginMarketing(app);
    const invalid = await agent
      .post('/api/campaigns')
      .send(
        makeBrief({
          eventTitle: 'Hi',
          paidBudget: 50,
          registrationGoal: 0,
          eventDate: '2020-01-01',
        }),
      )
      .expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
    const paths = invalid.body.error.details.map((detail: { path: string }) => detail.path);
    expect(paths).toEqual(
      expect.arrayContaining(['eventTitle', 'paidBudget', 'registrationGoal', 'eventDate']),
    );

    const badDate = await agent
      .post('/api/campaigns')
      .send(makeBrief({ eventDate: '2027-02-31' }))
      .expect(400);
    expect(badDate.body.error.code).toBe('VALIDATION_ERROR');

    const tooRich = await agent
      .post('/api/campaigns')
      .send(makeBrief({ paidBudget: 1_500_000 }))
      .expect(400);
    expect(tooRich.body.error.code).toBe('VALIDATION_ERROR');

    const list = await agent.get('/api/campaigns').expect(200);
    expect(list.body.data).toHaveLength(0);
  });

  it('creates a draft, generates 4–6 persisted recommendations within budget, and audits each step', async () => {
    const { agent, user } = await loginMarketing(app);
    const campaign = await createCampaign(agent, { paidBudget: 4000, registrationGoal: 150 });
    expect(campaign.status).toBe('DRAFT');
    expect(campaign.plan).toBeNull();
    expect(campaign.recommendations).toHaveLength(0);
    expect(campaign.createdBy).toMatchObject({ id: user.id, name: user.name });

    const generated = await agent.post(`/api/campaigns/${campaign.id}/recommendations`).expect(201);
    const data = generated.body.data as CampaignDto;
    expect(data.recommendations.length).toBeGreaterThanOrEqual(4);
    expect(data.recommendations.length).toBeLessThanOrEqual(6);
    expect(data.recommendations.every((rec) => rec.isSelected)).toBe(true);
    const allocated = data.recommendations.reduce((sum, rec) => sum + rec.allocatedBudgetCents, 0);
    expect(allocated).toBeLessThanOrEqual(400000);
    expect(allocated).toBe(400000); // The allocator distributes the full paid budget.
    for (const rec of data.recommendations) {
      expect(CHANNELS).toContain(rec.channel);
      expect(rec.rationale.length).toBeGreaterThan(20);
      expect(rec.targetAudience.length).toBeGreaterThan(5);
      expect(Number.isInteger(rec.estimatedRegistrations)).toBe(true);
      if (rec.channel === 'ORGANIC_SOCIAL') expect(rec.allocatedBudgetCents).toBe(0);
      else expect(rec.allocatedBudgetCents).toBeGreaterThanOrEqual(100);
    }
    expect(data.planningSummary.totalBudgetCents).toBe(400000);
    expect(data.planningSummary.selectedBudgetCents).toBe(allocated);
    expect(data.planningSummary.selectedCount).toBe(data.recommendations.length);
    expect(new Set(data.recommendations.map((rec) => rec.channel)).size).toBe(
      data.recommendations.length,
    );

    const duplicate = await agent.post(`/api/campaigns/${campaign.id}/recommendations`).expect(409);
    expect(duplicate.body.error.code).toBe('RECOMMENDATIONS_EXIST');

    // Persisted across a fresh HTTP read.
    const reloaded = await agent.get(`/api/campaigns/${campaign.id}`).expect(200);
    expect(reloaded.body.data.recommendations.map((rec: RecommendationDto) => rec.id)).toEqual(
      data.recommendations.map((rec) => rec.id),
    );

    const audit = await agent
      .get(`/api/audit-logs?campaignId=${campaign.id}&pageSize=100`)
      .expect(200);
    const actions = audit.body.data.items.map((item: { action: string }) => item.action);
    expect(actions).toEqual(
      expect.arrayContaining(['CAMPAIGN_CREATED', 'RECOMMENDATIONS_GENERATED']),
    );
    const createdLog = audit.body.data.items.find(
      (item: { action: string }) => item.action === 'CAMPAIGN_CREATED',
    );
    expect(createdLog.user).toMatchObject({ id: user.id, role: 'MARKETING' });
    expect(createdLog.userRole).toBe('MARKETING');
    expect(createdLog.campaign).toMatchObject({ id: campaign.id });
  });

  it('persists selections and budgets, recalculates estimates live, and blocks budget overruns', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithRecommendations(agent, { paidBudget: 4000 });
    const paid = campaign.recommendations.filter(isPaid);
    const organic = campaign.recommendations.find((rec) => !isPaid(rec));
    expect(paid.length).toBeGreaterThanOrEqual(3);
    expect(organic).toBeDefined();

    const [removed, boosted] = paid;
    const released = removed.allocatedBudgetCents;
    const valid = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(
        selectionPayload(campaign, {
          [removed.id]: { isSelected: false, allocatedBudgetCents: 0 },
          [boosted.id]: { allocatedBudgetCents: boosted.allocatedBudgetCents + released },
        }),
      )
      .expect(200);
    const updated = valid.body.data as CampaignDto;
    const updatedRemoved = updated.recommendations.find((rec) => rec.id === removed.id)!;
    const updatedBoosted = updated.recommendations.find((rec) => rec.id === boosted.id)!;
    expect(updatedRemoved).toMatchObject({
      isSelected: false,
      allocatedBudgetCents: 0,
      estimatedRegistrations: 0,
    });
    expect(updatedBoosted.allocatedBudgetCents).toBe(boosted.allocatedBudgetCents + released);
    expect(updatedBoosted.estimatedRegistrations).toBeGreaterThan(boosted.estimatedRegistrations);
    expect(updated.planningSummary.selectedBudgetCents).toBe(400000);
    expect(updated.planningSummary.remainingBudgetCents).toBe(0);
    expect(updated.planningSummary.selectedCount).toBe(campaign.recommendations.length - 1);
    expect(updated.status).toBe('DRAFT');

    // Overrun: all currently selected budgets plus an extra $10 on the boosted channel.
    const overrun = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(
        selectionPayload(updated, {
          [boosted.id]: { allocatedBudgetCents: updatedBoosted.allocatedBudgetCents + 1000 },
        }),
      )
      .expect(400);
    expect(overrun.body.error.code).toBe('BUDGET_EXCEEDED');
    expect(overrun.body.error.message).toMatch(/over the available/i);

    // Unselected campaign carrying a budget is rejected.
    const strayAllocation = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(selectionPayload(updated, { [removed.id]: { allocatedBudgetCents: 5000 } }))
      .expect(400);
    expect(strayAllocation.body.error.code).toBe('INVALID_ALLOCATION');

    // Selected paid campaign under $1 is rejected.
    const tooSmall = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(selectionPayload(updated, { [boosted.id]: { allocatedBudgetCents: 50 } }))
      .expect(400);
    expect(tooSmall.body.error.code).toBe('INVALID_ALLOCATION');

    // Organic social cannot be given paid budget.
    const organicWithBudget = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(selectionPayload(updated, { [organic!.id]: { allocatedBudgetCents: 5000 } }))
      .expect(400);
    expect(organicWithBudget.body.error.code).toBe('INVALID_ALLOCATION');

    // Missing recommendation rows are rejected as stale.
    const stale = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send({ recommendations: selectionPayload(updated).recommendations.slice(1) })
      .expect(400);
    expect(stale.body.error.code).toBe('INVALID_RECOMMENDATIONS');

    // None of the rejected updates changed the persisted state.
    const persisted = await agent.get(`/api/campaigns/${campaign.id}`).expect(200);
    expect(persisted.body.data.planningSummary.selectedBudgetCents).toBe(400000);
    expect(
      persisted.body.data.recommendations.find((rec: RecommendationDto) => rec.id === removed.id)
        .isSelected,
    ).toBe(false);

    // Reselect the campaign, then deselect everything — approval must be blocked.
    const reselected = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(
        selectionPayload(updated, { [removed.id]: { isSelected: true, allocatedBudgetCents: 0 } }),
      )
      .expect(400);
    expect(reselected.body.error.code).toBe('INVALID_ALLOCATION');

    const audit = await agent
      .get(`/api/audit-logs?campaignId=${campaign.id}&pageSize=100`)
      .expect(200);
    const actions = audit.body.data.items.map((item: { action: string }) => item.action);
    expect(actions).toEqual(expect.arrayContaining(['CAMPAIGN_DESELECTED', 'BUDGET_UPDATED']));

    // Deselect every remaining selected channel -> plan approval blocked.
    const deselectAll: Record<string, { isSelected: boolean; allocatedBudgetCents: number }> = {};
    for (const rec of paid) {
      deselectAll[rec.id] = { isSelected: false, allocatedBudgetCents: 0 };
    }
    deselectAll[organic!.id] = { isSelected: false, allocatedBudgetCents: 0 };
    const noneSelected = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(selectionPayload(updated, deselectAll))
      .expect(200);
    expect(noneSelected.body.data.planningSummary.selectedCount).toBe(0);
    expect(noneSelected.body.data.planningSummary.estimatedRegistrations).toBe(0);
    const blocked = await agent.post(`/api/campaigns/${campaign.id}/approve-plan`).expect(422);
    expect(blocked.body.error.code).toBe('NO_CAMPAIGNS_SELECTED');
    expect(
      (await agent.get(`/api/campaigns/${campaign.id}`).expect(200)).body.data.plan,
    ).toBeNull();
  });

  it('clears recommendations when the draft brief changes, and locks the plan once approved', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithRecommendations(agent);
    expect(campaign.recommendations.length).toBeGreaterThanOrEqual(4);

    const edited = await agent
      .put(`/api/campaigns/${campaign.id}`)
      .send(
        makeBrief({
          eventTitle: 'Online MBA February Webinar',
          paidBudget: 5000,
          registrationGoal: 200,
        }),
      )
      .expect(200);
    expect(edited.body.data.title).toBe('Online MBA February Webinar');
    expect(edited.body.data.recommendations).toHaveLength(0);
    expect(edited.body.data.brief.paidBudgetCents).toBe(500000);
    expect(edited.body.data.status).toBe('DRAFT');

    const audit = await agent
      .get(`/api/audit-logs?campaignId=${campaign.id}&action=BRIEF_UPDATED`)
      .expect(200);
    expect(audit.body.data.items).toHaveLength(1);
    expect(audit.body.data.items[0].metadata.clearedRecommendations).toBe(true);
    expect(audit.body.data.items[0].metadata.changedFields).toEqual(
      expect.arrayContaining(['event title', 'paid budget', 'registration goal']),
    );

    const regenerated = await agent
      .post(`/api/campaigns/${campaign.id}/recommendations`)
      .expect(201);
    expect(regenerated.body.data.planningSummary.totalBudgetCents).toBe(500000);

    const approved = await agent.post(`/api/campaigns/${campaign.id}/approve-plan`).expect(200);
    const planned = approved.body.data as CampaignDto;
    expect(planned.status).toBe('PLAN_APPROVED');
    expect(planned.plan).not.toBeNull();
    expect(planned.plan!.approvedBy?.name).toBe('Maya Chen');
    expect(planned.plan!.totalAllocatedCents).toBe(
      planned.recommendations
        .filter((rec) => rec.isSelected)
        .reduce((sum, rec) => sum + rec.allocatedBudgetCents, 0),
    );
    expect(planned.readiness.planApproved).toBe(true);
    expect(planned.readiness.ready).toBe(false);

    const approveAgain = await agent.post(`/api/campaigns/${campaign.id}/approve-plan`).expect(409);
    expect(approveAgain.body.error.code).toBe('PLAN_ALREADY_APPROVED');
    // Recommendations and selections are locked after approval.
    const editSelections = await agent
      .put(`/api/campaigns/${campaign.id}/recommendations`)
      .send(recommendationsPayload(planned))
      .expect(409);
    expect(editSelections.body.error.code).toBe('PLAN_LOCKED');
    const regenerate = await agent
      .post(`/api/campaigns/${campaign.id}/recommendations`)
      .expect(409);
    expect(regenerate.body.error.code).toBe('PLAN_LOCKED');
    const editBrief = await agent
      .put(`/api/campaigns/${campaign.id}`)
      .send(makeBrief())
      .expect(409);
    expect(editBrief.body.error.code).toBe('CAMPAIGN_LOCKED');

    const audits = await agent
      .get(`/api/audit-logs?campaignId=${campaign.id}&action=PLAN_APPROVED`)
      .expect(200);
    expect(audits.body.data.items).toHaveLength(1);
    expect(audits.body.data.items[0].user.role).toBe('MARKETING');
  });
});

/**
 * Sanity check tying this file to the asset suite: selecting a subset of
 * channels produces exactly one ad-copy asset per selected channel.
 */
describe('selected campaigns drive downstream generation', () => {
  it('creates one ad copy asset per selected channel plus one landing page and one form', async () => {
    const { agent } = await loginMarketing(app);
    const campaign = await createCampaignWithAssets(agent, { paidBudget: 2500 });
    const selectedIds = campaign.recommendations
      .filter((rec) => rec.isSelected)
      .map((rec) => rec.id);
    const adAssets = campaign.assets.filter((asset) => asset.type === 'AD_COPY');
    expect(adAssets).toHaveLength(selectedIds.length);
    expect(adAssets.every((asset) => selectedIds.includes(asset.recommendationId!))).toBe(true);
    expect(campaign.assets.filter((asset) => asset.type === 'LANDING_PAGE')).toHaveLength(1);
    expect(campaign.assets.filter((asset) => asset.type === 'REGISTRATION_FORM')).toHaveLength(1);
    expect(campaign.assets.every((asset) => asset.validation?.passed)).toBe(true);
    expect(campaign.assets.every((asset) => asset.status === 'DRAFT')).toBe(true);
    expect(campaign.status).toBe('IN_REVIEW');

    const ready = await approveAllAssets(agent, campaign);
    expect(ready.status).toBe('READY_TO_LAUNCH');
    expect(ready.readiness.ready).toBe(true);
    expect(new Set(ready.assets.map((asset) => asset.channel)).size).toBeGreaterThanOrEqual(4);
  });
});
