import type {
  AdCopyByChannel,
  AssetSource,
  AssetType,
  Channel,
  EventType,
  GenerationProviderName,
  LandingPageContent,
  Program,
  RegistrationFormContent,
} from '../../../../../shared/src';

export interface GenerationBrief {
  campaignTitle: string;
  eventType: EventType;
  program: Program;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudgetCents: number;
}

export interface GenerateAdCopyInput {
  brief: GenerationBrief;
  channel: Channel;
}

export interface GenerateAssetInput {
  brief: GenerationBrief;
}

export interface GeneratedContentMap {
  adCopy: AdCopyByChannel[Channel];
  landingPage: LandingPageContent;
  registrationForm: RegistrationFormContent;
}

export interface GeneratedText<T = unknown> {
  content: T;
  source: AssetSource;
  provider: GenerationProviderName;
  /** Populated when an LLM attempt failed and the template generator was used. */
  fallbackReason?: string;
  model?: string | null;
}

/**
 * The single generation interface required by the assignment. Both the offline
 * TemplateGenerator and the optional LLMGenerator implement it, so the asset
 * service never depends on a specific content provider.
 */
export interface TextGenerator {
  readonly provider: GenerationProviderName;
  generateAdCopy(input: GenerateAdCopyInput): Promise<GeneratedText<GeneratedContentMap['adCopy']>>;
  generateLandingPage(
    input: GenerateAssetInput,
  ): Promise<GeneratedText<GeneratedContentMap['landingPage']>>;
  generateRegistrationForm(
    input: GenerateAssetInput,
  ): Promise<GeneratedText<GeneratedContentMap['registrationForm']>>;
}

export interface GeneratorConfig {
  provider: GenerationProviderName;
  llmApiKey: string;
  llmModel: string;
  llmBaseUrl: string;
  llmTimeoutMs?: number;
  fallbackToTemplate: boolean;
}

export interface AssetTypeChannel {
  type: AssetType;
  channel: Channel | null;
}
