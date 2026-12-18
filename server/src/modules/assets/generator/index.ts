import type { AssetType, Channel } from '../../../../../shared/src';
import { validateAssetContent } from '../../../../../shared/src';
import { LLMGenerator, LlmGenerationError } from './LLMGenerator';
import { TemplateGenerator } from './TemplateGenerator';
import type {
  GenerateAdCopyInput,
  GenerateAssetInput,
  GeneratedContentMap,
  GeneratedText,
  GeneratorConfig,
} from './types';

export class GenerationUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GenerationUnavailableError';
  }
}

export interface GenerationOutcome<T = unknown> extends GeneratedText<T> {
  fallbackReason?: string;
}

/**
 * Orchestrates the configured TextGenerator implementation. When the optional
 * LLM provider is enabled, its output is validated with the same shared engine
 * as template output. Invalid or unreachable LLM output falls back to the
 * offline TemplateGenerator (unless fallback is disabled).
 */
export class ContentGeneratorService {
  private readonly config: GeneratorConfig;
  private readonly template = new TemplateGenerator();
  private readonly llm: LLMGenerator | null;

  constructor(config: GeneratorConfig) {
    this.config = config;
    this.llm =
      config.provider === 'llm' && config.llmApiKey && config.llmModel
        ? new LLMGenerator({
            apiKey: config.llmApiKey,
            model: config.llmModel,
            baseUrl: config.llmBaseUrl,
            timeoutMs: config.llmTimeoutMs,
          })
        : null;
  }

  get providerInfo() {
    return {
      configuredProvider: this.config.provider,
      llmReady: this.llm !== null,
      model: this.config.provider === 'llm' ? this.config.llmModel || null : null,
      fallbackToTemplate: this.config.fallbackToTemplate,
    };
  }

  async generateAdCopy(
    brief: GenerateAdCopyInput['brief'],
    channel: Channel,
  ): Promise<GenerationOutcome<GeneratedContentMap['adCopy']>> {
    return this.run(
      'AD_COPY',
      channel,
      () => this.template.generateAdCopy({ brief, channel }),
      () =>
        this.llm
          ? this.llm.generateAdCopy({ brief, channel })
          : Promise.reject(new LlmGenerationError('LLM provider is not configured.')),
    );
  }

  async generateLandingPage(
    brief: GenerateAssetInput['brief'],
  ): Promise<GenerationOutcome<GeneratedContentMap['landingPage']>> {
    return this.run(
      'LANDING_PAGE',
      null,
      () => this.template.generateLandingPage({ brief }),
      () =>
        this.llm
          ? this.llm.generateLandingPage({ brief })
          : Promise.reject(new LlmGenerationError('LLM provider is not configured.')),
    );
  }

  async generateRegistrationForm(
    brief: GenerateAssetInput['brief'],
  ): Promise<GenerationOutcome<GeneratedContentMap['registrationForm']>> {
    return this.run(
      'REGISTRATION_FORM',
      null,
      () => this.template.generateRegistrationForm({ brief }),
      () =>
        this.llm
          ? this.llm.generateRegistrationForm({ brief })
          : Promise.reject(new LlmGenerationError('LLM provider is not configured.')),
    );
  }

  private async run<T>(
    type: AssetType,
    channel: Channel | null,
    templateCall: () => Promise<GeneratedText<T>>,
    llmCall: () => Promise<GeneratedText<T>>,
  ): Promise<GenerationOutcome<T>> {
    if (this.config.provider !== 'llm') {
      return templateCall();
    }

    // Transient provider failures (503 high demand, 429, dropped connections)
    // are retried before falling back to the offline generator.
    const maxAttempts = 3;
    const retryDelayMs = 800;
    let lastReason = 'Unknown LLM error';
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const result = await llmCall();
        const validation = validateAssetContent(type, channel, result.content);
        if (!validation.passed) {
          const firstError = validation.errors[0]?.message ?? 'content failed validation';
          throw new LlmGenerationError(`LLM output failed validation: ${firstError}`);
        }
        return { ...result, model: result.model ?? this.config.llmModel };
      } catch (error) {
        lastReason = error instanceof Error ? error.message : 'Unknown LLM error';
        const retryable = error instanceof LlmGenerationError && error.retryable;
        if (!retryable || attempt === maxAttempts) break;
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      }
    }
    if (!this.config.fallbackToTemplate) {
      throw new GenerationUnavailableError(lastReason);
    }
    const fallback = await templateCall();
    return { ...fallback, fallbackReason: lastReason };
  }
}
