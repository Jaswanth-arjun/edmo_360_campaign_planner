import type { Channel, EventType, PlanningAssumptions, Program } from '../../../../shared/src';
import {
  CHANNELS,
  estimateRegistrations,
  formatCentsAsUsd,
  isPaidChannel,
} from '../../../../shared/src';
import {
  EVENT_PROFILES,
  PROGRAM_PROFILES,
  daysUntilEvent,
  timingSentence,
  truncateText,
} from '../assets/generator/catalog';
import { allocateChannelBudgets } from '../../../../shared/src';

export interface RecommendationEngineBrief {
  eventType: EventType;
  program: Program;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudgetCents: number;
}

export interface RecommendationDraft {
  channel: Channel;
  name: string;
  targetAudience: string;
  rationale: string;
  suggestedBudgetCents: number;
  allocatedBudgetCents: number;
  costPerRegistrationCents: number;
  estimatedRegistrations: number;
  isSelected: boolean;
  sortOrder: number;
}

const PROFESSIONAL_WORDS = [
  'professional',
  'working',
  'career',
  'manager',
  'leader',
  'executive',
  'engineer',
  'analyst',
  'consultant',
  'mid-level',
  'experienced',
];
const EARLY_STAGE_WORDS = ['high school', 'undergraduate', 'first-year', 'teen', 'recent graduate'];
const COMMUNITY_WORDS = [
  'alumni',
  'community',
  'followers',
  'social',
  'instagram',
  'facebook',
  'linkedin',
];
const SEARCH_WORDS = ['search', 'considering', 'looking for', 'researching', 'prospective'];

function containsAny(text: string, words: string[]): boolean {
  return words.some((word) => text.includes(word));
}

function recommendationCount(paidBudgetCents: number): number {
  if (paidBudgetCents < 100_000) return 4;
  if (paidBudgetCents < 300_000) return 5;
  return 6;
}

/**
 * Deterministic, explainable scoring of the six available channels for a brief.
 * The score picks which 4–6 channels are recommended; the rationale text is
 * generated separately from the brief so every recommendation is contextual.
 */
export function scoreChannel(
  channel: Channel,
  brief: RecommendationEngineBrief,
  daysUntil: number,
): number {
  const audience = brief.targetAudience.toLowerCase();
  const professional = containsAny(audience, PROFESSIONAL_WORDS);
  const earlyStage = containsAny(audience, EARLY_STAGE_WORDS);
  const community = containsAny(audience, COMMUNITY_WORDS);
  const searchMinded = containsAny(audience, SEARCH_WORDS);
  const goal = brief.registrationGoal;

  switch (channel) {
    case 'META_ADS': {
      let score = 78;
      if (brief.eventType === 'VIRTUAL_OPEN_HOUSE' || brief.eventType === 'ADMISSIONS_EVENT')
        score += 12;
      if (community || earlyStage) score += 8;
      if (goal >= 150) score += 6;
      return score;
    }
    case 'LINKEDIN_ADS': {
      let score = 72;
      if (['ONLINE_MBA', 'BUSINESS_ANALYTICS', 'MS_DATA_SCIENCE'].includes(brief.program))
        score += 12;
      if (professional) score += 18;
      if (brief.eventType === 'INFORMATION_SESSION' || brief.eventType === 'PROGRAM_INTRODUCTION')
        score += 6;
      if (earlyStage) score -= 14;
      return Math.max(score, 20);
    }
    case 'GOOGLE_SEARCH_ADS': {
      let score = 82;
      if (goal >= 100) score += 12;
      if (searchMinded) score += 8;
      if (brief.eventType === 'ADMISSIONS_EVENT' || brief.eventType === 'INFORMATION_SESSION')
        score += 6;
      return score;
    }
    case 'RETARGETING': {
      let score = 64;
      if (brief.paidBudgetCents >= 150_000) score += 10;
      if (brief.eventType === 'WEBINAR') score += 8;
      if (goal >= 120) score += 6;
      if (daysUntil <= 21) score += 6;
      return score;
    }
    case 'ORGANIC_SOCIAL': {
      let score = 60;
      if (brief.eventType === 'VIRTUAL_OPEN_HOUSE' || brief.eventType === 'ADMISSIONS_EVENT')
        score += 12;
      if (community) score += 12;
      return score;
    }
    case 'EMAIL_CAMPAIGN': {
      let score = 70;
      if (brief.eventType === 'WEBINAR' || brief.eventType === 'INFORMATION_SESSION') score += 12;
      if (professional) score += 10;
      if (goal >= 150) score += 8;
      if (daysUntil <= 14) score += 6;
      return score;
    }
    default: {
      const exhaustive: never = channel;
      throw new Error(`Unsupported channel: ${String(exhaustive)}`);
    }
  }
}

function lowerFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function withIndefiniteArticle(phrase: string): string {
  const trimmed = phrase.trim();
  if (!trimmed) return trimmed;
  const article = /^[aeiou]/i.test(trimmed) || /^ms\b/i.test(trimmed) ? 'an' : 'a';
  return `${article} ${trimmed}`;
}

function truncateSentences(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  const shortened = truncateText(trimmed, maxLength);
  return /[.!?]$/.test(shortened) ? shortened : `${shortened}…`;
}

function buildName(channel: Channel, programName: string, eventLabel: string): string {
  const suffix: Record<Channel, string> = {
    META_ADS: 'Meta Prospecting',
    LINKEDIN_ADS: 'LinkedIn Professional Targeting',
    GOOGLE_SEARCH_ADS: 'Google Search Capture',
    RETARGETING: 'Retargeting Warm-Up',
    ORGANIC_SOCIAL: 'Organic Community Post',
    EMAIL_CAMPAIGN: 'Email Invitation Series',
  };
  return `${programName} ${eventLabel} — ${suffix[channel]}`;
}

function buildTargetAudience(
  channel: Channel,
  brief: RecommendationEngineBrief,
  programName: string,
  eventLower: string,
): string {
  const audience = truncateText(brief.targetAudience, 150);
  switch (channel) {
    case 'META_ADS':
      return truncateText(`Broad prospecting — ${audience}`, 240);
    case 'LINKEDIN_ADS':
      return truncateText(`Professionals on LinkedIn — ${audience}`, 240);
    case 'GOOGLE_SEARCH_ADS':
      return `High-intent search — people actively researching ${programName} and ${eventLower} options`;
    case 'RETARGETING':
      return truncateText(
        `Warm retargeting — recent site visitors and engaged profiles matching: ${audience}`,
        240,
      );
    case 'ORGANIC_SOCIAL':
      return truncateText(`Existing community — current followers plus ${audience}`, 240);
    case 'EMAIL_CAMPAIGN':
      return `Opted-in prospects — prior inquiries and event registrants interested in the ${programName}`;
    default: {
      const exhaustive: never = channel;
      throw new Error(`Unsupported channel: ${String(exhaustive)}`);
    }
  }
}

function buildRationale(
  channel: Channel,
  brief: RecommendationEngineBrief,
  details: {
    allocatedBudgetCents: number;
    costPerRegistrationCents: number;
    estimatedRegistrations: number;
  },
): string {
  const program = PROGRAM_PROFILES[brief.program];
  const event = EVENT_PROFILES[brief.eventType];
  const audienceShort = truncateSentences(
    lowerFirst(truncateText(brief.targetAudience, 80)),
    90,
  ).replace(/[.;,…]+$/, '');
  const alloc = formatCentsAsUsd(details.allocatedBudgetCents);
  const cpr = formatCentsAsUsd(details.costPerRegistrationCents);
  const est = details.estimatedRegistrations;
  const goal = brief.registrationGoal;
  const timing = timingSentence(daysUntilEvent(brief.eventDate));

  switch (channel) {
    case 'META_ADS':
      return `Meta Ads is a strong fit for building awareness of the ${program.name} ${event.lower} among ${audienceShort}. Broad paid social targeting reaches prospective students earlier in their research, before they start searching for specific programs. At the ${cpr} planning assumption, ${alloc} projects about ${est} registrations toward your ${goal}-registration goal. ${timing}`;
    case 'LINKEDIN_ADS':
      return `LinkedIn Ads targets professionals by role, seniority and industry, which suits ${withIndefiniteArticle(`${program.name} ${event.lower}`)} aimed at ${audienceShort}. It is the most precise channel for reaching working professionals, though its ${cpr} cost-per-registration assumption is the highest in the mix. ${alloc} projects about ${est} registrations. ${timing}`;
    case 'GOOGLE_SEARCH_ADS':
      return `Google Search Ads capture existing demand from people actively researching ${program.name} programs and ${event.lower}s. Search intent sits farther down the funnel than social, making it a dependable core for ${event.focus}. At the ${cpr} planning assumption, ${alloc} projects about ${est} registrations toward your ${goal} goal. ${timing}`;
    case 'RETARGETING':
      return `Retargeting re-engages people who already visited the Connected University site or engaged with earlier ads, instead of paying to reach entirely new audiences. Because the audience is already warm, its ${cpr} planning assumption is the lowest among paid channels. ${alloc} projects about ${est} registrations toward the ${goal} goal. ${timing}`;
    case 'ORGANIC_SOCIAL':
      return `Organic social keeps the ${program.name} ${event.lower} visible to existing followers and the wider Connected University community at no paid media cost. It works best alongside a paid channel that brings new visitors, amplifying the event through shareable posts. The documented non-paid reach model estimates about ${est} registrations.`;
    case 'EMAIL_CAMPAIGN':
      return `Email reaches opted-in prospects and prior inquiries who already know the ${program.name}, so it complements acquisition channels instead of competing with them. The ${cpr} per-registration figure is an illustrative operations cost, not media spend. At ${alloc}, email projects about ${est} registrations toward the ${goal} goal. ${timing}`;
    default: {
      const exhaustive: never = channel;
      throw new Error(`Unsupported channel: ${String(exhaustive)}`);
    }
  }
}

/**
 * Generates 4–6 contextual recommendations. The number depends on the available
 * paid budget (smaller budgets focus on fewer channels), the channel mix depends
 * on event type, program, audience and timing, and suggested allocations always
 * sum exactly to the available paid budget.
 */
export function buildRecommendations(
  brief: RecommendationEngineBrief,
  assumptions: PlanningAssumptions,
): RecommendationDraft[] {
  const daysUntil = daysUntilEvent(brief.eventDate);
  const count = recommendationCount(brief.paidBudgetCents);
  const ranked = [...CHANNELS]
    .map((channel, index) => ({ channel, index, score: scoreChannel(channel, brief, daysUntil) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, count)
    .map((entry) => entry.channel)
    .sort((a, b) => CHANNELS.indexOf(a) - CHANNELS.indexOf(b));

  const allocations = allocateChannelBudgets(brief.paidBudgetCents, ranked);
  const program = PROGRAM_PROFILES[brief.program];
  const event = EVENT_PROFILES[brief.eventType];

  return ranked.map((channel, sortOrder) => {
    const costPerRegistrationCents = isPaidChannel(channel)
      ? assumptions.paidChannels[channel].costPerRegistrationCents
      : 0;
    const allocatedBudgetCents = isPaidChannel(channel) ? allocations[channel] : 0;
    const estimatedRegistrations = estimateRegistrations(
      channel,
      allocatedBudgetCents,
      costPerRegistrationCents,
      assumptions.organic.estimatedRegistrations,
    );
    return {
      channel,
      name: buildName(channel, program.name, event.label),
      targetAudience: buildTargetAudience(channel, brief, program.name, event.lower),
      rationale: buildRationale(channel, brief, {
        allocatedBudgetCents,
        costPerRegistrationCents,
        estimatedRegistrations,
      }),
      suggestedBudgetCents: allocatedBudgetCents,
      allocatedBudgetCents,
      costPerRegistrationCents,
      estimatedRegistrations,
      isSelected: true,
      sortOrder,
    };
  });
}
