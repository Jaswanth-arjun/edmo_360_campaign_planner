import type { PlanningAssumptions } from '../../../shared/src';
import { DEFAULT_PLANNING_ASSUMPTIONS } from '../../../shared/src';

type EnvLike = Record<string, string | undefined>;

function readInt(env: EnvLike, name: string, fallback: number, min = 1): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) && value >= min ? value : fallback;
}

function readFloat(env: EnvLike, name: string, fallback: number, min = 0): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) && value >= min ? value : fallback;
}

/**
 * Builds the planning assumptions from defaults plus optional environment
 * overrides. Kept as a pure function so tests can exercise custom assumptions
 * without touching the process environment.
 */
export function buildPlanningAssumptions(source: EnvLike = process.env): PlanningAssumptions {
  const defaults = DEFAULT_PLANNING_ASSUMPTIONS;
  const metaCpr = readInt(
    source,
    'CPR_META_ADS_CENTS',
    defaults.paidChannels.META_ADS.costPerRegistrationCents,
  );
  const linkedinCpr = readInt(
    source,
    'CPR_LINKEDIN_ADS_CENTS',
    defaults.paidChannels.LINKEDIN_ADS.costPerRegistrationCents,
  );
  const googleCpr = readInt(
    source,
    'CPR_GOOGLE_SEARCH_ADS_CENTS',
    defaults.paidChannels.GOOGLE_SEARCH_ADS.costPerRegistrationCents,
  );
  const retargetingCpr = readInt(
    source,
    'CPR_RETARGETING_CENTS',
    defaults.paidChannels.RETARGETING.costPerRegistrationCents,
  );
  const emailCpr = readInt(
    source,
    'CPR_EMAIL_CAMPAIGN_CENTS',
    defaults.paidChannels.EMAIL_CAMPAIGN.costPerRegistrationCents,
  );

  const assumedReach = readInt(source, 'ORGANIC_ASSUMED_REACH', defaults.organic.assumedReach);
  const clickThroughRatePct = readFloat(
    source,
    'ORGANIC_CLICK_THROUGH_PCT',
    defaults.organic.clickThroughRatePct,
  );
  const registrationRatePct = readFloat(
    source,
    'ORGANIC_REGISTRATION_PCT',
    defaults.organic.registrationRatePct,
  );
  const organicRegistrations = Math.floor(
    assumedReach * (clickThroughRatePct / 100) * (registrationRatePct / 100) + 1e-9,
  );

  return {
    currency: 'USD',
    rounding: 'floor',
    paidChannels: {
      META_ADS: {
        ...defaults.paidChannels.META_ADS,
        costPerRegistrationCents: metaCpr,
        description: `Broad paid social prospecting assumption of $${(metaCpr / 100).toFixed(2)} per registration.`,
      },
      LINKEDIN_ADS: {
        ...defaults.paidChannels.LINKEDIN_ADS,
        costPerRegistrationCents: linkedinCpr,
        description: `Professional audience targeting assumption of $${(linkedinCpr / 100).toFixed(2)} per registration.`,
      },
      GOOGLE_SEARCH_ADS: {
        ...defaults.paidChannels.GOOGLE_SEARCH_ADS,
        costPerRegistrationCents: googleCpr,
        description: `High-intent search assumption of $${(googleCpr / 100).toFixed(2)} per registration.`,
      },
      RETARGETING: {
        ...defaults.paidChannels.RETARGETING,
        costPerRegistrationCents: retargetingCpr,
        description: `Warm-audience retargeting assumption of $${(retargetingCpr / 100).toFixed(2)} per registration.`,
      },
      EMAIL_CAMPAIGN: {
        ...defaults.paidChannels.EMAIL_CAMPAIGN,
        costPerRegistrationCents: emailCpr,
        description: `Illustrative $${(emailCpr / 100).toFixed(2)} per registration for email operations and list management. Not a media CPC.`,
      },
    },
    organic: {
      assumedReach,
      clickThroughRatePct,
      registrationRatePct,
      estimatedRegistrations: organicRegistrations,
      description: `Non-paid estimate: ${assumedReach.toLocaleString('en-US')} assumed organic impressions × ${clickThroughRatePct}% click-through × ${registrationRatePct}% registration conversion = ${organicRegistrations} registrations. No paid budget is consumed.`,
    },
    disclaimer: defaults.disclaimer,
  };
}

export const planningAssumptions: PlanningAssumptions = buildPlanningAssumptions();
