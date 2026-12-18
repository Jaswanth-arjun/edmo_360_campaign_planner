import type { DashboardStatsDto } from '../../../../shared/src';
import { planningAssumptions } from '../../config/planning';
import { prisma } from '../../lib/prisma';
import { auditInclude, toAuditLogDto } from '../audit/audit.service';
import { campaignSummaryInclude, toCampaignSummaryDto } from '../campaigns/campaign.mapper';

/**
 * Dashboard figures are always derived from persisted campaign records — no
 * hard-coded or sample statistics are ever merged into the response.
 */
export async function getDashboardStats(): Promise<DashboardStatsDto> {
  const [campaigns, recentActivity] = await Promise.all([
    prisma.campaign.findMany({
      include: campaignSummaryInclude,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.auditLog.findMany({
      include: auditInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 6,
    }),
  ]);

  const summaries = campaigns.map((campaign) =>
    toCampaignSummaryDto(campaign, planningAssumptions),
  );
  const breakdown = {
    draft: campaigns.filter((c) => c.status === 'DRAFT').length,
    planApproved: campaigns.filter((c) => c.status === 'PLAN_APPROVED').length,
    inReview: campaigns.filter((c) => c.status === 'IN_REVIEW').length,
    readyToLaunch: campaigns.filter((c) => c.status === 'READY_TO_LAUNCH').length,
    launched: campaigns.filter((c) => c.status === 'LAUNCHED').length,
  };

  return {
    counts: {
      total: campaigns.length,
      draft: breakdown.draft,
      approved: breakdown.planApproved + breakdown.inReview + breakdown.readyToLaunch,
      launched: breakdown.launched,
    },
    breakdown,
    recentCampaigns: summaries.slice(0, 5),
    recentActivity: recentActivity.map(toAuditLogDto),
  };
}
