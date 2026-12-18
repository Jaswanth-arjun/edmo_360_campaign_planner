import { env } from './config/env';
import { createApp } from './app';
import { prisma } from './lib/prisma';

const app = createApp();
const server = app.listen(env.port, () => {
  console.log(
    `EDMO 360 API listening on http://localhost:${env.port} (${env.nodeEnv}, generation provider: ${env.generation.provider})`,
  );
  if (
    env.generation.provider === 'llm' &&
    (!env.generation.llmApiKey || !env.generation.llmModel)
  ) {
    console.warn(
      '[api] GENERATION_PROVIDER=llm but LLM_API_KEY / LLM_MODEL are not fully configured. ' +
        (env.generation.fallbackToTemplate
          ? 'Requests will fall back to the offline template generator.'
          : 'Asset generation requests will fail until the provider is configured.'),
    );
  }
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[api] ${signal} received — shutting down gracefully.`);
  server.close(() => {
    prisma
      .$disconnect()
      .catch(() => undefined)
      .finally(() => process.exit(0));
  });
  // Force-exit if connections do not drain within 10 seconds.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
