import type { Channel } from '../../../../../shared/src';
import {
  CHANNEL_LABELS,
  PROGRAM_LABELS,
  EVENT_TYPE_LABELS,
  PROGRAMS,
} from '../../../../../shared/src';
import { formatDateLong, formatTimeLabel } from './catalog';
import type {
  GenerateAdCopyInput,
  GenerateAssetInput,
  GeneratedContentMap,
  GeneratedText,
  GenerationBrief,
  TextGenerator,
} from './types';

export class LlmGenerationError extends Error {
  /** True for transient failures (network errors, 429, 5xx) that are worth retrying. */
  readonly retryable: boolean;

  constructor(message: string, retryable = false) {
    super(message);
    this.name = 'LlmGenerationError';
    this.retryable = retryable;
  }
}

export interface LlmGeneratorConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs?: number;
}

const SYSTEM_PROMPT = `You are a senior higher-education marketing copywriter for Connected University (a fictional university).
You write clear, specific, honest campaign copy that helps prospective graduate students decide whether to attend an event.
Hard rules:
- Never promise or imply guaranteed admission, guaranteed employment, guaranteed outcomes, 100% placement, or a guaranteed scholarship/visa/degree.
- Do not invent statistics, rankings, salaries, tuition figures, or accreditation claims.
- Use only the details provided in the brief. Keep copy free of placeholder brackets.
- Respond with a single valid JSON object and nothing else (no markdown fences, no commentary).`;

function briefLines(brief: GenerationBrief): string {
  return [
    `Institution: Connected University (fictional)`,
    `Event type: ${EVENT_TYPE_LABELS[brief.eventType]}`,
    `Program: ${PROGRAM_LABELS[brief.program]}`,
    `Event title: ${brief.eventTitle}`,
    `Event date: ${formatDateLong(brief.eventDate)}`,
    `Event time: ${formatTimeLabel(brief.eventTime)}`,
    `Target audience: ${brief.targetAudience}`,
    `Registration goal: ${brief.registrationGoal}`,
  ].join('\n');
}

function adCopyInstruction(channel: Channel): string {
  switch (channel) {
    case 'META_ADS':
      return `Return JSON: {"primaryText": string (max 500 chars), "headline": string (max 40 chars), "description": string (max 90 chars), "callToAction": string}.`;
    case 'LINKEDIN_ADS':
      return `Return JSON: {"introText": string (max 700 chars), "headline": string (max 70 chars), "description": string (max 120 chars), "callToAction": string}.`;
    case 'GOOGLE_SEARCH_ADS':
      return `Return JSON: {"headlines": string[] (exactly 3, each 30 characters or fewer), "descriptions": string[] (exactly 2, each 90 characters or fewer), "finalUrl": string (an https://events.example.edu URL)}. Count characters carefully — these limits are approval gates.`;
    case 'RETARGETING':
      return `Return JSON: {"headline": string (max 60 chars), "supportingMessage": string (max 200 chars), "callToAction": string}.`;
    case 'ORGANIC_SOCIAL':
      return `Return JSON: {"caption": string (max 500 chars, may include 2-3 hashtags), "headline": string (max 60 chars), "callToAction": string}.`;
    case 'EMAIL_CAMPAIGN':
      return `Return JSON: {"subject": string (max 70 chars), "previewText": string (max 120 chars), "body": string (plain-text email with greeting, context, what attendees will learn, date/time, one call to action, and sign-off from the Connected University Admissions Team)}.`;
  }
}

export class LLMGenerator implements TextGenerator {
  readonly provider = 'llm' as const;
  private readonly config: LlmGeneratorConfig;

  constructor(config: LlmGeneratorConfig) {
    this.config = config;
  }

  async generateAdCopy(
    input: GenerateAdCopyInput,
  ): Promise<GeneratedText<GeneratedContentMap['adCopy']>> {
    const content = await this.requestJson(
      `Write ${CHANNEL_LABELS[input.channel]} ad copy for the event below.\n\n${briefLines(input.brief)}\n\n${adCopyInstruction(input.channel)}`,
    );
    return {
      content: content as GeneratedContentMap['adCopy'],
      source: 'LLM',
      provider: 'llm',
      model: this.config.model,
    };
  }

  async generateLandingPage(
    input: GenerateAssetInput,
  ): Promise<GeneratedText<GeneratedContentMap['landingPage']>> {
    const content = await this.requestJson(
      `Write the copy for a registration landing page for the event below.\n\n${briefLines(input.brief)}\n\nReturn JSON with this exact shape:\n{"heroHeadline": string (max 80 chars), "heroSubheadline": string (max 200 chars), "eventDescription": string (2 short paragraphs separated by \\n\\n, max 900 chars), "programInfo": {"name": string, "overview": string (max 400 chars), "highlights": string[] (3 items)}, "dateTimeInfo": {"date": string, "time": string}, "benefits": string[] (4 items, each max 160 chars), "keyInformation": [{"label": string, "value": string}] (4-6 items), "callToAction": {"label": string, "supportingText": string}}.`,
    );
    return {
      content: content as GeneratedContentMap['landingPage'],
      source: 'LLM',
      provider: 'llm',
      model: this.config.model,
    };
  }

  async generateRegistrationForm(
    input: GenerateAssetInput,
  ): Promise<GeneratedText<GeneratedContentMap['registrationForm']>> {
    const content = await this.requestJson(
      `Write the configuration and microcopy for the event registration form below.\n\n${briefLines(input.brief)}\n\nReturn JSON with this exact shape:\n{"title": string, "description": string, "submitLabel": string, "fields": [{"key": "fullName"|"email"|"phone"|"programInterest", "label": string, "type": "text"|"email"|"tel"|"select", "required": boolean, "placeholder"?: string, "options"?: string[]}], "emailConsent": {"label": string, "required": true}}.\nRules: include fullName (text, required) and email (email type, required); phone and programInterest are optional to include; if programInterest is included use type "select" with options ${JSON.stringify(PROGRAMS.map((program) => PROGRAM_LABELS[program]))}. emailConsent must be present and required.`,
    );
    return {
      content: content as GeneratedContentMap['registrationForm'],
      source: 'LLM',
      provider: 'llm',
      model: this.config.model,
    };
  }

  private async requestJson(userPrompt: string): Promise<unknown> {
    const baseUrl = this.config.baseUrl.replace(/\/+$/, '');
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          temperature: 0.6,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(this.config.timeoutMs ?? 60_000),
      });
    } catch (error) {
      throw new LlmGenerationError(
        `Could not reach the LLM provider: ${error instanceof Error ? error.message : 'network error'}`,
        true,
      );
    }

    if (!response.ok) {
      const bodyText = await response.text().catch(() => '');
      const retryable = response.status === 429 || response.status >= 500;
      throw new LlmGenerationError(
        `LLM provider returned HTTP ${response.status}${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`,
        retryable,
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new LlmGenerationError('LLM provider returned a non-JSON response.');
    }

    const text = (payload as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]
      ?.message?.content;
    if (typeof text !== 'string' || text.trim().length === 0) {
      throw new LlmGenerationError('LLM provider returned an empty message.');
    }

    const cleaned = text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    try {
      return JSON.parse(cleaned);
    } catch {
      throw new LlmGenerationError('LLM provider returned content that was not valid JSON.');
    }
  }
}
