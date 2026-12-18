import { env } from './config/env';
import { planningAssumptions } from './config/planning';
import { ContentGeneratorService } from './modules/assets/generator';
import { AssetService } from './modules/assets/asset.service';

/**
 * Composition root for stateful singletons. env is imported before anything
 * reads configuration so dotenv has populated process.env first.
 */
export const contentGeneratorService = new ContentGeneratorService({
  provider: env.generation.provider,
  llmApiKey: env.generation.llmApiKey,
  llmModel: env.generation.llmModel,
  llmBaseUrl: env.generation.llmBaseUrl,
  llmTimeoutMs: env.generation.llmTimeoutMs,
  fallbackToTemplate: env.generation.fallbackToTemplate,
});

export const assetService = new AssetService(contentGeneratorService, planningAssumptions);
