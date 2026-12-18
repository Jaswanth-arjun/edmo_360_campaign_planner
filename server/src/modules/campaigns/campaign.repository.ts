import { notFound } from '../../lib/http-error';
import type { Db } from '../../lib/prisma';
import { campaignDetailInclude, type CampaignDetailRecord } from './campaign.mapper';

export async function findCampaignDetail(
  db: Db,
  campaignId: string,
): Promise<CampaignDetailRecord | null> {
  return db.campaign.findUnique({
    where: { id: campaignId },
    include: campaignDetailInclude,
  });
}

export async function requireCampaignDetail(
  db: Db,
  campaignId: string,
): Promise<CampaignDetailRecord> {
  const campaign = await findCampaignDetail(db, campaignId);
  if (!campaign) {
    throw notFound(
      'That campaign could not be found. It may have been removed.',
      'CAMPAIGN_NOT_FOUND',
    );
  }
  return campaign;
}
