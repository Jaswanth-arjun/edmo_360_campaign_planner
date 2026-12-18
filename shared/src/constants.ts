/**
 * Shared domain constants used by the API, the web client and the test suites.
 * Keeping them in one place prevents labels, limits and workflow names drifting apart.
 */

export const ROLES = ['MARKETING', 'ADMISSIONS_ADVISOR'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  MARKETING: 'Marketing',
  ADMISSIONS_ADVISOR: 'Admissions Advisor',
};

export const EVENT_TYPES = [
  'WEBINAR',
  'VIRTUAL_OPEN_HOUSE',
  'INFORMATION_SESSION',
  'PROGRAM_INTRODUCTION',
  'ADMISSIONS_EVENT',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  WEBINAR: 'Webinar',
  VIRTUAL_OPEN_HOUSE: 'Virtual Open House',
  INFORMATION_SESSION: 'Information Session',
  PROGRAM_INTRODUCTION: 'Program Introduction',
  ADMISSIONS_EVENT: 'Admissions Event',
};

export const EVENT_TYPE_DESCRIPTIONS: Record<EventType, string> = {
  WEBINAR: 'A live online presentation with a Q&A for prospective students.',
  VIRTUAL_OPEN_HOUSE: 'An interactive online tour of the program, faculty and student support.',
  INFORMATION_SESSION: 'A focused session on curriculum, admissions and next steps.',
  PROGRAM_INTRODUCTION: 'An overview session introducing the program to new prospects.',
  ADMISSIONS_EVENT: 'An event centered on the application process and admissions guidance.',
};

export const PROGRAMS = [
  'ONLINE_MBA',
  'MS_COMPUTER_SCIENCE',
  'MS_DATA_SCIENCE',
  'BUSINESS_ANALYTICS',
] as const;
export type Program = (typeof PROGRAMS)[number];

export const PROGRAM_LABELS: Record<Program, string> = {
  ONLINE_MBA: 'Online MBA',
  MS_COMPUTER_SCIENCE: 'MS in Computer Science',
  MS_DATA_SCIENCE: 'MS in Data Science',
  BUSINESS_ANALYTICS: 'MS in Business Analytics',
};

export const CHANNELS = [
  'META_ADS',
  'LINKEDIN_ADS',
  'GOOGLE_SEARCH_ADS',
  'RETARGETING',
  'ORGANIC_SOCIAL',
  'EMAIL_CAMPAIGN',
] as const;
export type Channel = (typeof CHANNELS)[number];

export const CHANNEL_LABELS: Record<Channel, string> = {
  META_ADS: 'Meta Ads',
  LINKEDIN_ADS: 'LinkedIn Ads',
  GOOGLE_SEARCH_ADS: 'Google Search Ads',
  RETARGETING: 'Retargeting',
  ORGANIC_SOCIAL: 'Organic Social',
  EMAIL_CAMPAIGN: 'Email Campaign',
};

export const CHANNEL_SHORT_LABELS: Record<Channel, string> = {
  META_ADS: 'Meta',
  LINKEDIN_ADS: 'LinkedIn',
  GOOGLE_SEARCH_ADS: 'Google Search',
  RETARGETING: 'Retargeting',
  ORGANIC_SOCIAL: 'Organic Social',
  EMAIL_CAMPAIGN: 'Email',
};

export const PAID_CHANNELS = [
  'META_ADS',
  'LINKEDIN_ADS',
  'GOOGLE_SEARCH_ADS',
  'RETARGETING',
  'EMAIL_CAMPAIGN',
] as const;
export type PaidChannel = (typeof PAID_CHANNELS)[number];

export function isPaidChannel(channel: Channel): channel is PaidChannel {
  return channel !== 'ORGANIC_SOCIAL';
}

export const CAMPAIGN_STATUSES = [
  'DRAFT',
  'PLAN_APPROVED',
  'IN_REVIEW',
  'READY_TO_LAUNCH',
  'LAUNCHED',
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  DRAFT: 'Draft',
  PLAN_APPROVED: 'Plan approved',
  IN_REVIEW: 'In review',
  READY_TO_LAUNCH: 'Ready to launch',
  LAUNCHED: 'Launched (simulated)',
};

export const ASSET_TYPES = ['AD_COPY', 'LANDING_PAGE', 'REGISTRATION_FORM'] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  AD_COPY: 'Ad copy',
  LANDING_PAGE: 'Landing page',
  REGISTRATION_FORM: 'Registration form',
};

export const ASSET_STATUSES = ['DRAFT', 'APPROVED'] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_SOURCES = ['TEMPLATE', 'LLM', 'MANUAL'] as const;
export type AssetSource = (typeof ASSET_SOURCES)[number];

export const ASSET_SOURCE_LABELS: Record<AssetSource, string> = {
  TEMPLATE: 'Template generator',
  LLM: 'LLM provider',
  MANUAL: 'Manual edit',
};

export const ASSET_VERSION_CHANGE_LABELS = {
  GENERATED: 'Generated',
  EDITED: 'Edited',
  REGENERATED: 'Regenerated',
} as const;
export type AssetVersionChange = keyof typeof ASSET_VERSION_CHANGE_LABELS;

/** Google Search Ads policy limits (hard approval gates). */
export const GOOGLE_HEADLINE_MAX_CHARS = 30;
export const GOOGLE_DESCRIPTION_MAX_CHARS = 90;
export const GOOGLE_MAX_HEADLINES = 5;
export const GOOGLE_MAX_DESCRIPTIONS = 4;

/** Supported registration form field keys. */
export const FORM_FIELD_KEYS = ['fullName', 'email', 'phone', 'programInterest'] as const;
export type FormFieldKey = (typeof FORM_FIELD_KEYS)[number];

export const AUDIT_ACTIONS = [
  'CAMPAIGN_CREATED',
  'BRIEF_UPDATED',
  'RECOMMENDATIONS_GENERATED',
  'CAMPAIGN_SELECTED',
  'CAMPAIGN_DESELECTED',
  'BUDGET_UPDATED',
  'PLAN_APPROVED',
  'ASSET_GENERATED',
  'ASSET_EDITED',
  'ASSET_REGENERATED',
  'ASSET_APPROVED',
  'ASSET_APPROVAL_BLOCKED',
  'LAUNCH_INITIATED',
  'CAMPAIGN_LAUNCHED',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CAMPAIGN_CREATED: 'Campaign created',
  BRIEF_UPDATED: 'Brief edited',
  RECOMMENDATIONS_GENERATED: 'Recommendations generated',
  CAMPAIGN_SELECTED: 'Campaign selected',
  CAMPAIGN_DESELECTED: 'Campaign deselected',
  BUDGET_UPDATED: 'Budget edited',
  PLAN_APPROVED: 'Plan approved',
  ASSET_GENERATED: 'Asset generated',
  ASSET_EDITED: 'Asset edited',
  ASSET_REGENERATED: 'Asset regenerated',
  ASSET_APPROVED: 'Asset approved',
  ASSET_APPROVAL_BLOCKED: 'Approval blocked',
  LAUNCH_INITIATED: 'Launch initiated',
  CAMPAIGN_LAUNCHED: 'Campaign launched (simulated)',
};

/** Validation budgets for the event brief. */
export const BRIEF_LIMITS = {
  eventTitleMin: 4,
  eventTitleMax: 120,
  targetAudienceMin: 10,
  targetAudienceMax: 400,
  registrationGoalMin: 1,
  registrationGoalMax: 100000,
  budgetMaxDollars: 1000000,
} as const;

export const GENERATION_PROVIDERS = ['template', 'llm'] as const;
export type GenerationProviderName = (typeof GENERATION_PROVIDERS)[number];

export const SESSION_COOKIE_NAME = 'edmo_session';
