import { Prisma } from '@prisma/client';
import type { CampaignDto, Channel, LaunchedChannelDto } from '../../../../shared/src';
import {
  CHANNEL_LABELS,
  CHANNEL_SHORT_LABELS,
  estimateRegistrations,
} from '../../../../shared/src';
import { planningAssumptions } from '../../config/planning';
import { AppError, conflict, notFound, unprocessable } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { logAudit } from '../audit/audit.service';
import { assetInclude, computeReadiness } from '../campaigns/campaign.mapper';
import { requireCampaignDetail } from '../campaigns/campaign.repository';
import { getCampaign } from '../campaigns/campaign.service';
import type { ActingUser } from '../campaigns/campaign.service';
import { formatCentsAsUsd } from '../../../../shared/src';

/**
 * Simulated launch. No external advertising platform is contacted. All gates
 * (plan approved, every required asset approved, all validation checks passing)
 * are recomputed inside the transaction immediately before state changes.
 */
export async function launchCampaign(user: ActingUser, campaignId: string): Promise<CampaignDto> {
  const existing = await requireCampaignDetail(prisma, campaignId);
  if (existing.launch || existing.status === 'LAUNCHED') {
    throw conflict(
      'ALREADY_LAUNCHED',
      'This campaign has already been launched in simulation. Duplicate launches are not allowed.',
    );
  }
  if (!existing.brief) {
    throw unprocessable('BRIEF_REQUIRED', 'This campaign is missing its event brief.');
  }
  if (existing.status === 'DRAFT' || !existing.plan) {
    throw conflict(
      'PLAN_NOT_APPROVED',
      'The campaign plan must be approved before the campaign can be launched.',
    );
  }

  const precheck = computeReadiness({
    status: existing.status,
    plan: existing.plan,
    launch: existing.launch,
    recommendations: existing.recommendations,
    assets: existing.assets,
  });
  if (!precheck.assetsGenerated) {
    throw conflict(
      'ASSETS_NOT_GENERATED',
      'Generate creative assets for every selected campaign before launching.',
    );
  }
  if (precheck.pendingAssets.length > 0) {
    throw new AppError(
      409,
      'ASSETS_NOT_APPROVED',
      `${precheck.pendingAssets.length} of ${precheck.requiredAssetCount} required assets are still awaiting approval. Approve every asset before launching.`,
      precheck.pendingAssets.map((asset) => ({
        path: asset.id,
        message: `"${asset.title}" has not been approved.`,
      })),
    );
  }
  if (precheck.failedValidation.length > 0) {
    throw unprocessable(
      'ASSET_VALIDATION_FAILED',
      `${precheck.failedValidation.length} asset${precheck.failedValidation.length === 1 ? '' : 's'} fail validation checks. Resolve the issues and re-approve before launching.`,
      precheck.failedValidation.map((asset) => ({
        path: asset.id,
        message: `"${asset.title}" does not pass validation.`,
      })),
    );
  }
  if (!precheck.ready) {
    throw conflict(
      'NOT_READY_TO_LAUNCH',
      precheck.blockers.join(' ') || 'The campaign is not ready to launch.',
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      const fresh = await tx.campaign.findUnique({
        where: { id: campaignId },
        include: {
          plan: true,
          launch: true,
          recommendations: { orderBy: { sortOrder: 'asc' } },
          assets: { include: assetInclude },
        },
      });
      if (!fresh) {
        throw notFound('That campaign could not be found.', 'CAMPAIGN_NOT_FOUND');
      }
      if (fresh.launch || fresh.status === 'LAUNCHED') {
        throw conflict(
          'ALREADY_LAUNCHED',
          'This campaign has already been launched in simulation. Duplicate launches are not allowed.',
        );
      }

      // Recheck every gate on the locked-in transaction state.
      const readiness = computeReadiness({
        status: fresh.status,
        plan: fresh.plan,
        launch: fresh.launch,
        recommendations: fresh.recommendations,
        assets: fresh.assets,
      });
      if (!readiness.ready) {
        throw conflict(
          'NOT_READY_TO_LAUNCH',
          readiness.blockers.join(' ') || 'The campaign is not ready to launch.',
        );
      }

      const selected = fresh.recommendations.filter((rec) => rec.isSelected);
      const channels: LaunchedChannelDto[] = selected.map((rec) => {
        const channel = rec.channel as Channel;
        const adCopy = fresh.assets.find(
          (asset) => asset.type === 'AD_COPY' && asset.recommendationId === rec.id,
        );
        if (!adCopy) {
          throw conflict(
            'NOT_READY_TO_LAUNCH',
            `Ad copy for ${CHANNEL_LABELS[channel]} is missing and cannot be launched.`,
          );
        }
        return {
          recommendationId: rec.id,
          channel,
          name: rec.name,
          allocatedBudgetCents: rec.allocatedBudgetCents,
          estimatedRegistrations: estimateRegistrations(
            channel,
            rec.allocatedBudgetCents,
            rec.costPerRegistrationCents,
            planningAssumptions.organic.estimatedRegistrations,
          ),
          adCopyAssetId: adCopy.id,
          adCopyVersion: adCopy.version,
        };
      });

      const totalAllocatedCents = channels.reduce(
        (sum, entry) => sum + entry.allocatedBudgetCents,
        0,
      );
      const estimatedRegistrations = channels.reduce(
        (sum, entry) => sum + entry.estimatedRegistrations,
        0,
      );
      const now = new Date();
      const channelList = channels.map((entry) => CHANNEL_LABELS[entry.channel]).join(', ');

      await logAudit(tx, {
        userId: user.id,
        userRole: user.role,
        action: 'LAUNCH_INITIATED',
        campaignId,
        entityType: 'Campaign',
        entityId: campaignId,
        details: `Confirmed a simulated launch for "${fresh.title}" covering ${channels.length} campaign${channels.length === 1 ? '' : 's'}: ${channelList}.`,
        metadata: {
          simulation: true,
          channels: channels.map((entry) => ({
            recommendationId: entry.recommendationId,
            channel: entry.channel,
            name: entry.name,
          })),
          totalAllocatedCents,
          estimatedRegistrations,
        },
      });

      await tx.campaign.update({
        where: { id: campaignId },
        data: { status: 'LAUNCHED', launchedAt: now, updatedAt: now },
      });
      await tx.recommendation.updateMany({
        where: { campaignId, isSelected: true },
        data: { launchedAt: now },
      });
      await tx.launch.create({
        data: {
          campaignId,
          launchedById: user.id,
          simulated: true,
          channelsJson: JSON.stringify(channels),
          totalAllocatedCents,
          estimatedRegistrations,
          launchedAt: now,
        },
      });

      await logAudit(tx, {
        userId: user.id,
        userRole: user.role,
        action: 'CAMPAIGN_LAUNCHED',
        campaignId,
        entityType: 'Launch',
        entityId: campaignId,
        details: `Simulated launch recorded for "${fresh.title}": ${channels.length} campaign${channels.length === 1 ? '' : 's'} marked launched (${channels.map((entry) => entry.name).join('; ')}) with ${formatCentsAsUsd(totalAllocatedCents)} allocated and about ${estimatedRegistrations} estimated registrations. No real advertising platforms were contacted.`,
        metadata: {
          simulation: true,
          launchedAt: now.toISOString(),
          channels,
          totalAllocatedCents,
          estimatedRegistrations,
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict(
        'ALREADY_LAUNCHED',
        'This campaign has already been launched in simulation. Duplicate launches are not allowed.',
      );
    }
    throw error;
  }

  return getCampaign(campaignId);
}

export function describeLaunchChannels(channels: LaunchedChannelDto[]): string {
  return channels
    .map((entry) => `${CHANNEL_SHORT_LABELS[entry.channel]} (${entry.name})`)
    .join(', ');
}
