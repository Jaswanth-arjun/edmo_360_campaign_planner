import type { Prisma } from '@prisma/client';
import type {
  AssetDto,
  AssetType,
  AssetVersionChange,
  AssetVersionDto,
  BriefDto,
  CampaignDto,
  CampaignStatus,
  CampaignSummaryDto,
  Channel,
  LaunchedChannelDto,
  LaunchDto,
  LaunchReadinessDto,
  PendingAssetRef,
  PlanDto,
  PlanningAssumptions,
  PlanningSummary,
  RecommendationDto,
  ValidationResult,
} from '../../../../shared/src';
import {
  ASSET_SOURCES,
  CHANNELS,
  EVENT_TYPES,
  PROGRAMS,
  computePlanningSummary,
  estimateRegistrations,
  validateAssetContent,
} from '../../../../shared/src';
import { parseJsonColumn } from '../../lib/json';

/* ------------------------------------------------------------------ */
/* Prisma include shapes                                               */
/* ------------------------------------------------------------------ */

export const assetInclude = {
  approvedBy: { select: { id: true, name: true } },
  versions: {
    orderBy: { version: 'desc' as const },
    include: { createdBy: { select: { id: true, name: true } } },
  },
} satisfies Prisma.AssetInclude;

export const campaignDetailInclude = {
  brief: true,
  createdBy: { select: { id: true, name: true } },
  recommendations: { orderBy: { sortOrder: 'asc' as const } },
  plan: { include: { approvedBy: { select: { id: true, name: true } } } },
  assets: { include: assetInclude, orderBy: { createdAt: 'asc' as const } },
  launch: { include: { launchedBy: { select: { id: true, name: true } } } },
} satisfies Prisma.CampaignInclude;

export type CampaignDetailRecord = Prisma.CampaignGetPayload<{
  include: typeof campaignDetailInclude;
}>;
export type AssetRecord = Prisma.AssetGetPayload<{ include: typeof assetInclude }>;

export const campaignSummaryInclude = {
  brief: true,
  recommendations: { orderBy: { sortOrder: 'asc' as const } },
  plan: { select: { id: true, approvedAt: true } },
  launch: { select: { id: true } },
  assets: { select: { id: true, status: true } },
} satisfies Prisma.CampaignInclude;

export type CampaignSummaryRecord = Prisma.CampaignGetPayload<{
  include: typeof campaignSummaryInclude;
}>;

/* ------------------------------------------------------------------ */
/* Brief & recommendations                                             */
/* ------------------------------------------------------------------ */

export function toBriefDto(brief: {
  id: string;
  campaignId: string;
  eventType: string;
  program: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudgetCents: number;
  createdAt: Date;
  updatedAt: Date;
}): BriefDto {
  return {
    id: brief.id,
    campaignId: brief.campaignId,
    // Values are validated against the shared constants at the API edge.
    eventType: (EVENT_TYPES as readonly string[]).includes(brief.eventType)
      ? (brief.eventType as BriefDto['eventType'])
      : 'WEBINAR',
    program: (PROGRAMS as readonly string[]).includes(brief.program)
      ? (brief.program as BriefDto['program'])
      : 'ONLINE_MBA',
    eventTitle: brief.eventTitle,
    eventDate: brief.eventDate,
    eventTime: brief.eventTime,
    targetAudience: brief.targetAudience,
    registrationGoal: brief.registrationGoal,
    paidBudgetCents: brief.paidBudgetCents,
    createdAt: brief.createdAt.toISOString(),
    updatedAt: brief.updatedAt.toISOString(),
  };
}

interface RecommendationLike {
  id: string;
  campaignId: string;
  channel: string;
  name: string;
  targetAudience: string;
  rationale: string;
  suggestedBudgetCents: number;
  allocatedBudgetCents: number;
  costPerRegistrationCents: number;
  isSelected: boolean;
  sortOrder: number;
  launchedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toRecommendationDto(
  rec: RecommendationLike,
  assumptions: PlanningAssumptions,
): RecommendationDto {
  const channel = (CHANNELS as readonly string[]).includes(rec.channel)
    ? (rec.channel as Channel)
    : 'META_ADS';
  return {
    id: rec.id,
    campaignId: rec.campaignId,
    channel,
    name: rec.name,
    targetAudience: rec.targetAudience,
    rationale: rec.rationale,
    suggestedBudgetCents: rec.suggestedBudgetCents,
    allocatedBudgetCents: rec.allocatedBudgetCents,
    costPerRegistrationCents: rec.costPerRegistrationCents,
    estimatedRegistrations: estimateRegistrations(
      channel,
      rec.allocatedBudgetCents,
      rec.costPerRegistrationCents,
      assumptions.organic.estimatedRegistrations,
    ),
    isSelected: rec.isSelected,
    sortOrder: rec.sortOrder,
    launchedAt: rec.launchedAt ? rec.launchedAt.toISOString() : null,
    createdAt: rec.createdAt.toISOString(),
    updatedAt: rec.updatedAt.toISOString(),
  };
}

export function planningSummaryFor(
  recommendations: RecommendationLike[],
  registrationGoal: number,
  totalBudgetCents: number,
  assumptions: PlanningAssumptions,
): PlanningSummary {
  return computePlanningSummary({
    registrationGoal,
    totalBudgetCents,
    organicRegistrations: assumptions.organic.estimatedRegistrations,
    recommendations: recommendations.map((rec) => ({
      channel: ((CHANNELS as readonly string[]).includes(rec.channel)
        ? rec.channel
        : 'META_ADS') as Channel,
      isSelected: rec.isSelected,
      allocatedBudgetCents: rec.allocatedBudgetCents,
      costPerRegistrationCents: rec.costPerRegistrationCents,
    })),
  });
}

/* ------------------------------------------------------------------ */
/* Assets                                                             */
/* ------------------------------------------------------------------ */

export function liveValidationForAsset(asset: {
  type: string;
  channel: string | null;
  contentJson: string;
}): ValidationResult {
  const content = parseJsonColumn<unknown>(asset.contentJson, null);
  return validateAssetContent(asset.type as AssetType, asset.channel as Channel | null, content);
}

export function toAssetVersionDto(
  version: {
    id: string;
    version: number;
    changeType: string;
    source: string;
    changeNote: string | null;
    createdAt: Date;
    validationPassed: boolean | null;
    createdBy?: { id: string; name: string } | null;
    contentJson?: string;
  },
  includeContent = false,
): AssetVersionDto {
  const dto: AssetVersionDto = {
    id: version.id,
    version: version.version,
    changeType: version.changeType as AssetVersionChange,
    source: (ASSET_SOURCES as readonly string[]).includes(version.source)
      ? (version.source as AssetVersionDto['source'])
      : 'TEMPLATE',
    changeNote: version.changeNote,
    createdBy: version.createdBy ?? null,
    createdAt: version.createdAt.toISOString(),
    validationPassed: version.validationPassed,
  };
  if (includeContent) {
    dto.content = parseJsonColumn<unknown>(version.contentJson ?? null, null);
  }
  return dto;
}

export function toAssetDto(asset: AssetRecord, includeVersionContent = false): AssetDto {
  const storedValidation = parseJsonColumn<ValidationResult | null>(asset.validationJson, null);
  const validation = storedValidation ?? liveValidationForAsset(asset);
  return {
    id: asset.id,
    campaignId: asset.campaignId,
    recommendationId: asset.recommendationId,
    type: asset.type as AssetType,
    channel: asset.channel as Channel | null,
    title: asset.title,
    content: parseJsonColumn<unknown>(asset.contentJson, null),
    status: asset.status === 'APPROVED' ? 'APPROVED' : 'DRAFT',
    version: asset.version,
    validation,
    validatedAt: asset.validatedAt ? asset.validatedAt.toISOString() : null,
    approvedAt: asset.approvedAt ? asset.approvedAt.toISOString() : null,
    approvedBy: asset.approvedBy ?? null,
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
    versions: asset.versions.map((version) => toAssetVersionDto(version, includeVersionContent)),
  };
}

function sortAssets(
  assets: AssetRecord[],
  recommendations: Array<{ id: string; sortOrder: number }>,
): AssetRecord[] {
  const order = new Map(recommendations.map((rec) => [rec.id, rec.sortOrder]));
  const typeWeight: Record<string, number> = { AD_COPY: 0, LANDING_PAGE: 1, REGISTRATION_FORM: 2 };
  return [...assets].sort((a, b) => {
    const typeDiff = (typeWeight[a.type] ?? 9) - (typeWeight[b.type] ?? 9);
    if (typeDiff !== 0) return typeDiff;
    const recDiff =
      (order.get(a.recommendationId ?? '') ?? 999) - (order.get(b.recommendationId ?? '') ?? 999);
    if (recDiff !== 0) return recDiff;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}

/* ------------------------------------------------------------------ */
/* Launch readiness                                                    */
/* ------------------------------------------------------------------ */

interface ReadinessAsset {
  id: string;
  type: string;
  channel: string | null;
  title: string;
  status: string;
  recommendationId: string | null;
  contentJson: string;
}

interface ReadinessSource {
  status: string;
  plan: unknown | null;
  launch?: unknown | null;
  recommendations: Array<{ id: string; isSelected: boolean; name: string }>;
  assets: ReadinessAsset[];
}

function ref(asset: ReadinessAsset): PendingAssetRef {
  return {
    id: asset.id,
    title: asset.title,
    type: asset.type as AssetType,
    channel: asset.channel as Channel | null,
  };
}

/**
 * Single source of truth for whether every launch gate is satisfied. Used by
 * the campaign DTO (to enable/disable the UI) and independently recomputed by
 * the launch service inside the launch transaction.
 */
export function computeReadiness(source: ReadinessSource): LaunchReadinessDto {
  const selected = source.recommendations.filter((rec) => rec.isSelected);
  const planApproved = Boolean(source.plan);

  const required: Array<{ asset?: ReadinessAsset; label: string }> = [];
  for (const rec of selected) {
    const ad = source.assets.find(
      (asset) => asset.type === 'AD_COPY' && asset.recommendationId === rec.id,
    );
    required.push({ asset: ad, label: `${rec.name} — ad copy` });
  }
  required.push({
    asset: source.assets.find((asset) => asset.type === 'LANDING_PAGE'),
    label: 'Landing page',
  });
  required.push({
    asset: source.assets.find((asset) => asset.type === 'REGISTRATION_FORM'),
    label: 'Registration form',
  });

  const existing = required
    .map((entry) => entry.asset)
    .filter((asset): asset is ReadinessAsset => Boolean(asset));
  const missingCount = required.length - existing.length;
  const assetsGenerated = planApproved && selected.length > 0 && missingCount === 0;

  const pending = existing.filter((asset) => asset.status !== 'APPROVED');
  const failed = existing.filter((asset) => !liveValidationForAsset(asset).passed);

  const blockers: string[] = [];
  if (!planApproved) {
    blockers.push('Approve the campaign plan before launching.');
  } else {
    if (selected.length === 0) blockers.push('Select at least one campaign in the plan.');
    if (!assetsGenerated) {
      blockers.push(
        `Generate creative assets for every selected campaign (${missingCount} of ${required.length} still missing).`,
      );
    }
    if (pending.length > 0) {
      blockers.push(
        `${pending.length} of ${required.length} required assets are still awaiting approval.`,
      );
    }
    if (failed.length > 0) {
      blockers.push(
        `${failed.length} asset${failed.length === 1 ? '' : 's'} have blocking validation errors.`,
      );
    }
  }
  if (source.status === 'LAUNCHED' || source.launch) {
    blockers.push('This campaign has already been launched (simulation).');
  }

  return {
    ready:
      planApproved &&
      assetsGenerated &&
      pending.length === 0 &&
      failed.length === 0 &&
      !source.launch &&
      source.status !== 'LAUNCHED',
    planApproved,
    assetsGenerated,
    requiredAssetCount: required.length,
    approvedAssetCount: existing.length - pending.length,
    pendingAssets: pending.map(ref),
    failedValidation: failed.map(ref),
    blockers,
  };
}

/* ------------------------------------------------------------------ */
/* Launch                                                              */
/* ------------------------------------------------------------------ */

export function toLaunchDto(
  launch: {
    id: string;
    simulated: boolean;
    launchedAt: Date;
    channelsJson: string;
    totalAllocatedCents: number;
    estimatedRegistrations: number;
    launchedBy: { id: string; name: string } | null;
  } | null,
): LaunchDto | null {
  if (!launch) return null;
  return {
    id: launch.id,
    simulated: true,
    launchedAt: launch.launchedAt.toISOString(),
    launchedBy: launch.launchedBy ?? null,
    channels: parseJsonColumn<LaunchedChannelDto[]>(launch.channelsJson, []),
    totalAllocatedCents: launch.totalAllocatedCents,
    estimatedRegistrations: launch.estimatedRegistrations,
  };
}

/* ------------------------------------------------------------------ */
/* Campaign DTOs                                                       */
/* ------------------------------------------------------------------ */

export function toPlanDto(
  plan: {
    id: string;
    approvedAt: Date;
    approvedBy: { id: string; name: string } | null;
    totalAllocatedCents: number;
    estimatedRegistrations: number;
    registrationGoal: number;
  } | null,
): PlanDto | null {
  if (!plan) return null;
  return {
    id: plan.id,
    approvedAt: plan.approvedAt.toISOString(),
    approvedBy: plan.approvedBy ?? null,
    totalAllocatedCents: plan.totalAllocatedCents,
    estimatedRegistrations: plan.estimatedRegistrations,
    registrationGoal: plan.registrationGoal,
  };
}

function summaryBase(
  campaign: {
    id: string;
    title: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    planApprovedAt: Date | null;
    launchedAt: Date | null;
  },
  brief: Parameters<typeof toBriefDto>[0],
  recommendations: RecommendationLike[],
  assets: Array<{ status: string }>,
  assumptions: PlanningAssumptions,
): CampaignSummaryDto {
  const summary = planningSummaryFor(
    recommendations,
    brief.registrationGoal,
    brief.paidBudgetCents,
    assumptions,
  );
  return {
    id: campaign.id,
    title: campaign.title,
    status: campaign.status as CampaignStatus,
    createdAt: campaign.createdAt.toISOString(),
    updatedAt: campaign.updatedAt.toISOString(),
    brief: toBriefDto(brief),
    selectedCount: summary.selectedCount,
    estimatedRegistrations: summary.estimatedRegistrations,
    goalProgressPct: summary.goalProgressPct,
    planApprovedAt: campaign.planApprovedAt ? campaign.planApprovedAt.toISOString() : null,
    launchedAt: campaign.launchedAt ? campaign.launchedAt.toISOString() : null,
    assetCounts: {
      total: assets.length,
      approved: assets.filter((asset) => asset.status === 'APPROVED').length,
    },
  };
}

export function toCampaignSummaryDto(
  record: CampaignSummaryRecord,
  assumptions: PlanningAssumptions,
): CampaignSummaryDto {
  if (!record.brief) throw new Error(`Campaign ${record.id} is missing its event brief.`);
  return summaryBase(
    {
      ...record,
      planApprovedAt: record.plan?.approvedAt ?? null,
    },
    record.brief,
    record.recommendations,
    record.assets,
    assumptions,
  );
}

export function toCampaignDto(
  record: CampaignDetailRecord,
  assumptions: PlanningAssumptions,
): CampaignDto {
  if (!record.brief) throw new Error(`Campaign ${record.id} is missing its event brief.`);
  const recommendations = record.recommendations.map((rec) =>
    toRecommendationDto(rec, assumptions),
  );
  const sortedAssets = sortAssets(record.assets, record.recommendations);
  const assets = sortedAssets.map((asset) => toAssetDto(asset));
  const base = summaryBase(
    record,
    record.brief,
    record.recommendations,
    record.assets,
    assumptions,
  );
  const planningSummary = planningSummaryFor(
    record.recommendations,
    record.brief.registrationGoal,
    record.brief.paidBudgetCents,
    assumptions,
  );
  return {
    ...base,
    createdBy: record.createdBy,
    recommendations,
    planningSummary,
    plan: toPlanDto(record.plan),
    assets,
    launch: toLaunchDto(record.launch),
    readiness: computeReadiness({
      status: record.status,
      plan: record.plan,
      launch: record.launch,
      recommendations: record.recommendations,
      assets: record.assets,
    }),
    readinessUpdatedAt: new Date().toISOString(),
  };
}
