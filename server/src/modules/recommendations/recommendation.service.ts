import type {
  CampaignDto,
  Channel,
  PlanningAssumptions,
  UpdateRecommendationsInput,
} from '../../../../shared/src';
import {
  CHANNEL_LABELS,
  computePlanningSummary,
  estimateRegistrations,
  formatCentsAsUsd,
  isPaidChannel,
  updateRecommendationsSchema,
} from '../../../../shared/src';
import { planningAssumptions } from '../../config/planning';
import { badRequest, conflict, unprocessable } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { logAudit } from '../audit/audit.service';
import { getCampaign } from '../campaigns/campaign.service';
import { requireCampaignDetail } from '../campaigns/campaign.repository';
import type { ActingUser } from '../campaigns/campaign.service';
import { buildRecommendations } from './recommendation.engine';

const MIN_PAID_ALLOCATION_CENTS = 100;

function asChannel(value: string): Channel {
  return value as Channel;
}

export async function generateRecommendations(
  user: ActingUser,
  campaignId: string,
): Promise<CampaignDto> {
  const existing = await requireCampaignDetail(prisma, campaignId);
  if (!existing.brief) {
    throw unprocessable('BRIEF_REQUIRED', 'Add an event brief before generating recommendations.');
  }
  if (existing.status !== 'DRAFT') {
    throw conflict(
      'PLAN_LOCKED',
      'Recommendations can only be generated while the campaign is in draft. This plan has already been approved.',
    );
  }
  if (existing.recommendations.length > 0) {
    throw conflict(
      'RECOMMENDATIONS_EXIST',
      'Recommendations have already been generated for this brief. Edit the brief to refresh them.',
    );
  }

  const brief = existing.brief;
  const drafts = buildRecommendations(
    {
      eventType: brief.eventType as Parameters<typeof buildRecommendations>[0]['eventType'],
      program: brief.program as Parameters<typeof buildRecommendations>[0]['program'],
      eventTitle: brief.eventTitle,
      eventDate: brief.eventDate,
      eventTime: brief.eventTime,
      targetAudience: brief.targetAudience,
      registrationGoal: brief.registrationGoal,
      paidBudgetCents: brief.paidBudgetCents,
    },
    planningAssumptions,
  );
  const totalEstimated = drafts.reduce((sum, draft) => sum + draft.estimatedRegistrations, 0);

  await prisma.$transaction(async (tx) => {
    await tx.recommendation.createMany({
      data: drafts.map((draft) => ({ campaignId, ...draft })),
    });
    await tx.campaign.update({ where: { id: campaignId }, data: { updatedAt: new Date() } });
    await logAudit(tx, {
      userId: user.id,
      userRole: user.role,
      action: 'RECOMMENDATIONS_GENERATED',
      campaignId,
      entityType: 'Campaign',
      entityId: campaignId,
      details: `Generated ${drafts.length} campaign recommendations for "${brief.eventTitle}" — about ${totalEstimated} estimated registrations against a ${brief.registrationGoal}-registration goal and a ${formatCentsAsUsd(brief.paidBudgetCents)} paid budget.`,
      metadata: {
        count: drafts.length,
        channels: drafts.map((draft) => draft.channel),
        estimatedRegistrations: totalEstimated,
        registrationGoal: brief.registrationGoal,
        paidBudgetCents: brief.paidBudgetCents,
      },
    });
  });

  return getCampaign(campaignId);
}

function validateUpdatePayload(
  existing: Array<{
    id: string;
    channel: string;
    name: string;
    isSelected: boolean;
    allocatedBudgetCents: number;
  }>,
  payload: UpdateRecommendationsInput,
  totalBudgetCents: number,
) {
  const errors: Array<{ path: string; message: string }> = [];
  const existingById = new Map(existing.map((rec) => [rec.id, rec]));
  const seen = new Set<string>();

  payload.recommendations.forEach((entry, index) => {
    if (seen.has(entry.id)) {
      errors.push({
        path: `recommendations[${index}].id`,
        message: 'Each recommendation may only appear once.',
      });
      return;
    }
    seen.add(entry.id);
    if (!existingById.has(entry.id)) {
      errors.push({
        path: `recommendations[${index}].id`,
        message: 'This recommendation does not belong to the campaign.',
      });
    }
  });
  for (const rec of existing) {
    if (!seen.has(rec.id)) {
      errors.push({
        path: 'recommendations',
        message: `Every recommendation must be included. Missing "${rec.name}".`,
      });
    }
  }
  if (errors.length > 0) {
    throw badRequest(
      'INVALID_RECOMMENDATIONS',
      'The recommendations in the request are out of date.',
      errors,
    );
  }

  let selectedTotalCents = 0;
  const normalized: Array<{
    id: string;
    isSelected: boolean;
    allocatedBudgetCents: number;
  }> = [];

  payload.recommendations.forEach((entry, index) => {
    const rec = existingById.get(entry.id)!;
    const channel = asChannel(rec.channel);
    const label = CHANNEL_LABELS[channel];
    const path = `recommendations[${index}].allocatedBudgetCents`;

    if (!isPaidChannel(channel)) {
      if (entry.allocatedBudgetCents !== 0) {
        errors.push({
          path,
          message: 'Organic Social uses no paid budget. Set its allocation to $0.00.',
        });
      }
      normalized.push({ id: rec.id, isSelected: entry.isSelected, allocatedBudgetCents: 0 });
      return;
    }

    if (entry.isSelected) {
      if (entry.allocatedBudgetCents < MIN_PAID_ALLOCATION_CENTS) {
        errors.push({
          path,
          message: `Selected paid campaigns need at least $1.00 of budget. Increase the ${label} budget or deselect it.`,
        });
      }
      selectedTotalCents += entry.allocatedBudgetCents;
    } else if (entry.allocatedBudgetCents !== 0) {
      errors.push({
        path,
        message: `Unselected campaigns cannot carry an allocation. Set the ${label} budget to $0.00 or select it.`,
      });
    }
    normalized.push({
      id: rec.id,
      isSelected: entry.isSelected,
      allocatedBudgetCents: entry.allocatedBudgetCents,
    });
  });

  if (errors.length > 0) {
    throw badRequest('INVALID_ALLOCATION', 'Some budget allocations are not valid.', errors);
  }

  if (selectedTotalCents > totalBudgetCents) {
    const over = selectedTotalCents - totalBudgetCents;
    throw badRequest(
      'BUDGET_EXCEEDED',
      `Selected budgets total ${formatCentsAsUsd(selectedTotalCents)}, which is ${formatCentsAsUsd(over)} over the available ${formatCentsAsUsd(totalBudgetCents)} paid budget. Reduce an allocation or deselect a channel.`,
      [
        {
          path: 'allocatedBudgetCents',
          message: `Reduce selected allocations by at least ${formatCentsAsUsd(over)}.`,
        },
      ],
    );
  }

  return normalized;
}

export async function updateRecommendations(
  user: ActingUser,
  campaignId: string,
  payload: UpdateRecommendationsInput,
  assumptions: PlanningAssumptions = planningAssumptions,
): Promise<CampaignDto> {
  const parsed = updateRecommendationsSchema.safeParse(payload);
  if (!parsed.success) {
    throw badRequest(
      'VALIDATION_ERROR',
      'The recommendations update is not valid.',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'recommendations',
        message: issue.message,
      })),
    );
  }

  const existing = await requireCampaignDetail(prisma, campaignId);
  if (!existing.brief) {
    throw unprocessable('BRIEF_REQUIRED', 'This campaign is missing its event brief.');
  }
  if (existing.status !== 'DRAFT') {
    throw conflict(
      'PLAN_LOCKED',
      'The plan has already been approved, so campaign selections and budgets are locked.',
    );
  }
  if (existing.recommendations.length === 0) {
    throw conflict(
      'RECOMMENDATIONS_NOT_GENERATED',
      'Generate campaign recommendations before editing selections and budgets.',
    );
  }

  const totalBudgetCents = existing.brief.paidBudgetCents;
  const normalized = validateUpdatePayload(existing.recommendations, parsed.data, totalBudgetCents);
  const organicRegistrations = assumptions.organic.estimatedRegistrations;

  await prisma.$transaction(async (tx) => {
    for (const next of normalized) {
      const prev = existing.recommendations.find((rec) => rec.id === next.id)!;
      const channel = asChannel(prev.channel);
      const label = CHANNEL_LABELS[channel];
      const estimate = estimateRegistrations(
        channel,
        next.allocatedBudgetCents,
        prev.costPerRegistrationCents,
        organicRegistrations,
      );

      await tx.recommendation.update({
        where: { id: prev.id },
        data: {
          isSelected: next.isSelected,
          allocatedBudgetCents: next.allocatedBudgetCents,
          estimatedRegistrations: estimate,
        },
      });

      if (prev.isSelected !== next.isSelected) {
        await logAudit(tx, {
          userId: user.id,
          userRole: user.role,
          action: next.isSelected ? 'CAMPAIGN_SELECTED' : 'CAMPAIGN_DESELECTED',
          campaignId,
          entityType: 'Recommendation',
          entityId: prev.id,
          details: next.isSelected
            ? `Selected "${prev.name}" (${label})${isPaidChannel(channel) ? ` with a ${formatCentsAsUsd(next.allocatedBudgetCents)} allocation` : ' at no paid cost'} — about ${estimate} estimated registrations.`
            : `Deselected "${prev.name}" (${label}) and released ${formatCentsAsUsd(prev.allocatedBudgetCents)} back to the available budget.`,
          metadata: {
            recommendationId: prev.id,
            channel,
            previous: {
              isSelected: prev.isSelected,
              allocatedBudgetCents: prev.allocatedBudgetCents,
            },
            next: { isSelected: next.isSelected, allocatedBudgetCents: next.allocatedBudgetCents },
            estimatedRegistrations: estimate,
          },
        });
      } else if (prev.allocatedBudgetCents !== next.allocatedBudgetCents) {
        await logAudit(tx, {
          userId: user.id,
          userRole: user.role,
          action: 'BUDGET_UPDATED',
          campaignId,
          entityType: 'Recommendation',
          entityId: prev.id,
          details: `Changed the ${label} budget for "${prev.name}" from ${formatCentsAsUsd(prev.allocatedBudgetCents)} to ${formatCentsAsUsd(next.allocatedBudgetCents)} — about ${estimate} estimated registrations.`,
          metadata: {
            recommendationId: prev.id,
            channel,
            previousBudgetCents: prev.allocatedBudgetCents,
            nextBudgetCents: next.allocatedBudgetCents,
            estimatedRegistrations: estimate,
          },
        });
      }
    }
    await tx.campaign.update({ where: { id: campaignId }, data: { updatedAt: new Date() } });
  });

  return getCampaign(campaignId);
}

export async function approvePlan(user: ActingUser, campaignId: string): Promise<CampaignDto> {
  const existing = await requireCampaignDetail(prisma, campaignId);
  if (!existing.brief) {
    throw unprocessable('BRIEF_REQUIRED', 'This campaign is missing its event brief.');
  }
  if (existing.status !== 'DRAFT' || existing.plan) {
    throw conflict(
      'PLAN_ALREADY_APPROVED',
      'The plan for this campaign has already been approved.',
    );
  }
  if (existing.recommendations.length === 0) {
    throw unprocessable(
      'RECOMMENDATIONS_NOT_GENERATED',
      'Generate campaign recommendations before approving the plan.',
    );
  }

  const selected = existing.recommendations.filter((rec) => rec.isSelected);
  if (selected.length === 0) {
    throw unprocessable(
      'NO_CAMPAIGNS_SELECTED',
      'Select at least one recommended campaign before approving the plan.',
    );
  }

  const problems: Array<{ path: string; message: string }> = [];
  let selectedTotalCents = 0;
  for (const rec of existing.recommendations) {
    const channel = asChannel(rec.channel);
    if (!isPaidChannel(channel)) {
      if (rec.allocatedBudgetCents !== 0) {
        problems.push({
          path: `recommendations.${rec.id}.allocatedBudgetCents`,
          message: `${CHANNEL_LABELS[channel]} cannot carry a paid allocation.`,
        });
      }
      continue;
    }
    if (rec.isSelected) {
      if (rec.allocatedBudgetCents < MIN_PAID_ALLOCATION_CENTS) {
        problems.push({
          path: `recommendations.${rec.id}.allocatedBudgetCents`,
          message: `${rec.name} needs at least $1.00 of budget or must be deselected.`,
        });
      }
      selectedTotalCents += rec.allocatedBudgetCents;
    } else if (rec.allocatedBudgetCents !== 0) {
      problems.push({
        path: `recommendations.${rec.id}.allocatedBudgetCents`,
        message: `${rec.name} is unselected but still carries an allocation.`,
      });
    }
  }
  if (selectedTotalCents > existing.brief.paidBudgetCents) {
    problems.push({
      path: 'paidBudgetCents',
      message: `Selected budgets (${formatCentsAsUsd(selectedTotalCents)}) exceed the available paid budget (${formatCentsAsUsd(existing.brief.paidBudgetCents)}).`,
    });
  }
  if (problems.length > 0) {
    throw unprocessable(
      'PLAN_NOT_READY',
      'The plan cannot be approved until its budget issues are resolved.',
      problems,
    );
  }

  const summary = computePlanningSummary({
    registrationGoal: existing.brief.registrationGoal,
    totalBudgetCents: existing.brief.paidBudgetCents,
    organicRegistrations: planningAssumptions.organic.estimatedRegistrations,
    recommendations: existing.recommendations.map((rec) => ({
      channel: asChannel(rec.channel),
      isSelected: rec.isSelected,
      allocatedBudgetCents: rec.allocatedBudgetCents,
      costPerRegistrationCents: rec.costPerRegistrationCents,
    })),
  });

  const snapshot = {
    approvedAt: new Date().toISOString(),
    summary,
    recommendations: selected.map((rec) => ({
      id: rec.id,
      channel: rec.channel,
      name: rec.name,
      allocatedBudgetCents: rec.allocatedBudgetCents,
      costPerRegistrationCents: rec.costPerRegistrationCents,
      estimatedRegistrations: estimateRegistrations(
        asChannel(rec.channel),
        rec.allocatedBudgetCents,
        rec.costPerRegistrationCents,
        planningAssumptions.organic.estimatedRegistrations,
      ),
    })),
  };

  await prisma.$transaction(async (tx) => {
    const now = new Date();
    await tx.campaignPlan.create({
      data: {
        campaignId,
        approvedById: user.id,
        totalAllocatedCents: summary.selectedBudgetCents,
        estimatedRegistrations: summary.estimatedRegistrations,
        registrationGoal: summary.registrationGoal,
        snapshotJson: JSON.stringify(snapshot),
      },
    });
    await tx.campaign.update({
      where: { id: campaignId },
      data: { status: 'PLAN_APPROVED', planApprovedAt: now, updatedAt: now },
    });
    await tx.approval.create({
      data: {
        campaignId,
        type: 'PLAN',
        approvedById: user.id,
        note: `Approved ${selected.length} campaign${selected.length === 1 ? '' : 's'} with ${formatCentsAsUsd(summary.selectedBudgetCents)} allocated.`,
      },
    });
    await logAudit(tx, {
      userId: user.id,
      userRole: user.role,
      action: 'PLAN_APPROVED',
      campaignId,
      entityType: 'CampaignPlan',
      entityId: campaignId,
      details: `Approved the marketing plan with ${selected.length} selected campaign${selected.length === 1 ? '' : 's'}, ${formatCentsAsUsd(summary.selectedBudgetCents)} allocated of ${formatCentsAsUsd(summary.totalBudgetCents)} available and about ${summary.estimatedRegistrations} estimated registrations against a ${summary.registrationGoal}-registration goal.${summary.meetsGoal ? '' : ' The plan is projected below the registration goal.'}`,
      metadata: {
        selectedChannels: selected.map((rec) => rec.channel),
        summary,
      },
    });
  });

  return getCampaign(campaignId);
}
