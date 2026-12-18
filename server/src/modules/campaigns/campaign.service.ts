import type {
  CampaignDto,
  CampaignSummaryDto,
  EventBriefInput,
  Role,
} from '../../../../shared/src';
import { EVENT_TYPE_LABELS } from '../../../../shared/src/constants';
import { conflict, notFound } from '../../lib/http-error';
import { formatTimeLabel } from '../assets/generator/catalog';
import { prisma } from '../../lib/prisma';
import { planningAssumptions } from '../../config/planning';
import { dollarsToCents } from '../../../../shared/src/schemas';
import { logAudit } from '../audit/audit.service';
import { requireCampaignDetail } from './campaign.repository';
import { campaignSummaryInclude, toCampaignDto, toCampaignSummaryDto } from './campaign.mapper';

export interface ActingUser {
  id: string;
  role: Role;
}

const FIELD_LABELS: Array<{ key: keyof EventBriefInput; label: string }> = [
  { key: 'eventType', label: 'event type' },
  { key: 'program', label: 'program' },
  { key: 'eventTitle', label: 'event title' },
  { key: 'eventDate', label: 'event date' },
  { key: 'eventTime', label: 'event time' },
  { key: 'targetAudience', label: 'target audience' },
  { key: 'registrationGoal', label: 'registration goal' },
  { key: 'paidBudget', label: 'paid budget' },
];

function briefInputToData(input: EventBriefInput) {
  return {
    eventType: input.eventType,
    program: input.program,
    eventTitle: input.eventTitle.trim(),
    eventDate: input.eventDate,
    eventTime: input.eventTime,
    targetAudience: input.targetAudience.trim(),
    registrationGoal: input.registrationGoal,
    paidBudgetCents: dollarsToCents(input.paidBudget),
  };
}

export async function listCampaigns(): Promise<CampaignSummaryDto[]> {
  const rows = await prisma.campaign.findMany({
    include: campaignSummaryInclude,
    orderBy: { updatedAt: 'desc' },
  });
  return rows.map((row) => toCampaignSummaryDto(row, planningAssumptions));
}

export async function getCampaign(campaignId: string): Promise<CampaignDto> {
  const record = await requireCampaignDetail(prisma, campaignId);
  return toCampaignDto(record, planningAssumptions);
}

export async function createCampaign(
  user: ActingUser,
  input: EventBriefInput,
): Promise<CampaignDto> {
  const data = briefInputToData(input);
  const created = await prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.create({
      data: {
        title: data.eventTitle,
        status: 'DRAFT',
        createdById: user.id,
        brief: { create: data },
      },
      include: { brief: true },
    });
    await logAudit(tx, {
      userId: user.id,
      userRole: user.role,
      action: 'CAMPAIGN_CREATED',
      campaignId: campaign.id,
      entityType: 'Campaign',
      entityId: campaign.id,
      details: `Created campaign "${data.eventTitle}" from an event brief for a ${EVENT_TYPE_LABELS[data.eventType]} on ${data.eventDate} at ${formatTimeLabel(data.eventTime)}.`,
      metadata: {
        eventType: data.eventType,
        program: data.program,
        eventDate: data.eventDate,
        eventTime: data.eventTime,
        registrationGoal: data.registrationGoal,
        paidBudgetCents: data.paidBudgetCents,
      },
    });
    return campaign;
  });

  return getCampaign(created.id);
}

export async function updateCampaignBrief(
  user: ActingUser,
  campaignId: string,
  input: EventBriefInput,
): Promise<CampaignDto> {
  const existing = await requireCampaignDetail(prisma, campaignId);
  const existingBrief = existing.brief;
  if (!existingBrief) {
    throw notFound('This campaign is missing its event brief.', 'BRIEF_NOT_FOUND');
  }
  if (existing.status !== 'DRAFT') {
    throw conflict(
      'CAMPAIGN_LOCKED',
      'The brief can only be edited before the plan is approved. This plan is already locked.',
    );
  }

  const next = briefInputToData(input);
  const previous: EventBriefInput = {
    eventType: existingBrief.eventType as EventBriefInput['eventType'],
    program: existingBrief.program as EventBriefInput['program'],
    eventTitle: existingBrief.eventTitle,
    eventDate: existingBrief.eventDate,
    eventTime: existingBrief.eventTime,
    targetAudience: existingBrief.targetAudience,
    registrationGoal: existingBrief.registrationGoal,
    paidBudget: existingBrief.paidBudgetCents / 100,
  };
  const changedFields = FIELD_LABELS.filter(({ key }) => {
    if (key === 'paidBudget') return dollarsToCents(previous.paidBudget) !== next.paidBudgetCents;
    return previous[key] !== input[key];
  }).map(({ label }) => label);

  const hadRecommendations = existing.recommendations.length > 0;

  await prisma.$transaction(async (tx) => {
    await tx.eventBrief.update({
      where: { campaignId },
      data: next,
    });
    await tx.campaign.update({
      where: { id: campaignId },
      data: { title: next.eventTitle },
    });
    if (hadRecommendations) {
      // Recommendations are derived from the brief. Clearing them keeps the
      // draft consistent; the client immediately requests fresh recommendations.
      await tx.recommendation.deleteMany({ where: { campaignId } });
    }
    const changeSummary =
      changedFields.length > 0
        ? `Changed ${changedFields.join(', ')}.`
        : 'No field values changed.';
    await logAudit(tx, {
      userId: user.id,
      userRole: user.role,
      action: 'BRIEF_UPDATED',
      campaignId,
      entityType: 'EventBrief',
      entityId: existingBrief.id,
      details: `Edited the event brief for "${next.eventTitle}". ${changeSummary}${hadRecommendations ? ' Recommendations were cleared and will be refreshed from the updated brief.' : ''}`,
      metadata: { changedFields, clearedRecommendations: hadRecommendations },
    });
  });

  return getCampaign(campaignId);
}
