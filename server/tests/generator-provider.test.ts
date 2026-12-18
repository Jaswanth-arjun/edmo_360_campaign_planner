import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ContentGeneratorService,
  GenerationUnavailableError,
} from '../src/modules/assets/generator';
import type { GeneratorConfig, GenerationBrief } from '../src/modules/assets/generator/types';

const brief: GenerationBrief = {
  campaignTitle: 'Online MBA Admissions Webinar',
  eventType: 'WEBINAR',
  program: 'ONLINE_MBA',
  eventTitle: 'Online MBA Admissions Webinar',
  eventDate: '2027-02-18',
  eventTime: '18:00',
  targetAudience: 'Working professionals considering a part-time MBA',
  registrationGoal: 150,
  paidBudgetCents: 400000,
};

function llmConfig(overrides: Partial<GeneratorConfig> = {}): GeneratorConfig {
  return {
    provider: 'llm',
    llmApiKey: 'test-secret-key-do-not-log',
    llmModel: 'test-model-1',
    llmBaseUrl: 'https://llm.example.test/v1',
    fallbackToTemplate: true,
    ...overrides,
  };
}

function llmResponse(content: unknown, status = 200) {
  return new Response(
    JSON.stringify({
      choices: [
        { message: { content: typeof content === 'string' ? content : JSON.stringify(content) } },
      ],
    }),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

const validMetaCopy = {
  primaryText: 'Join our Online MBA Admissions Webinar to meet faculty and ask questions.',
  headline: 'Online MBA Webinar',
  description: 'Meet faculty and explore the Online MBA curriculum.',
  callToAction: 'Register now',
};

const prohibitedMetaCopy = {
  primaryText:
    'Attend once and get guaranteed admission to the Online MBA. Employment is guaranteed too.',
  headline: 'Guaranteed Admission',
  description: 'A guaranteed job awaits every graduate.',
  callToAction: 'Claim your seat',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('generation provider abstraction', () => {
  it('uses the offline template generator when provider=template and never touches the network', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const service = new ContentGeneratorService({
      provider: 'template',
      llmApiKey: '',
      llmModel: '',
      llmBaseUrl: '',
      fallbackToTemplate: true,
    });
    const outcome = await service.generateAdCopy(brief, 'META_ADS');
    expect(outcome.source).toBe('TEMPLATE');
    expect(outcome.provider).toBe('template');
    const metaCopy = outcome.content as import('../../shared/src').MetaAdCopy;
    expect(metaCopy.primaryText).toContain('Online MBA');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(service.providerInfo.llmReady).toBe(false);
  });

  it('returns validated LLM output with the LLM source when the provider succeeds', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(llmResponse(validMetaCopy));
    vi.stubGlobal('fetch', fetchSpy);
    const service = new ContentGeneratorService(llmConfig());
    const outcome = await service.generateAdCopy(brief, 'META_ADS');

    expect(outcome.source).toBe('LLM');
    expect(outcome.provider).toBe('llm');
    expect(outcome.model).toBe('test-model-1');
    expect(outcome.fallbackReason).toBeUndefined();
    expect(outcome.content).toEqual(validMetaCopy);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://llm.example.test/v1/chat/completions');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-secret-key-do-not-log');
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe('test-model-1');
    expect(body.response_format).toEqual({ type: 'json_object' });
    // The API key is only sent in the Authorization header, never in the prompt.
    expect(JSON.stringify(body.messages)).not.toContain('test-secret-key-do-not-log');
    expect(body.messages[0].content).toMatch(/Never promise or imply guaranteed admission/i);
  });

  it('validates LLM output with the shared engine and falls back to the template when it breaks rules', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(llmResponse(prohibitedMetaCopy)));
    const service = new ContentGeneratorService(llmConfig());
    const outcome = await service.generateAdCopy(brief, 'META_ADS');

    expect(outcome.source).toBe('TEMPLATE');
    expect(outcome.fallbackReason).toMatch(/failed validation/i);
    expect(outcome.content).not.toEqual(prohibitedMetaCopy);
    const serialized = JSON.stringify(outcome.content).toLowerCase();
    expect(serialized).not.toContain('guaranteed admission');
    expect(serialized).not.toContain('guaranteed job');
  });

  it('retries transient provider errors (503 high demand) and succeeds on a later attempt', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(
        llmResponse({ error: { code: 503, message: 'This model is currently busy.' } }, 503),
      )
      .mockResolvedValueOnce(llmResponse(validMetaCopy));
    vi.stubGlobal('fetch', fetchSpy);
    const service = new ContentGeneratorService(llmConfig());
    const outcome = await service.generateAdCopy(brief, 'META_ADS');

    expect(outcome.source).toBe('LLM');
    expect(outcome.content).toEqual(validMetaCopy);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('falls back to the template when the LLM request fails or returns malformed JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED')));
    const networkService = new ContentGeneratorService(llmConfig());
    const networkOutcome = await networkService.generateLandingPage(brief);
    expect(networkOutcome.source).toBe('TEMPLATE');
    expect(networkOutcome.fallbackReason).toMatch(/Could not reach the LLM provider/i);
    expect(networkOutcome.content.heroHeadline.length).toBeGreaterThan(0);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(llmResponse('this is not json')));
    const malformedService = new ContentGeneratorService(llmConfig());
    const malformedOutcome = await malformedService.generateRegistrationForm(brief);
    expect(malformedOutcome.source).toBe('TEMPLATE');
    expect(malformedOutcome.fallbackReason).toMatch(/not valid JSON/i);
    expect(malformedOutcome.content.emailConsent?.required).toBe(true);
  });

  it('accepts fenced JSON from the provider and validates Google ad length limits', async () => {
    const longGoogle = {
      headlines: [
        'This headline is definitely far too long for Google',
        'Online MBA Webinar',
        'Register today',
      ],
      descriptions: ['Meet faculty and explore the Online MBA curriculum.', 'Ask questions live.'],
      finalUrl: 'https://events.example.edu/online-mba-webinar',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(llmResponse('```json\n' + JSON.stringify(longGoogle) + '\n```')),
    );
    const service = new ContentGeneratorService(llmConfig());
    const outcome = await service.generateAdCopy(brief, 'GOOGLE_SEARCH_ADS');
    expect(outcome.source).toBe('TEMPLATE');
    expect(outcome.fallbackReason).toMatch(/failed validation/i);

    const validGoogle = {
      headlines: ['Online MBA Webinar', 'Meet Faculty Live', 'Register Free Today'],
      descriptions: [
        'Join our Online MBA webinar to meet faculty and ask admissions questions live.',
        'Free session for working professionals. Register now to save your seat.',
      ],
      finalUrl: 'https://events.example.edu/online-mba-webinar',
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(llmResponse(validGoogle)));
    const validService = new ContentGeneratorService(llmConfig());
    const validOutcome = await validService.generateAdCopy(brief, 'GOOGLE_SEARCH_ADS');
    expect(validOutcome.source).toBe('LLM');
    expect(validOutcome.content).toEqual(validGoogle);
  });

  it('throws GenerationUnavailableError instead of falling back when fallback is disabled', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(llmResponse(prohibitedMetaCopy)));
    const service = new ContentGeneratorService(llmConfig({ fallbackToTemplate: false }));
    await expect(service.generateAdCopy(brief, 'META_ADS')).rejects.toBeInstanceOf(
      GenerationUnavailableError,
    );
  });

  it('reports provider configuration honestly without leaking secrets', () => {
    const llm = new ContentGeneratorService(llmConfig());
    expect(llm.providerInfo).toEqual({
      configuredProvider: 'llm',
      llmReady: true,
      model: 'test-model-1',
      fallbackToTemplate: true,
    });
    expect(JSON.stringify(llm.providerInfo)).not.toContain('test-secret-key');

    const misconfigured = new ContentGeneratorService(llmConfig({ llmApiKey: '' }));
    expect(misconfigured.providerInfo.llmReady).toBe(false);
  });
});
