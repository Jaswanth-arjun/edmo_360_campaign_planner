import type { Channel } from './constants';
import { isPaidChannel } from './constants';
import type { PlanningAssumptions, PlanningSummary } from './types';

/**
 * Default cost-per-registration planning assumptions.
 *
 * These are deliberately conservative, illustrative planning figures for the
 * simulated workspace. They are configurable on the server through environment
 * variables (see README) and are never presented as actual market performance.
 */
export const DEFAULT_PLANNING_ASSUMPTIONS: PlanningAssumptions = {
  currency: 'USD',
  rounding: 'floor',
  paidChannels: {
    META_ADS: {
      label: 'Meta Ads',
      costPerRegistrationCents: 1000,
      description: 'Broad paid social prospecting assumption of $10.00 per registration.',
    },
    LINKEDIN_ADS: {
      label: 'LinkedIn Ads',
      costPerRegistrationCents: 2000,
      description:
        'Professional audience targeting assumption of $20.00 per registration (higher CPC, narrower audience).',
    },
    GOOGLE_SEARCH_ADS: {
      label: 'Google Search Ads',
      costPerRegistrationCents: 1250,
      description: 'High-intent search assumption of $12.50 per registration.',
    },
    RETARGETING: {
      label: 'Retargeting',
      costPerRegistrationCents: 800,
      description: 'Warm-audience retargeting assumption of $8.00 per registration.',
    },
    EMAIL_CAMPAIGN: {
      label: 'Email Campaign',
      costPerRegistrationCents: 200,
      description:
        'Illustrative $2.00 per registration for email operations and list management. Not a media CPC.',
    },
  },
  organic: {
    assumedReach: 2000,
    clickThroughRatePct: 1.5,
    registrationRatePct: 30,
    estimatedRegistrations: 9,
    description:
      'Non-paid estimate: 2,000 assumed organic impressions × 1.5% click-through × 30% registration conversion = 9 registrations. No paid budget is consumed.',
  },
  disclaimer:
    'Cost-per-registration figures are planning assumptions for this simulated workspace — not market guarantees or actual advertising performance. Estimates are rounded down to whole registrations.',
};

/**
 * Estimated registrations = allocated budget ÷ cost per registration, rounded
 * down (conservative) for paid channels. Organic social uses the documented
 * non-paid reach model instead of a budget calculation.
 */
export function estimateRegistrations(
  channel: Channel,
  allocatedBudgetCents: number,
  costPerRegistrationCents: number,
  organicRegistrations: number,
): number {
  if (channel === 'ORGANIC_SOCIAL') return Math.max(0, Math.round(organicRegistrations));
  if (!Number.isFinite(allocatedBudgetCents) || allocatedBudgetCents <= 0) return 0;
  if (!Number.isFinite(costPerRegistrationCents) || costPerRegistrationCents <= 0) return 0;
  return Math.floor(allocatedBudgetCents / costPerRegistrationCents);
}

export interface PlanningSummaryInput {
  registrationGoal: number;
  totalBudgetCents: number;
  organicRegistrations: number;
  recommendations: Array<{
    channel: Channel;
    isSelected: boolean;
    allocatedBudgetCents: number;
    costPerRegistrationCents: number;
  }>;
}

export function computePlanningSummary(input: PlanningSummaryInput): PlanningSummary {
  let selectedBudgetCents = 0;
  let estimatedRegistrations = 0;
  let selectedCount = 0;

  for (const rec of input.recommendations) {
    if (!rec.isSelected) continue;
    selectedCount += 1;
    if (isPaidChannel(rec.channel)) selectedBudgetCents += Math.max(0, rec.allocatedBudgetCents);
    estimatedRegistrations += estimateRegistrations(
      rec.channel,
      rec.allocatedBudgetCents,
      rec.costPerRegistrationCents,
      input.organicRegistrations,
    );
  }

  const goal = Math.max(0, input.registrationGoal);
  return {
    totalBudgetCents: input.totalBudgetCents,
    selectedBudgetCents,
    remainingBudgetCents: input.totalBudgetCents - selectedBudgetCents,
    selectedCount,
    estimatedRegistrations,
    registrationGoal: goal,
    goalProgressPct: goal > 0 ? Math.round((estimatedRegistrations / goal) * 100) : 0,
    meetsGoal: estimatedRegistrations >= goal,
  };
}

/**
 * Default share of paid budget per channel. Organic social consumes no paid
 * budget. Weights are re-normalised across whichever paid channels a brief
 * actually recommends.
 */
export const CHANNEL_BUDGET_WEIGHTS: Record<Channel, number> = {
  GOOGLE_SEARCH_ADS: 0.26,
  META_ADS: 0.22,
  LINKEDIN_ADS: 0.2,
  RETARGETING: 0.12,
  EMAIL_CAMPAIGN: 0.08,
  ORGANIC_SOCIAL: 0,
};

/**
 * Allocate a total paid budget across the recommended paid channels.
 * Allocation happens in whole dollars using the largest-remainder method so the
 * allocations always add up exactly to the available budget.
 */
export function allocateChannelBudgets(
  totalBudgetCents: number,
  channels: Channel[],
): Record<Channel, number> {
  const result = Object.fromEntries(
    [
      'META_ADS',
      'LINKEDIN_ADS',
      'GOOGLE_SEARCH_ADS',
      'RETARGETING',
      'ORGANIC_SOCIAL',
      'EMAIL_CAMPAIGN',
    ].map((channel) => [channel, 0]),
  ) as Record<Channel, number>;

  const paid = channels.filter(isPaidChannel);
  const totalDollars = Math.max(0, Math.floor(totalBudgetCents / 100));
  if (paid.length === 0 || totalDollars === 0) return result;

  const totalWeight = paid.reduce((sum, channel) => sum + CHANNEL_BUDGET_WEIGHTS[channel], 0);
  const leftoverCents = Math.max(0, totalBudgetCents - totalDollars * 100);
  const raw = paid.map((channel) => ({
    channel,
    exact: (totalDollars * CHANNEL_BUDGET_WEIGHTS[channel]) / totalWeight,
    centsExact:
      ((totalDollars * 100 + leftoverCents) * CHANNEL_BUDGET_WEIGHTS[channel]) / totalWeight,
  }));
  const allocated = raw.map((entry) => ({
    ...entry,
    dollars: Math.max(1, Math.floor(entry.exact)),
    fraction: entry.exact - Math.floor(entry.exact),
  }));

  let assigned = allocated.reduce((sum, entry) => sum + entry.dollars, 0);
  // Give leftover dollars to the largest fractional shares.
  const byFraction = [...allocated].sort((a, b) => b.fraction - a.fraction);
  let cursor = 0;
  while (assigned < totalDollars && byFraction.length > 0) {
    byFraction[cursor % byFraction.length].dollars += 1;
    assigned += 1;
    cursor += 1;
  }
  // If the minimum-$1 rule overshot a very small budget, trim the largest shares.
  while (assigned > totalDollars) {
    const largest = allocated.reduce((max, entry) => (entry.dollars > max.dollars ? entry : max));
    if (largest.dollars <= 1) break;
    largest.dollars -= 1;
    assigned -= 1;
  }

  for (const entry of allocated) {
    result[entry.channel] = entry.dollars * 100;
  }

  // A budget with cents (e.g. $100.50) still has to be allocated in full. Once
  // whole dollars are placed, hand the remaining cents to the channels whose
  // exact cent share was rounded down the furthest. Whole-dollar budgets skip
  // this entirely, so their allocations stay whole-dollar amounts.
  if (leftoverCents > 0 && !paid.every((channel) => result[channel] === 0)) {
    const byCentFraction = [...allocated].sort((a, b) => {
      const aFrac = a.centsExact - Math.floor(a.centsExact);
      const bFrac = b.centsExact - Math.floor(b.centsExact);
      return bFrac - aFrac;
    });
    let remainingCents = leftoverCents;
    let centCursor = 0;
    while (remainingCents > 0 && byCentFraction.length > 0) {
      const target = byCentFraction[centCursor % byCentFraction.length];
      result[target.channel] += 1;
      remainingCents -= 1;
      centCursor += 1;
    }
  }
  return result;
}

export function formatCentsAsUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
