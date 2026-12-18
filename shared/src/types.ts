import type {
  AssetSource,
  AssetStatus,
  AssetType,
  AssetVersionChange,
  AuditAction,
  CampaignStatus,
  Channel,
  EventType,
  FormFieldKey,
  Program,
  Role,
} from './constants';

/* ------------------------------------------------------------------ */
/* Asset content shapes                                                */
/* ------------------------------------------------------------------ */

export interface MetaAdCopy {
  primaryText: string;
  headline: string;
  description: string;
  callToAction: string;
}

export interface LinkedInAdCopy {
  introText: string;
  headline: string;
  description: string;
  callToAction: string;
}

export interface GoogleSearchAdCopy {
  headlines: string[];
  descriptions: string[];
  finalUrl: string;
}

export interface RetargetingAdCopy {
  headline: string;
  supportingMessage: string;
  callToAction: string;
}

export interface OrganicSocialAdCopy {
  caption: string;
  headline: string;
  callToAction: string;
}

export interface EmailAdCopy {
  subject: string;
  previewText: string;
  body: string;
}

export interface AdCopyByChannel {
  META_ADS: MetaAdCopy;
  LINKEDIN_ADS: LinkedInAdCopy;
  GOOGLE_SEARCH_ADS: GoogleSearchAdCopy;
  RETARGETING: RetargetingAdCopy;
  ORGANIC_SOCIAL: OrganicSocialAdCopy;
  EMAIL_CAMPAIGN: EmailAdCopy;
}

export type AdCopyContent = AdCopyByChannel[Channel];

export interface LandingPageContent {
  heroHeadline: string;
  heroSubheadline: string;
  eventDescription: string;
  programInfo: {
    name: string;
    overview: string;
    highlights: string[];
  };
  dateTimeInfo: {
    date: string;
    time: string;
  };
  benefits: string[];
  keyInformation: Array<{ label: string; value: string }>;
  callToAction: {
    label: string;
    supportingText: string;
  };
}

export interface RegistrationFormField {
  key: FormFieldKey;
  label: string;
  type: 'text' | 'email' | 'tel' | 'select';
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export interface EmailConsentField {
  label: string;
  required: boolean;
}

export interface RegistrationFormContent {
  title: string;
  description: string;
  submitLabel: string;
  fields: RegistrationFormField[];
  /** `null` means the form is missing the mandatory email consent field. */
  emailConsent: EmailConsentField | null;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

export type ValidationSeverity = 'ERROR' | 'WARNING';

export interface ValidationIssue {
  code: string;
  /** Dot/bracket path into the asset content, e.g. `headlines[1]`. */
  field: string;
  message: string;
  severity: ValidationSeverity;
}

export interface ValidationResult {
  passed: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  checkedAt: string;
}

/* ------------------------------------------------------------------ */
/* Planning                                                            */
/* ------------------------------------------------------------------ */

export interface OrganicAssumption {
  assumedReach: number;
  clickThroughRatePct: number;
  registrationRatePct: number;
  /** Result of the documented organic estimation model. */
  estimatedRegistrations: number;
  description: string;
}

export interface PlanningAssumptions {
  currency: 'USD';
  rounding: 'floor';
  paidChannels: Record<
    Exclude<Channel, 'ORGANIC_SOCIAL'>,
    { label: string; costPerRegistrationCents: number; description: string }
  >;
  organic: OrganicAssumption;
  disclaimer: string;
}

export interface PlanningSummary {
  totalBudgetCents: number;
  selectedBudgetCents: number;
  remainingBudgetCents: number;
  selectedCount: number;
  estimatedRegistrations: number;
  registrationGoal: number;
  /** Uncapped percentage of goal (can exceed 100). Rounded to the nearest whole number. */
  goalProgressPct: number;
  meetsGoal: boolean;
}

/* ------------------------------------------------------------------ */
/* API DTOs                                                            */
/* ------------------------------------------------------------------ */

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface SessionDto {
  user: UserDto;
  expiresAt: string;
}

export interface BriefDto {
  id: string;
  campaignId: string;
  eventType: EventType;
  program: Program;
  eventTitle: string;
  /** Timezone-free calendar date, `YYYY-MM-DD`. */
  eventDate: string;
  /** 24-hour local event time, `HH:mm`. */
  eventTime: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudgetCents: number;
  createdAt: string;
  updatedAt: string;
}

export interface RecommendationDto {
  id: string;
  campaignId: string;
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
  launchedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlanDto {
  id: string;
  approvedAt: string;
  approvedBy: { id: string; name: string } | null;
  totalAllocatedCents: number;
  estimatedRegistrations: number;
  registrationGoal: number;
}

export interface AssetVersionDto {
  id: string;
  version: number;
  changeType: AssetVersionChange;
  source: AssetSource;
  changeNote: string | null;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  validationPassed: boolean | null;
  /** Full content snapshot of this version (only included on the versions endpoint). */
  content?: unknown;
}

export interface AssetDto {
  id: string;
  campaignId: string;
  recommendationId: string | null;
  type: AssetType;
  channel: Channel | null;
  title: string;
  content: unknown;
  status: AssetStatus;
  version: number;
  validation: ValidationResult | null;
  validatedAt: string | null;
  approvedAt: string | null;
  approvedBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  versions: AssetVersionDto[];
}

export interface StudioAssetDto extends AssetDto {
  campaign: { id: string; title: string; status: CampaignStatus };
  recommendationName: string | null;
}

export interface PendingAssetRef {
  id: string;
  title: string;
  type: AssetType;
  channel: Channel | null;
}

export interface LaunchReadinessDto {
  ready: boolean;
  planApproved: boolean;
  assetsGenerated: boolean;
  requiredAssetCount: number;
  approvedAssetCount: number;
  pendingAssets: PendingAssetRef[];
  failedValidation: PendingAssetRef[];
  blockers: string[];
}

export interface LaunchedChannelDto {
  recommendationId: string;
  channel: Channel;
  name: string;
  allocatedBudgetCents: number;
  estimatedRegistrations: number;
  adCopyAssetId: string;
  adCopyVersion: number;
}

export interface LaunchDto {
  id: string;
  simulated: true;
  launchedAt: string;
  launchedBy: { id: string; name: string } | null;
  channels: LaunchedChannelDto[];
  totalAllocatedCents: number;
  estimatedRegistrations: number;
}

export interface CampaignSummaryDto {
  id: string;
  title: string;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  brief: BriefDto;
  selectedCount: number;
  estimatedRegistrations: number;
  goalProgressPct: number;
  planApprovedAt: string | null;
  launchedAt: string | null;
  assetCounts: { total: number; approved: number };
}

export interface CampaignDto extends CampaignSummaryDto {
  createdBy: { id: string; name: string } | null;
  recommendations: RecommendationDto[];
  planningSummary: PlanningSummary;
  plan: PlanDto | null;
  assets: AssetDto[];
  launch: LaunchDto | null;
  readiness: LaunchReadinessDto;
  readinessUpdatedAt: string;
}

export interface AuditLogDto {
  id: string;
  action: AuditAction;
  user: { id: string; name: string; role: Role } | null;
  userRole: Role | null;
  campaign: { id: string; title: string } | null;
  entityType: string | null;
  entityId: string | null;
  details: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface DashboardStatsDto {
  counts: {
    total: number;
    draft: number;
    /** Campaigns whose plan is approved and that have not been launched yet. */
    approved: number;
    launched: number;
  };
  breakdown: {
    draft: number;
    planApproved: number;
    inReview: number;
    readyToLaunch: number;
    launched: number;
  };
  recentCampaigns: CampaignSummaryDto[];
  recentActivity: AuditLogDto[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Array<{ path: string; message: string }>;
  };
}

export interface ApiSuccessBody<T> {
  data: T;
}
