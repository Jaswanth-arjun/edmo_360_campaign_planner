import { describe, expect, it } from 'vitest';
import {
  allocateChannelBudgets,
  computePlanningSummary,
  estimateRegistrations,
  formatCentsAsUsd,
} from '../../shared/src';
import { buildPlanningAssumptions } from '../src/config/planning';
import { buildRecommendations } from '../src/modules/recommendations/recommendation.engine';
import { DEFAULT_PLANNING_ASSUMPTIONS } from '../../shared/src';

const assumptions = buildPlanningAssumptions({});
const brief = {
  eventType: 'WEBINAR' as const,
  program: 'ONLINE_MBA' as const,
  eventTitle: 'Online MBA Webinar',
  eventDate: '2027-01-14',
  eventTime: '18:00',
  targetAudience: 'Working professionals considering a part-time MBA',
  registrationGoal: 150,
  paidBudgetCents: 400_000,
};

describe('planning assumptions', () => {
  it('uses the documented default cost-per-registration values', () => {
    expect(DEFAULT_PLANNING_ASSUMPTIONS.paidChannels.META_ADS.costPerRegistrationCents).toBe(1000);
    expect(DEFAULT_PLANNING_ASSUMPTIONS.paidChannels.LINKEDIN_ADS.costPerRegistrationCents).toBe(
      2000,
    );
    expect(
      DEFAULT_PLANNING_ASSUMPTIONS.paidChannels.GOOGLE_SEARCH_ADS.costPerRegistrationCents,
    ).toBe(1250);
    expect(DEFAULT_PLANNING_ASSUMPTIONS.paidChannels.RETARGETING.costPerRegistrationCents).toBe(
      800,
    );
    expect(DEFAULT_PLANNING_ASSUMPTIONS.paidChannels.EMAIL_CAMPAIGN.costPerRegistrationCents).toBe(
      200,
    );
    expect(DEFAULT_PLANNING_ASSUMPTIONS.organic.estimatedRegistrations).toBe(9);
  });

  it('is configurable through environment overrides', () => {
    const custom = buildPlanningAssumptions({
      CPR_META_ADS_CENTS: '1500',
      CPR_LINKEDIN_ADS_CENTS: '2500',
      CPR_GOOGLE_SEARCH_ADS_CENTS: '1100',
      CPR_RETARGETING_CENTS: '700',
      CPR_EMAIL_CAMPAIGN_CENTS: '150',
      ORGANIC_ASSUMED_REACH: '5000',
      ORGANIC_CLICK_THROUGH_PCT: '2',
      ORGANIC_REGISTRATION_PCT: '25',
    });
    expect(custom.paidChannels.META_ADS.costPerRegistrationCents).toBe(1500);
    expect(custom.paidChannels.LINKEDIN_ADS.costPerRegistrationCents).toBe(2500);
    expect(custom.paidChannels.GOOGLE_SEARCH_ADS.costPerRegistrationCents).toBe(1100);
    expect(custom.paidChannels.RETARGETING.costPerRegistrationCents).toBe(700);
    expect(custom.paidChannels.EMAIL_CAMPAIGN.costPerRegistrationCents).toBe(150);
    // 5,000 × 2% × 25% = 25
    expect(custom.organic.estimatedRegistrations).toBe(25);
    expect(custom.organic.description).toContain('5,000');
    // Invalid values fall back to defaults rather than crashing the server.
    const invalid = buildPlanningAssumptions({
      CPR_META_ADS_CENTS: 'not-a-number',
      ORGANIC_REGISTRATION_PCT: '-5',
    });
    expect(invalid.paidChannels.META_ADS.costPerRegistrationCents).toBe(1000);
    expect(invalid.organic.registrationRatePct).toBe(30);
  });
});

describe('registration estimates', () => {
  it('calculates budget ÷ cost per registration for each paid channel', () => {
    expect(estimateRegistrations('META_ADS', 100_000, 1000, 9)).toBe(100);
    expect(estimateRegistrations('LINKEDIN_ADS', 200_000, 2000, 9)).toBe(100);
    expect(estimateRegistrations('GOOGLE_SEARCH_ADS', 125_000, 1250, 9)).toBe(100);
    expect(estimateRegistrations('RETARGETING', 80_000, 800, 9)).toBe(100);
    expect(estimateRegistrations('EMAIL_CAMPAIGN', 20_000, 200, 9)).toBe(100);
  });

  it('rounds down to whole registrations and handles zero budgets', () => {
    expect(estimateRegistrations('META_ADS', 1050, 1000, 9)).toBe(1);
    expect(estimateRegistrations('META_ADS', 999, 1000, 9)).toBe(0);
    expect(estimateRegistrations('META_ADS', 0, 1000, 9)).toBe(0);
    expect(estimateRegistrations('META_ADS', -500, 1000, 9)).toBe(0);
  });

  it('uses the documented non-paid organic estimate instead of a budget calculation', () => {
    expect(estimateRegistrations('ORGANIC_SOCIAL', 0, 0, 9)).toBe(9);
    expect(estimateRegistrations('ORGANIC_SOCIAL', 50_000, 0, 9)).toBe(9);
    expect(estimateRegistrations('ORGANIC_SOCIAL', 0, 0, 25)).toBe(25);
  });
});

describe('budget allocation', () => {
  it('allocates the full budget across selected paid channels and never funds organic social', () => {
    const allocations = allocateChannelBudgets(400_000, [
      'META_ADS',
      'LINKEDIN_ADS',
      'GOOGLE_SEARCH_ADS',
      'RETARGETING',
      'ORGANIC_SOCIAL',
      'EMAIL_CAMPAIGN',
    ]);
    expect(allocations.ORGANIC_SOCIAL).toBe(0);
    const total = Object.values(allocations).reduce((sum, value) => sum + value, 0);
    expect(total).toBe(400_000);
    for (const channel of [
      'META_ADS',
      'LINKEDIN_ADS',
      'GOOGLE_SEARCH_ADS',
      'RETARGETING',
      'EMAIL_CAMPAIGN',
    ] as const) {
      expect(allocations[channel]).toBeGreaterThan(0);
      expect(allocations[channel] % 100).toBe(0);
    }
  });

  it('always sums exactly to the available budget for varied totals and channel sets', () => {
    const cases: Array<[number, Parameters<typeof allocateChannelBudgets>[1]]> = [
      [100_000, ['META_ADS', 'GOOGLE_SEARCH_ADS', 'EMAIL_CAMPAIGN', 'RETARGETING']],
      [150_000, ['META_ADS', 'LINKEDIN_ADS', 'GOOGLE_SEARCH_ADS', 'RETARGETING', 'EMAIL_CAMPAIGN']],
      [299_900, ['META_ADS', 'GOOGLE_SEARCH_ADS', 'ORGANIC_SOCIAL', 'EMAIL_CAMPAIGN']],
      [
        1_000_000,
        [
          'META_ADS',
          'LINKEDIN_ADS',
          'GOOGLE_SEARCH_ADS',
          'RETARGETING',
          'ORGANIC_SOCIAL',
          'EMAIL_CAMPAIGN',
        ],
      ],
      [12_345_700, ['META_ADS', 'LINKEDIN_ADS', 'EMAIL_CAMPAIGN']],
      [200_000, ['ORGANIC_SOCIAL']],
      // Budgets with cents must still be allocated in full.
      [10_050, ['META_ADS', 'GOOGLE_SEARCH_ADS', 'EMAIL_CAMPAIGN', 'RETARGETING']],
      [100_099, ['META_ADS', 'LINKEDIN_ADS', 'GOOGLE_SEARCH_ADS', 'RETARGETING', 'EMAIL_CAMPAIGN']],
      [33_333, ['META_ADS', 'GOOGLE_SEARCH_ADS', 'ORGANIC_SOCIAL', 'EMAIL_CAMPAIGN']],
    ];
    for (const [total, channels] of cases) {
      const allocations = allocateChannelBudgets(total, channels);
      const paidSum = channels
        .filter((channel) => channel !== 'ORGANIC_SOCIAL')
        .reduce((sum, channel) => sum + allocations[channel], 0);
      if (channels.some((channel) => channel !== 'ORGANIC_SOCIAL')) {
        expect(paidSum).toBe(total);
      } else {
        expect(paidSum).toBe(0);
      }
      for (const channel of channels) {
        expect(Number.isInteger(allocations[channel])).toBe(true);
        expect(allocations[channel]).toBeGreaterThanOrEqual(0);
      }
      expect(allocations.ORGANIC_SOCIAL).toBe(0);
    }
  });
});

describe('planning summary', () => {
  const recs = [
    {
      channel: 'META_ADS' as const,
      isSelected: true,
      allocatedBudgetCents: 100_000,
      costPerRegistrationCents: 1000,
    },
    {
      channel: 'GOOGLE_SEARCH_ADS' as const,
      isSelected: true,
      allocatedBudgetCents: 125_000,
      costPerRegistrationCents: 1250,
    },
    {
      channel: 'LINKEDIN_ADS' as const,
      isSelected: false,
      allocatedBudgetCents: 0,
      costPerRegistrationCents: 2000,
    },
    {
      channel: 'ORGANIC_SOCIAL' as const,
      isSelected: true,
      allocatedBudgetCents: 0,
      costPerRegistrationCents: 0,
    },
  ];

  it('sums only selected campaigns and compares projections with the goal', () => {
    const summary = computePlanningSummary({
      registrationGoal: 150,
      totalBudgetCents: 400_000,
      organicRegistrations: 9,
      recommendations: recs,
    });
    expect(summary.selectedBudgetCents).toBe(225_000);
    expect(summary.remainingBudgetCents).toBe(175_000);
    expect(summary.selectedCount).toBe(3);
    expect(summary.estimatedRegistrations).toBe(100 + 100 + 9);
    expect(summary.meetsGoal).toBe(true);
    expect(summary.goalProgressPct).toBe(139);
  });

  it('flags a mix that projects below the registration goal', () => {
    const summary = computePlanningSummary({
      registrationGoal: 500,
      totalBudgetCents: 100_000,
      organicRegistrations: 9,
      recommendations: [recs[0], recs[3]],
    });
    expect(summary.estimatedRegistrations).toBe(109);
    expect(summary.meetsGoal).toBe(false);
    expect(summary.goalProgressPct).toBe(22);
  });

  it('formats cents as USD for messages', () => {
    expect(formatCentsAsUsd(400_000)).toBe('$4,000');
    expect(formatCentsAsUsd(1250)).toBe('$12.50');
  });
});

describe('recommendation engine', () => {
  it('returns 4–6 recommendations depending on the paid budget', () => {
    expect(buildRecommendations({ ...brief, paidBudgetCents: 50_000 }, assumptions)).toHaveLength(
      4,
    );
    expect(buildRecommendations({ ...brief, paidBudgetCents: 80_000 }, assumptions)).toHaveLength(
      4,
    );
    expect(buildRecommendations({ ...brief, paidBudgetCents: 150_000 }, assumptions)).toHaveLength(
      5,
    );
    expect(buildRecommendations({ ...brief, paidBudgetCents: 250_000 }, assumptions)).toHaveLength(
      5,
    );
    expect(buildRecommendations({ ...brief, paidBudgetCents: 300_000 }, assumptions)).toHaveLength(
      6,
    );
    expect(buildRecommendations({ ...brief, paidBudgetCents: 400_000 }, assumptions)).toHaveLength(
      6,
    );
  });

  it('allocates exactly the available budget across suggested paid campaigns', () => {
    for (const budget of [50_000, 150_000, 250_000, 400_000]) {
      const recs = buildRecommendations({ ...brief, paidBudgetCents: budget }, assumptions);
      const paidSum = recs
        .filter((rec) => rec.channel !== 'ORGANIC_SOCIAL')
        .reduce((sum, rec) => sum + rec.allocatedBudgetCents, 0);
      expect(paidSum).toBe(budget);
      const summary = computePlanningSummary({
        registrationGoal: brief.registrationGoal,
        totalBudgetCents: budget,
        organicRegistrations: assumptions.organic.estimatedRegistrations,
        recommendations: recs,
      });
      expect(summary.selectedBudgetCents).toBe(budget);
      expect(summary.remainingBudgetCents).toBe(0);
      expect(summary.estimatedRegistrations).toBe(
        recs.reduce((sum, rec) => sum + rec.estimatedRegistrations, 0),
      );
    }
  });

  it('stores the correct cost-per-registration assumption and estimate per channel', () => {
    const recs = buildRecommendations(brief, assumptions);
    const meta = recs.find((rec) => rec.channel === 'META_ADS')!;
    expect(meta.costPerRegistrationCents).toBe(1000);
    expect(meta.estimatedRegistrations).toBe(Math.floor(meta.allocatedBudgetCents / 1000));
    const organic = recs.find((rec) => rec.channel === 'ORGANIC_SOCIAL')!;
    expect(organic.allocatedBudgetCents).toBe(0);
    expect(organic.costPerRegistrationCents).toBe(0);
    expect(organic.estimatedRegistrations).toBe(9);
    for (const rec of recs) {
      expect(rec.rationale.length).toBeGreaterThan(80);
      expect(rec.targetAudience.length).toBeGreaterThan(10);
      expect(rec.name).toContain('Online MBA Webinar');
      expect(rec.isSelected).toBe(true);
    }
  });

  it('is deterministic and contextual — different briefs yield different mixes and copy', () => {
    const first = buildRecommendations(brief, assumptions);
    const second = buildRecommendations(brief, assumptions);
    expect(first).toEqual(second);

    const mbaWebinar = first.find((rec) => rec.channel === 'LINKEDIN_ADS')!.rationale;

    const csOpenHouse = buildRecommendations(
      {
        ...brief,
        eventType: 'VIRTUAL_OPEN_HOUSE',
        program: 'MS_COMPUTER_SCIENCE',
        eventTitle: 'Computer Science Virtual Open House',
        eventDate: '2027-04-20',
        targetAudience:
          'Software engineers and technical leads exploring a computer science master’s',
        registrationGoal: 200,
        paidBudgetCents: 150_000,
      },
      assumptions,
    );
    expect(csOpenHouse).toHaveLength(5);
    expect(csOpenHouse.map((rec) => rec.channel)).not.toEqual(first.map((rec) => rec.channel));
    const linkedin = csOpenHouse.find((rec) => rec.channel === 'LINKEDIN_ADS');
    if (linkedin) {
      expect(linkedin.rationale).not.toBe(mbaWebinar);
      expect(linkedin.rationale).toContain('MS in Computer Science');
      expect(linkedin.name).toContain('Virtual Open House');
    }
    expect(csOpenHouse.map((rec) => rec.name).join(' ')).toContain('MS in Computer Science');
    expect(csOpenHouse.map((rec) => rec.rationale).join(' ')).not.toContain('Online MBA');
  });
});
