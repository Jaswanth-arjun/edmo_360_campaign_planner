import { z } from 'zod';
import {
  FORM_FIELD_KEYS,
  GOOGLE_DESCRIPTION_MAX_CHARS,
  GOOGLE_HEADLINE_MAX_CHARS,
  GOOGLE_MAX_DESCRIPTIONS,
  GOOGLE_MAX_HEADLINES,
} from './constants';
import type { AssetType, Channel } from './constants';
import type { ValidationIssue, ValidationResult } from './types';

/* ------------------------------------------------------------------ */
/* Character counting                                                  */
/* ------------------------------------------------------------------ */

const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null;

/**
 * Counts user-perceived characters (grapheme clusters) so that accented letters
 * and emoji are counted the way a person would count them. Falls back to code
 * points where Intl.Segmenter is unavailable.
 */
export function countCharacters(text: string): number {
  if (graphemeSegmenter) {
    let count = 0;
    for (const _segment of graphemeSegmenter.segment(text)) count += 1;
    return count;
  }
  return Array.from(text).length;
}

/* ------------------------------------------------------------------ */
/* Structural schemas                                                  */
/* ------------------------------------------------------------------ */

const text = (max: number) =>
  z
    .string({ invalid_type_error: 'This field must be text.' })
    .max(max, `Must be ${max} characters or fewer.`)
    .refine((value) => value.trim().length > 0, 'This field cannot be empty.');

const textList = (maxItem: number, min: number, max: number) =>
  z
    .array(text(maxItem))
    .min(min, `Add at least ${min} item${min === 1 ? '' : 's'}.`)
    .max(max, `Use no more than ${max} items.`);

const metaSchema = z.object({
  primaryText: text(2000),
  headline: text(120),
  description: text(300),
  callToAction: text(60),
});

const linkedInSchema = z.object({
  introText: text(1200),
  headline: text(120),
  description: text(300),
  callToAction: text(60),
});

const googleSchema = z.object({
  // Character limits for Google are enforced as explicit approval rules below so
  // the UI receives specific, policy-shaped errors and accurate counts.
  headlines: z
    .array(z.string().min(1, 'Headlines cannot be empty.'))
    .min(1, 'Add at least one headline.')
    .max(GOOGLE_MAX_HEADLINES, `Use no more than ${GOOGLE_MAX_HEADLINES} headlines.`),
  descriptions: z
    .array(z.string().min(1, 'Descriptions cannot be empty.'))
    .min(1, 'Add at least one description.')
    .max(GOOGLE_MAX_DESCRIPTIONS, `Use no more than ${GOOGLE_MAX_DESCRIPTIONS} descriptions.`),
  finalUrl: z.string().url('Enter a valid final URL (including https://).'),
});

const retargetingSchema = z.object({
  headline: text(120),
  supportingMessage: text(500),
  callToAction: text(60),
});

const organicSchema = z.object({
  caption: text(2200),
  headline: text(120),
  callToAction: text(60),
});

const emailSchema = z.object({
  subject: text(160),
  previewText: text(240),
  body: text(4000),
});

const AD_COPY_SCHEMAS = {
  META_ADS: metaSchema,
  LINKEDIN_ADS: linkedInSchema,
  GOOGLE_SEARCH_ADS: googleSchema,
  RETARGETING: retargetingSchema,
  ORGANIC_SOCIAL: organicSchema,
  EMAIL_CAMPAIGN: emailSchema,
} as const;

const landingPageSchema = z.object({
  heroHeadline: text(120),
  heroSubheadline: text(240),
  eventDescription: text(2000),
  programInfo: z.object({
    name: text(120),
    overview: text(600),
    highlights: textList(240, 1, 6),
  }),
  dateTimeInfo: z.object({
    date: text(80),
    time: text(40),
  }),
  benefits: textList(240, 1, 6),
  keyInformation: z
    .array(z.object({ label: text(60), value: text(240) }))
    .min(1, 'Add at least one key information item.')
    .max(6, 'Use no more than 6 key information items.'),
  callToAction: z.object({
    label: text(60),
    supportingText: text(240),
  }),
});

const formFieldSchema = z.object({
  key: z.enum(FORM_FIELD_KEYS),
  label: text(120),
  type: z.enum(['text', 'email', 'tel', 'select']),
  required: z.boolean(),
  placeholder: text(120).optional(),
  options: z.array(text(120)).max(20).optional(),
});

const registrationFormSchema = z.object({
  title: text(120),
  description: text(400),
  submitLabel: text(60),
  fields: z
    .array(formFieldSchema)
    .min(1, 'The form needs at least one field.')
    .max(8, 'Use no more than 8 fields.')
    .refine(
      (fields) => new Set(fields.map((field) => field.key)).size === fields.length,
      'Form fields must have unique keys.',
    ),
  emailConsent: z
    .object({
      label: text(400),
      required: z.boolean(),
    })
    .nullable(),
});

export function assetContentSchema(type: AssetType, channel: Channel | null) {
  if (type === 'AD_COPY') {
    if (!channel) throw new Error('Ad copy validation requires a channel.');
    return AD_COPY_SCHEMAS[channel];
  }
  if (type === 'LANDING_PAGE') return landingPageSchema;
  return registrationFormSchema;
}

/* ------------------------------------------------------------------ */
/* Prohibited promise detection                                        */
/* ------------------------------------------------------------------ */

const OUTCOME_WORDS = String.raw`(?:admissions?|admitted|acceptance|accepted|enrol(?:l)?ments?|enrolled|employment|employed|jobs?|placements?|placed|careers?|salar(?:y|ies)|promotions?|raises?|incomes?|outcomes?|results?|success|succeed(?:ing)?|approvals?|approved|scholarships?|visas?|internships?|offers?|degrees?|graduation|graduating|hired|hiring|seats?)`;

const PROMISE_PATTERNS: RegExp[] = [
  // "guaranteed admission", "we promise a job", "assures placement"
  new RegExp(
    String.raw`\b(?:guarantee(?:s|d|ing)?|assur(?:e|es|ed|ing)|promis(?:e|es|ed|ing))\b[^.!?;\n]{0,45}\b${OUTCOME_WORDS}\b`,
    'gi',
  ),
  // "admission guaranteed", "job placement assured"
  new RegExp(
    String.raw`\b${OUTCOME_WORDS}\b[^.!?;\n]{0,30}\b(?:guaranteed|guarantee|assured|promised)\b`,
    'gi',
  ),
  // "100% placement", "100 percent job guarantee"
  new RegExp(
    String.raw`\b100\s?(?:%|percent)(?!\w)[^.!?;\n]{0,30}\b(?:guarantee(?:d)?|${OUTCOME_WORDS})\b`,
    'gi',
  ),
  // "will get you admitted", "going to get you hired"
  new RegExp(
    String.raw`\b(?:will|going\s+to|guaranteed\s+to)\s+(?:get|have)\s+you\s+(?:admitted|accepted|hired|enrolled|placed)\b`,
    'gi',
  ),
  // "we guarantee", "our program can guarantee"
  new RegExp(
    String.raw`\b(?:we|edmo|our\s+team|the\s+university|our\s+program)\s+(?:can\s+)?guarantee\b`,
    'gi',
  ),
];

const NEGATION_TOKENS = new Set([
  'no',
  'not',
  'never',
  'cannot',
  'cant',
  "can't",
  'dont',
  "don't",
  'doesnt',
  "doesn't",
  'didnt',
  "didn't",
  'isnt',
  "isn't",
  'arent',
  "aren't",
  'wasnt',
  "wasn't",
  'werent',
  "weren't",
  'without',
  'wont',
  "won't",
  'nothing',
  'nor',
  'neither',
  'non',
]);

/**
 * Skips disclaimers such as "admission is not guaranteed" or "no guarantee of
 * admission" while still catching promotional claims like "guaranteed admission".
 */
function isNegatedClaim(text: string, matchStart: number, matchEnd: number): boolean {
  const before = text.slice(Math.max(0, matchStart - 48), matchStart);
  const clause = before.split(/[.!?;:,\u2014\u2013\n()]/).pop() ?? '';
  const combined = `${clause} ${text.slice(matchStart, matchEnd)}`.toLowerCase();
  const words = combined.match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  return words.slice(-10).some((word) => NEGATION_TOKENS.has(word));
}

interface StringEntry {
  field: string;
  text: string;
}

const SKIPPED_SCAN_KEYS = new Set(['finalUrl', 'type', 'key']);

function collectStrings(value: unknown, path: string, out: StringEntry[]): void {
  if (typeof value === 'string') {
    out.push({ field: path || 'content', text: value });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => collectStrings(entry, `${path}[${index}]`, out));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      if (SKIPPED_SCAN_KEYS.has(key)) continue;
      collectStrings(entry, path ? `${path}.${key}` : key, out);
    }
  }
}

export function findProhibitedPromises(text: string): string[] {
  const findings = new Set<string>();
  for (const pattern of PROMISE_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      if (isNegatedClaim(text, match.index, match.index + match[0].length)) continue;
      findings.add(match[0].replace(/\s+/g, ' ').trim());
      if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
    }
  }
  return [...findings];
}

/* ------------------------------------------------------------------ */
/* Validation engine                                                   */
/* ------------------------------------------------------------------ */

function formatPath(path: Array<string | number>): string {
  return path.reduce<string>((acc, part) => {
    if (typeof part === 'number') return `${acc}[${part}]`;
    return acc ? `${acc}.${part}` : part;
  }, '');
}

function structuralIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    code: 'INVALID_CONTENT',
    field: formatPath(issue.path) || 'content',
    message: issue.message,
    severity: 'ERROR' as const,
  }));
}

function checkGoogleLimits(content: z.infer<typeof googleSchema>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  content.headlines.forEach((headline, index) => {
    const length = countCharacters(headline);
    if (length > GOOGLE_HEADLINE_MAX_CHARS) {
      issues.push({
        code: 'GOOGLE_HEADLINE_TOO_LONG',
        field: `headlines[${index}]`,
        message: `Headline ${index + 1} is ${length} characters. Google Search headlines must be ${GOOGLE_HEADLINE_MAX_CHARS} characters or fewer.`,
        severity: 'ERROR',
      });
    }
  });

  content.descriptions.forEach((description, index) => {
    const length = countCharacters(description);
    if (length > GOOGLE_DESCRIPTION_MAX_CHARS) {
      issues.push({
        code: 'GOOGLE_DESCRIPTION_TOO_LONG',
        field: `descriptions[${index}]`,
        message: `Description ${index + 1} is ${length} characters. Google Search descriptions must be ${GOOGLE_DESCRIPTION_MAX_CHARS} characters or fewer.`,
        severity: 'ERROR',
      });
    }
  });

  return issues;
}

function checkRegistrationForm(content: z.infer<typeof registrationFormSchema>): {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
} {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!content.emailConsent) {
    errors.push({
      code: 'EMAIL_CONSENT_MISSING',
      field: 'emailConsent',
      message:
        'The registration form must include an email consent checkbox before it can be approved.',
      severity: 'ERROR',
    });
  } else if (content.emailConsent.required !== true) {
    errors.push({
      code: 'EMAIL_CONSENT_NOT_REQUIRED',
      field: 'emailConsent.required',
      message: 'The email consent checkbox must be required.',
      severity: 'ERROR',
    });
  }

  for (const key of ['fullName', 'email'] as const) {
    const field = content.fields.find((entry) => entry.key === key);
    if (!field) {
      errors.push({
        code: 'FORM_FIELD_MISSING',
        field: 'fields',
        message: `The registration form must include the ${key === 'fullName' ? 'full name' : 'email address'} field.`,
        severity: 'ERROR',
      });
    } else if (!field.required) {
      errors.push({
        code: 'FORM_FIELD_NOT_REQUIRED',
        field: `fields[${content.fields.indexOf(field)}].required`,
        message: `The ${field.label || key} field must be required.`,
        severity: 'ERROR',
      });
    }
  }

  const emailField = content.fields.find((entry) => entry.key === 'email');
  if (emailField && emailField.type !== 'email') {
    errors.push({
      code: 'FORM_EMAIL_FIELD_TYPE',
      field: 'fields',
      message: 'The email address field must use the email input type.',
      severity: 'ERROR',
    });
  }

  return { errors, warnings };
}

export function validateAssetContent(
  type: AssetType,
  channel: Channel | null,
  content: unknown,
  checkedAt: string = new Date().toISOString(),
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const schema = assetContentSchema(type, channel);
  const parsed = schema.safeParse(content);

  if (!parsed.success) {
    errors.push(...structuralIssues(parsed.error));
  } else {
    if (type === 'AD_COPY' && channel === 'GOOGLE_SEARCH_ADS') {
      errors.push(...checkGoogleLimits(parsed.data as z.infer<typeof googleSchema>));
      const google = parsed.data as z.infer<typeof googleSchema>;
      if (google.headlines.length < 3) {
        warnings.push({
          code: 'GOOGLE_HEADLINE_COUNT',
          field: 'headlines',
          message: 'Google recommends at least 3 headlines for responsive search ads.',
          severity: 'WARNING',
        });
      }
      if (google.descriptions.length < 2) {
        warnings.push({
          code: 'GOOGLE_DESCRIPTION_COUNT',
          field: 'descriptions',
          message: 'Google recommends at least 2 descriptions for responsive search ads.',
          severity: 'WARNING',
        });
      }
    }
    if (type === 'REGISTRATION_FORM') {
      const formChecks = checkRegistrationForm(
        parsed.data as z.infer<typeof registrationFormSchema>,
      );
      errors.push(...formChecks.errors);
      warnings.push(...formChecks.warnings);
    }
  }

  // Prohibited-promise scanning runs on every copy string, including content
  // that failed structural validation, so a broken shape never hides a claim.
  const strings: StringEntry[] = [];
  collectStrings(content, '', strings);
  for (const entry of strings) {
    for (const snippet of findProhibitedPromises(entry.text)) {
      errors.push({
        code: 'PROHIBITED_PROMISE',
        field: entry.field,
        message: `Contains a prohibited outcome promise: "${snippet}". Remove language that guarantees admission, employment, or results.`,
        severity: 'ERROR',
      });
    }
  }

  const deduped = new Map<string, ValidationIssue>();
  for (const issue of errors) deduped.set(`${issue.code}:${issue.field}:${issue.message}`, issue);

  return {
    passed: deduped.size === 0,
    errors: [...deduped.values()],
    warnings,
    checkedAt,
  };
}

export function hasBlockingValidationErrors(result: ValidationResult | null | undefined): boolean {
  return !result || !result.passed || result.errors.length > 0;
}
