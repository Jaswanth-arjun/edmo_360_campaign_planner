import { isDeepStrictEqual } from 'node:util';
import type { Prisma } from '@prisma/client';
import type {
  AssetDto,
  AssetSource,
  AssetType,
  AssetVersionDto,
  CampaignDto,
  Channel,
  PlanningAssumptions,
  StudioAssetDto,
} from '../../../../shared/src';
import {
  ASSET_SOURCE_LABELS,
  CHANNEL_LABELS,
  assetContentSchema,
  validateAssetContent,
} from '../../../../shared/src';
import { badGateway, badRequest, conflict, notFound, unprocessable } from '../../lib/http-error';
import { parseJsonColumn } from '../../lib/json';
import { prisma, type Db } from '../../lib/prisma';
import { logAudit } from '../audit/audit.service';
import { getCampaign } from '../campaigns/campaign.service';
import type { ActingUser } from '../campaigns/campaign.service';
import { requireCampaignDetail } from '../campaigns/campaign.repository';
import {
  assetInclude,
  computeReadiness,
  liveValidationForAsset,
  toAssetDto,
  toAssetVersionDto,
  type AssetRecord,
  type CampaignDetailRecord,
} from '../campaigns/campaign.mapper';
import {
  ContentGeneratorService,
  GenerationUnavailableError,
  type GenerationOutcome,
} from './generator';
import type { GenerationBrief } from './generator/types';

const assetDetailInclude = {
  ...assetInclude,
  campaign: { select: { id: true, title: true, status: true } },
  recommendation: { select: { id: true, name: true, channel: true } },
} satisfies Prisma.AssetInclude;

type AssetDetailRecord = Prisma.AssetGetPayload<{ include: typeof assetDetailInclude }>;

interface DraftAsset {
  type: AssetType;
  channel: Channel | null;
  recommendationId: string | null;
  title: string;
  content: unknown;
  source: AssetSource;
  fallbackReason?: string;
  providerNote: string;
}

function providerDescription(outcome: GenerationOutcome): string {
  if (outcome.source === 'LLM') {
    return outcome.model ? `LLM provider (${outcome.model})` : 'LLM provider';
  }
  return outcome.fallbackReason
    ? `template generator (fallback from LLM provider: ${outcome.fallbackReason})`
    : 'template generator';
}

function toGenerationBrief(record: CampaignDetailRecord): GenerationBrief {
  const brief = record.brief!;
  return {
    campaignTitle: record.title,
    eventType: brief.eventType as GenerationBrief['eventType'],
    program: brief.program as GenerationBrief['program'],
    eventTitle: brief.eventTitle,
    eventDate: brief.eventDate,
    eventTime: brief.eventTime,
    targetAudience: brief.targetAudience,
    registrationGoal: brief.registrationGoal,
    paidBudgetCents: brief.paidBudgetCents,
  };
}

export function describeAssetType(type: AssetType, channel: Channel | null): string {
  if (type === 'AD_COPY') {
    return `${channel ? CHANNEL_LABELS[channel] : 'Advertising'} ad copy`;
  }
  return type === 'LANDING_PAGE' ? 'Landing page' : 'Registration form';
}

/** Recomputes IN_REVIEW vs READY_TO_LAUNCH after any asset state change. */
async function syncCampaignReviewStatus(tx: Db, campaignId: string): Promise<void> {
  const record = await tx.campaign.findUnique({
    where: { id: campaignId },
    include: {
      plan: true,
      recommendations: { orderBy: { sortOrder: 'asc' } },
      assets: true,
      launch: { select: { id: true } },
    },
  });
  if (!record || !record.plan) return;
  if (
    record.status === 'DRAFT' ||
    record.status === 'PLAN_APPROVED' ||
    record.status === 'LAUNCHED'
  ) {
    return;
  }
  const readiness = computeReadiness({
    status: record.status,
    plan: record.plan,
    launch: record.launch,
    recommendations: record.recommendations,
    assets: record.assets,
  });
  const nextStatus =
    readiness.assetsGenerated &&
    readiness.pendingAssets.length === 0 &&
    readiness.failedValidation.length === 0
      ? 'READY_TO_LAUNCH'
      : 'IN_REVIEW';
  if (nextStatus !== record.status) {
    await tx.campaign.update({ where: { id: campaignId }, data: { status: nextStatus } });
  }
}

export class AssetService {
  constructor(
    private readonly generatorService: ContentGeneratorService,
    private readonly assumptions: PlanningAssumptions,
  ) {}

  private async runGeneration<T>(
    call: () => Promise<GenerationOutcome<T>>,
  ): Promise<GenerationOutcome<T>> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof GenerationUnavailableError) {
        throw badGateway(
          'GENERATION_FAILED',
          `Content generation failed and no fallback is enabled: ${error.message}`,
        );
      }
      throw error;
    }
  }

  async generateAssets(user: ActingUser, campaignId: string): Promise<CampaignDto> {
    const existing = await requireCampaignDetail(prisma, campaignId);
    if (!existing.brief) {
      throw unprocessable('BRIEF_REQUIRED', 'This campaign is missing its event brief.');
    }
    if (existing.status === 'LAUNCHED') {
      throw conflict('CAMPAIGN_LOCKED', 'This campaign has already been launched (simulation).');
    }
    if (existing.status === 'DRAFT' || !existing.plan) {
      throw conflict(
        'PLAN_NOT_APPROVED',
        'Approve the campaign plan before generating creative assets.',
      );
    }
    if (existing.assets.length > 0) {
      throw conflict(
        'ASSETS_ALREADY_GENERATED',
        'Creative assets have already been generated for this campaign. Edit or regenerate individual assets instead.',
      );
    }

    const selected = existing.recommendations.filter((rec) => rec.isSelected);
    if (selected.length === 0) {
      throw conflict(
        'NO_CAMPAIGNS_SELECTED',
        'Select at least one campaign before generating assets.',
      );
    }

    const brief = toGenerationBrief(existing);
    const drafts: DraftAsset[] = [];

    for (const rec of selected) {
      const channel = rec.channel as Channel;
      const outcome = await this.runGeneration(() =>
        this.generatorService.generateAdCopy(brief, channel),
      );
      drafts.push({
        type: 'AD_COPY',
        channel,
        recommendationId: rec.id,
        title: `${rec.name} — Ad copy`,
        content: outcome.content,
        source: outcome.source,
        fallbackReason: outcome.fallbackReason,
        providerNote: providerDescription(outcome),
      });
    }

    const landing = await this.runGeneration(() =>
      this.generatorService.generateLandingPage(brief),
    );
    drafts.push({
      type: 'LANDING_PAGE',
      channel: null,
      recommendationId: null,
      title: 'Landing page',
      content: landing.content,
      source: landing.source,
      fallbackReason: landing.fallbackReason,
      providerNote: providerDescription(landing),
    });

    const form = await this.runGeneration(() =>
      this.generatorService.generateRegistrationForm(brief),
    );
    drafts.push({
      type: 'REGISTRATION_FORM',
      channel: null,
      recommendationId: null,
      title: 'Registration form',
      content: form.content,
      source: form.source,
      fallbackReason: form.fallbackReason,
      providerNote: providerDescription(form),
    });

    await prisma.$transaction(async (tx) => {
      const fresh = await tx.campaign.findUnique({
        where: { id: campaignId },
        include: { plan: true, assets: { select: { id: true } } },
      });
      if (!fresh || !fresh.plan) {
        throw conflict(
          'PLAN_NOT_APPROVED',
          'Approve the campaign plan before generating creative assets.',
        );
      }
      if (fresh.status === 'LAUNCHED') {
        throw conflict('CAMPAIGN_LOCKED', 'This campaign has already been launched (simulation).');
      }
      if (fresh.assets.length > 0) {
        throw conflict(
          'ASSETS_ALREADY_GENERATED',
          'Creative assets have already been generated for this campaign. Edit or regenerate individual assets instead.',
        );
      }

      const now = new Date();
      for (const draft of drafts) {
        const validation = validateAssetContent(draft.type, draft.channel, draft.content);
        const contentJson = JSON.stringify(draft.content);
        const validationJson = JSON.stringify(validation);
        const asset = await tx.asset.create({
          data: {
            campaignId,
            recommendationId: draft.recommendationId,
            type: draft.type,
            channel: draft.channel,
            title: draft.title,
            contentJson,
            status: 'DRAFT',
            version: 1,
            validationJson,
            validationPassed: validation.passed,
            validatedAt: new Date(validation.checkedAt),
            versions: {
              create: {
                version: 1,
                contentJson,
                changeType: 'GENERATED',
                source: draft.source,
                changeNote: draft.fallbackReason
                  ? `Template fallback used: ${draft.fallbackReason}`.slice(0, 300)
                  : null,
                validationJson,
                validationPassed: validation.passed,
                createdBy: { connect: { id: user.id } },
              },
            },
          },
        });
        await logAudit(tx, {
          userId: user.id,
          userRole: user.role,
          action: 'ASSET_GENERATED',
          campaignId,
          entityType: 'Asset',
          entityId: asset.id,
          details: `Generated "${draft.title}" (v1) using the ${draft.providerNote}. Validation ${validation.passed ? 'passed' : `failed with ${validation.errors.length} issue${validation.errors.length === 1 ? '' : 's'}`}.`,
          metadata: {
            assetId: asset.id,
            type: draft.type,
            channel: draft.channel,
            recommendationId: draft.recommendationId,
            version: 1,
            source: draft.source,
            validationPassed: validation.passed,
            fallbackReason: draft.fallbackReason ?? null,
          },
        });
      }

      await tx.campaign.update({
        where: { id: campaignId },
        data: { status: 'IN_REVIEW', updatedAt: now },
      });
    });

    return getCampaign(campaignId);
  }

  private async requireAssetDetail(assetId: string, db: Db = prisma): Promise<AssetDetailRecord> {
    const asset = await db.asset.findUnique({
      where: { id: assetId },
      include: assetDetailInclude,
    });
    if (!asset) {
      throw notFound(
        'That asset could not be found. It may belong to another campaign.',
        'ASSET_NOT_FOUND',
      );
    }
    return asset;
  }

  private async toDetailDto(assetId: string): Promise<AssetDto> {
    const record = await this.requireAssetDetail(assetId);
    return toAssetDto(record as unknown as AssetRecord);
  }

  async listCampaignAssets(campaignId: string): Promise<AssetDto[]> {
    const campaign = await getCampaign(campaignId);
    return campaign.assets;
  }

  async listStudioAssets(status?: string): Promise<StudioAssetDto[]> {
    const where: Prisma.AssetWhereInput =
      status === 'DRAFT' || status === 'APPROVED' ? { status } : {};
    const rows = await prisma.asset.findMany({
      where,
      include: assetDetailInclude,
      orderBy: [{ updatedAt: 'desc' }],
    });
    return rows.map((row) => ({
      ...toAssetDto(row as unknown as AssetRecord),
      campaign: {
        id: row.campaign.id,
        title: row.campaign.title,
        status: row.campaign.status as StudioAssetDto['campaign']['status'],
      },
      recommendationName: row.recommendation?.name ?? null,
    }));
  }

  async getAsset(assetId: string): Promise<AssetDto> {
    return this.toDetailDto(assetId);
  }

  async listAssetVersions(assetId: string): Promise<AssetVersionDto[]> {
    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: {
        versions: {
          orderBy: { version: 'desc' },
          include: { createdBy: { select: { id: true, name: true } } },
        },
      },
    });
    if (!asset) {
      throw notFound('That asset could not be found.', 'ASSET_NOT_FOUND');
    }
    return asset.versions.map((version) => toAssetVersionDto(version, true));
  }

  /**
   * Saves manual edits as a new version. Any saved change (including to an
   * already-approved asset) resets the asset to DRAFT so it must be re-approved.
   * Unlike approval, saving is allowed when business validation fails so that
   * authors can work on a draft, but validation results are always persisted.
   */
  async updateAsset(
    user: ActingUser,
    assetId: string,
    input: { content: unknown; changeNote?: string },
  ): Promise<AssetDto> {
    const asset = await this.requireAssetDetail(assetId);
    if (asset.campaign.status === 'LAUNCHED') {
      throw conflict(
        'CAMPAIGN_LOCKED',
        'This campaign has been launched (simulation). Its approved assets are locked.',
      );
    }

    const type = asset.type as AssetType;
    const channel = asset.channel as Channel | null;
    const schema = assetContentSchema(type, channel);
    const parsed = schema.safeParse(input.content);
    if (!parsed.success) {
      throw badRequest(
        'INVALID_CONTENT',
        'The asset content is not valid.',
        parsed.error.issues.map((issue) => ({
          path: issue.path.join('.') || 'content',
          message: issue.message,
        })),
      );
    }

    const nextContent = parsed.data;
    const previousContent = parseJsonColumn<unknown>(asset.contentJson, null);
    if (isDeepStrictEqual(previousContent, nextContent)) {
      return toAssetDto(asset as unknown as AssetRecord);
    }

    const validation = validateAssetContent(type, channel, nextContent);
    const now = new Date();
    const nextVersion = asset.version + 1;
    const contentJson = JSON.stringify(nextContent);
    const validationJson = JSON.stringify(validation);
    const note = input.changeNote?.trim() ? input.changeNote.trim().slice(0, 300) : null;
    const wasApproved = asset.status === 'APPROVED';

    await prisma.$transaction(async (tx) => {
      await tx.asset.update({
        where: { id: assetId },
        data: {
          contentJson,
          version: nextVersion,
          status: 'DRAFT',
          approvedAt: null,
          approvedById: null,
          validationJson,
          validationPassed: validation.passed,
          validatedAt: now,
        },
      });
      await tx.assetVersion.create({
        data: {
          assetId,
          version: nextVersion,
          contentJson,
          changeType: 'EDITED',
          source: 'MANUAL',
          changeNote: note,
          validationJson,
          validationPassed: validation.passed,
          createdById: user.id,
        },
      });
      await syncCampaignReviewStatus(tx, asset.campaignId);
      await tx.campaign.update({ where: { id: asset.campaignId }, data: { updatedAt: now } });
      await logAudit(tx, {
        userId: user.id,
        userRole: user.role,
        action: 'ASSET_EDITED',
        campaignId: asset.campaignId,
        entityType: 'Asset',
        entityId: asset.id,
        details: `Edited "${asset.title}" (v${nextVersion})${wasApproved ? ' — previous approval was cleared and re-approval is required' : ''}${note ? ` — note: ${note}` : ''}. Validation ${validation.passed ? 'passed' : `flagged ${validation.errors.length} issue${validation.errors.length === 1 ? '' : 's'}`}.`,
        metadata: {
          assetId: asset.id,
          type,
          channel,
          previousVersion: asset.version,
          version: nextVersion,
          previousStatus: asset.status,
          validationPassed: validation.passed,
          errorCodes: validation.errors.map((issue) => issue.code),
          changeNote: note,
        },
      });
    });

    return this.toDetailDto(assetId);
  }

  async regenerateAsset(user: ActingUser, assetId: string): Promise<AssetDto> {
    const asset = await this.requireAssetDetail(assetId);
    if (asset.campaign.status === 'LAUNCHED') {
      throw conflict(
        'CAMPAIGN_LOCKED',
        'This campaign has been launched (simulation). Its approved assets are locked.',
      );
    }
    const full = await requireCampaignDetail(prisma, asset.campaignId);
    if (!full.brief) {
      throw unprocessable('BRIEF_REQUIRED', 'This campaign is missing its event brief.');
    }
    const brief = toGenerationBrief(full);
    const type = asset.type as AssetType;
    const channel = asset.channel as Channel | null;

    let outcome: GenerationOutcome;
    if (type === 'AD_COPY') {
      if (!channel)
        throw unprocessable('CHANNEL_REQUIRED', 'Ad copy assets must belong to a channel.');
      outcome = await this.runGeneration(() =>
        this.generatorService.generateAdCopy(brief, channel),
      );
    } else if (type === 'LANDING_PAGE') {
      outcome = await this.runGeneration(() => this.generatorService.generateLandingPage(brief));
    } else {
      outcome = await this.runGeneration(() =>
        this.generatorService.generateRegistrationForm(brief),
      );
    }

    const validation = validateAssetContent(type, channel, outcome.content);
    const now = new Date();
    const contentJson = JSON.stringify(outcome.content);
    const validationJson = JSON.stringify(validation);
    const wasApproved = asset.status === 'APPROVED';
    const sourceLabel = ASSET_SOURCE_LABELS[outcome.source].toLowerCase();

    await prisma.$transaction(async (tx) => {
      const fresh = await tx.asset.findUnique({
        where: { id: assetId },
        include: { campaign: { select: { status: true } } },
      });
      if (!fresh) throw notFound('That asset could not be found.', 'ASSET_NOT_FOUND');
      if (fresh.campaign.status === 'LAUNCHED') {
        throw conflict('CAMPAIGN_LOCKED', 'This campaign has been launched (simulation).');
      }
      const versionNumber = fresh.version + 1;
      await tx.asset.update({
        where: { id: assetId },
        data: {
          contentJson,
          version: versionNumber,
          status: 'DRAFT',
          approvedAt: null,
          approvedById: null,
          validationJson,
          validationPassed: validation.passed,
          validatedAt: now,
        },
      });
      await tx.assetVersion.create({
        data: {
          assetId,
          version: versionNumber,
          contentJson,
          changeType: 'REGENERATED',
          source: outcome.source,
          changeNote: outcome.fallbackReason
            ? `Template fallback used: ${outcome.fallbackReason}`.slice(0, 300)
            : null,
          validationJson,
          validationPassed: validation.passed,
          createdById: user.id,
        },
      });
      await syncCampaignReviewStatus(tx, asset.campaignId);
      await tx.campaign.update({ where: { id: asset.campaignId }, data: { updatedAt: now } });
      await logAudit(tx, {
        userId: user.id,
        userRole: user.role,
        action: 'ASSET_REGENERATED',
        campaignId: asset.campaignId,
        entityType: 'Asset',
        entityId: asset.id,
        details: `Regenerated "${asset.title}" (v${versionNumber}${wasApproved ? ', previous approval cleared — re-approval required' : ', kept in draft'}) using the ${sourceLabel}${outcome.fallbackReason ? ' (fallback from LLM provider)' : ''}. Validation ${validation.passed ? 'passed' : `flagged ${validation.errors.length} issue${validation.errors.length === 1 ? '' : 's'}`}.`,
        metadata: {
          assetId: asset.id,
          type,
          channel,
          previousVersion: fresh.version,
          version: versionNumber,
          previousStatus: asset.status,
          source: outcome.source,
          validationPassed: validation.passed,
          fallbackReason: outcome.fallbackReason ?? null,
        },
      });
    });

    return this.toDetailDto(assetId);
  }

  async validateAsset(assetId: string): Promise<AssetDto> {
    const asset = await this.requireAssetDetail(assetId);
    const validation = liveValidationForAsset(asset);
    await prisma.asset.update({
      where: { id: assetId },
      data: {
        validationJson: JSON.stringify(validation),
        validationPassed: validation.passed,
        validatedAt: new Date(validation.checkedAt),
      },
    });
    return this.toDetailDto(assetId);
  }

  async approveAsset(user: ActingUser, assetId: string): Promise<AssetDto> {
    const asset = await this.requireAssetDetail(assetId);
    if (asset.campaign.status === 'LAUNCHED') {
      throw conflict(
        'CAMPAIGN_LOCKED',
        'This campaign has been launched (simulation). Its approved assets are locked.',
      );
    }

    // Independent server-side validation — never trust a client-supplied state.
    const validation = validateAssetContent(
      asset.type as AssetType,
      asset.channel as Channel | null,
      parseJsonColumn<unknown>(asset.contentJson, null),
    );
    const validationJson = JSON.stringify(validation);
    const now = new Date();

    if (!validation.passed) {
      await prisma.$transaction(async (tx) => {
        await tx.asset.update({
          where: { id: assetId },
          data: { validationJson, validationPassed: false, validatedAt: now },
        });
        await logAudit(tx, {
          userId: user.id,
          userRole: user.role,
          action: 'ASSET_APPROVAL_BLOCKED',
          campaignId: asset.campaignId,
          entityType: 'Asset',
          entityId: asset.id,
          details: `Blocked approval of "${asset.title}" (v${asset.version}): ${validation.errors.length} validation issue${validation.errors.length === 1 ? '' : 's'} must be resolved first (${[...new Set(validation.errors.map((issue) => issue.code))].join(', ')}).`,
          metadata: {
            assetId: asset.id,
            version: asset.version,
            errors: validation.errors.map((issue) => ({
              code: issue.code,
              field: issue.field,
              message: issue.message,
            })),
          },
        });
      });
      throw unprocessable(
        'ASSET_VALIDATION_FAILED',
        `"${asset.title}" cannot be approved until ${validation.errors.length} validation issue${validation.errors.length === 1 ? '' : 's'} ${validation.errors.length === 1 ? 'is' : 'are'} resolved.`,
        validation.errors.map((issue) => ({ path: issue.field, message: issue.message })),
      );
    }

    await prisma.$transaction(async (tx) => {
      const fresh = await tx.asset.findUnique({
        where: { id: assetId },
        include: { campaign: { select: { status: true } } },
      });
      if (!fresh) throw notFound('That asset could not be found.', 'ASSET_NOT_FOUND');
      if (fresh.campaign.status === 'LAUNCHED') {
        throw conflict('CAMPAIGN_LOCKED', 'This campaign has been launched (simulation).');
      }
      if (fresh.version !== asset.version) {
        throw conflict(
          'ASSET_CHANGED',
          'This asset changed while it was being approved. Reload it and try again.',
        );
      }
      await tx.asset.update({
        where: { id: assetId },
        data: {
          status: 'APPROVED',
          approvedAt: now,
          approvedById: user.id,
          validationJson,
          validationPassed: true,
          validatedAt: now,
        },
      });
      await tx.approval.create({
        data: {
          campaignId: asset.campaignId,
          assetId,
          type: 'ASSET',
          approvedById: user.id,
          note: `Approved version ${fresh.version}.`,
        },
      });
      await syncCampaignReviewStatus(tx, asset.campaignId);
      await tx.campaign.update({ where: { id: asset.campaignId }, data: { updatedAt: now } });
      await logAudit(tx, {
        userId: user.id,
        userRole: user.role,
        action: 'ASSET_APPROVED',
        campaignId: asset.campaignId,
        entityType: 'Asset',
        entityId: asset.id,
        details: `Approved "${asset.title}" (v${fresh.version}) after all validation checks passed.`,
        metadata: {
          assetId: asset.id,
          type: asset.type,
          channel: asset.channel,
          version: fresh.version,
          validationPassed: true,
        },
      });
    });

    return this.toDetailDto(assetId);
  }
}
