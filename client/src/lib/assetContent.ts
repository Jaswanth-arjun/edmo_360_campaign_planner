import {
  FORM_FIELD_KEYS,
  PROGRAMS,
  PROGRAM_LABELS,
  type EmailAdCopy,
  type EmailConsentField,
  type FormFieldKey,
  type GoogleSearchAdCopy,
  type LandingPageContent,
  type LinkedInAdCopy,
  type MetaAdCopy,
  type OrganicSocialAdCopy,
  type RegistrationFormContent,
  type RegistrationFormField,
  type RetargetingAdCopy,
} from '../../../shared/src';

/* ------------------------------------------------------------------ */
/* Generic parsing helpers (defensive against partial/malformed data)  */
/* ------------------------------------------------------------------ */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asBool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];
}

/** Deep-clones JSON-serialisable asset content. */
export function cloneContent<T>(value: T): T {
  return JSON.parse(JSON.stringify(value ?? null)) as T;
}

/* ------------------------------------------------------------------ */
/* Ad copy normalisers                                                  */
/* ------------------------------------------------------------------ */

export function getMetaContent(content: unknown): MetaAdCopy {
  const raw = asRecord(content);
  return {
    primaryText: asString(raw.primaryText),
    headline: asString(raw.headline),
    description: asString(raw.description),
    callToAction: asString(raw.callToAction),
  };
}

export function getLinkedInContent(content: unknown): LinkedInAdCopy {
  const raw = asRecord(content);
  return {
    introText: asString(raw.introText),
    headline: asString(raw.headline),
    description: asString(raw.description),
    callToAction: asString(raw.callToAction),
  };
}

export function getGoogleContent(content: unknown): GoogleSearchAdCopy {
  const raw = asRecord(content);
  return {
    headlines: asStringArray(raw.headlines),
    descriptions: asStringArray(raw.descriptions),
    finalUrl: asString(raw.finalUrl),
  };
}

export function getRetargetingContent(content: unknown): RetargetingAdCopy {
  const raw = asRecord(content);
  return {
    headline: asString(raw.headline),
    supportingMessage: asString(raw.supportingMessage),
    callToAction: asString(raw.callToAction),
  };
}

export function getOrganicContent(content: unknown): OrganicSocialAdCopy {
  const raw = asRecord(content);
  return {
    caption: asString(raw.caption),
    headline: asString(raw.headline),
    callToAction: asString(raw.callToAction),
  };
}

export function getEmailContent(content: unknown): EmailAdCopy {
  const raw = asRecord(content);
  return {
    subject: asString(raw.subject),
    previewText: asString(raw.previewText),
    body: asString(raw.body),
  };
}

/* ------------------------------------------------------------------ */
/* Landing page normaliser                                              */
/* ------------------------------------------------------------------ */

export function getLandingContent(content: unknown): LandingPageContent {
  const raw = asRecord(content);
  const program = asRecord(raw.programInfo);
  const dateTime = asRecord(raw.dateTimeInfo);
  const cta = asRecord(raw.callToAction);
  const keyInformation = Array.isArray(raw.keyInformation)
    ? raw.keyInformation.map((entry) => {
        const item = asRecord(entry);
        return { label: asString(item.label), value: asString(item.value) };
      })
    : [];
  return {
    heroHeadline: asString(raw.heroHeadline),
    heroSubheadline: asString(raw.heroSubheadline),
    eventDescription: asString(raw.eventDescription),
    programInfo: {
      name: asString(program.name),
      overview: asString(program.overview),
      highlights: asStringArray(program.highlights),
    },
    dateTimeInfo: {
      date: asString(dateTime.date),
      time: asString(dateTime.time),
    },
    benefits: asStringArray(raw.benefits),
    keyInformation,
    callToAction: {
      label: asString(cta.label),
      supportingText: asString(cta.supportingText),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Registration form normaliser                                         */
/* ------------------------------------------------------------------ */

export const FIELD_KEY_LABELS: Record<FormFieldKey, string> = {
  fullName: 'Full name',
  email: 'Email address',
  phone: 'Phone number',
  programInterest: 'Program interest',
};

export const FIELD_TYPE_LABELS: Record<RegistrationFormField['type'], string> = {
  text: 'Short text',
  email: 'Email',
  tel: 'Phone',
  select: 'Dropdown',
};

export const DEFAULT_EMAIL_CONSENT: EmailConsentField = {
  label:
    'I agree to receive emails from Connected University about this event and related admissions information. I can unsubscribe at any time.',
  required: true,
};

export function isFormFieldKey(value: unknown): value is FormFieldKey {
  return typeof value === 'string' && (FORM_FIELD_KEYS as readonly string[]).includes(value);
}

function normalizeFormField(entry: unknown): RegistrationFormField | null {
  const raw = asRecord(entry);
  if (!isFormFieldKey(raw.key)) return null;
  const rawType = asString(raw.type, 'text');
  const type: RegistrationFormField['type'] =
    rawType === 'email' || rawType === 'tel' || rawType === 'select' ? rawType : 'text';
  const field: RegistrationFormField = {
    key: raw.key,
    label: asString(raw.label),
    type,
    required: asBool(raw.required),
  };
  if (typeof raw.placeholder === 'string' && raw.placeholder.trim().length > 0) {
    field.placeholder = raw.placeholder;
  }
  if (type === 'select' && Array.isArray(raw.options)) {
    field.options = asStringArray(raw.options);
  }
  return field;
}

export function getFormContent(content: unknown): RegistrationFormContent {
  const raw = asRecord(content);
  const fields = Array.isArray(raw.fields)
    ? raw.fields
        .map(normalizeFormField)
        .filter((field): field is RegistrationFormField => field !== null)
    : [];
  const consentRaw = raw.emailConsent;
  const emailConsent: EmailConsentField | null =
    consentRaw && typeof consentRaw === 'object'
      ? {
          label: asString(asRecord(consentRaw).label),
          required: asBool(asRecord(consentRaw).required),
        }
      : null;
  return {
    title: asString(raw.title),
    description: asString(raw.description),
    submitLabel: asString(raw.submitLabel),
    fields,
    emailConsent,
  };
}

export function createEmptyField(key: FormFieldKey): RegistrationFormField {
  switch (key) {
    case 'fullName':
      return { key, label: 'Full name', type: 'text', required: true, placeholder: 'Jordan Smith' };
    case 'email':
      return {
        key,
        label: 'Email address',
        type: 'email',
        required: true,
        placeholder: 'you@example.edu',
      };
    case 'phone':
      return {
        key,
        label: 'Phone number',
        type: 'tel',
        required: false,
        placeholder: '+1 (555) 010-0199',
      };
    default:
      return {
        key,
        label: 'Program of interest',
        type: 'select',
        required: true,
        options: PROGRAMS.map((program) => PROGRAM_LABELS[program]),
      };
  }
}

/* ------------------------------------------------------------------ */
/* Validation helpers                                                   */
/* ------------------------------------------------------------------ */

export function formatFieldPath(field: string): string {
  return field
    .replace(/\[(\d+)\]/g, ' #$1')
    .replace(/\./g, ' › ')
    .replace(/\bheadlines\b/, 'Headline')
    .replace(/\bdescriptions\b/, 'Description')
    .replace(/\bprogramInfo\b/, 'Program info')
    .replace(/\bkeyInformation\b/, 'Key information')
    .replace(/\bcallToAction\b/, 'Call to action')
    .replace(/\bemailConsent\b/, 'Email consent')
    .replace(/\bdateTimeInfo\b/, 'Date & time')
    .replace(/\bfields\b/, 'Field');
}
