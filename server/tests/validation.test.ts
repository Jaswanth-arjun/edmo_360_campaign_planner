import { describe, expect, it } from 'vitest';
import type { GoogleSearchAdCopy, MetaAdCopy, RegistrationFormContent } from '../../shared/src';
import {
  EVENT_TYPES,
  CHANNELS,
  GOOGLE_DESCRIPTION_MAX_CHARS,
  GOOGLE_HEADLINE_MAX_CHARS,
  PROGRAMS,
  countCharacters,
  validateAssetContent,
} from '../../shared/src';
import { TemplateGenerator } from '../src/modules/assets/generator/TemplateGenerator';
import type { GenerationBrief } from '../src/modules/assets/generator/types';

function validGoogle(overrides: Partial<GoogleSearchAdCopy> = {}): GoogleSearchAdCopy {
  return {
    headlines: ['Online MBA Webinar', 'Jan 14 at 6:00 PM', 'Reserve Your Free Seat'],
    descriptions: [
      'Join our webinar on Jan 14 at 6:00 PM. Explore the Online MBA.',
      'Free webinar. Ask questions about the Online MBA.',
    ],
    finalUrl: 'https://events.example.edu/online-mba/webinar',
    ...overrides,
  };
}

function validMeta(overrides: Partial<MetaAdCopy> = {}): MetaAdCopy {
  return {
    primaryText: 'Join our free webinar to explore the Online MBA.',
    headline: 'Webinar · Online MBA',
    description: 'Jan 14 at 6:00 PM · Free webinar',
    callToAction: 'Register now',
    ...overrides,
  };
}

function validForm(overrides: Partial<RegistrationFormContent> = {}): RegistrationFormContent {
  return {
    title: 'Register for the Webinar',
    description: 'Complete the form and we will send the session link.',
    submitLabel: 'Complete registration',
    fields: [
      { key: 'fullName', label: 'Full name', type: 'text', required: true },
      { key: 'email', label: 'Email address', type: 'email', required: true },
    ],
    emailConsent: { label: 'I agree to receive emails about this event.', required: true },
    ...overrides,
  };
}

describe('validation engine — Google Ads character limits', () => {
  it('blocks a Google Search headline that exceeds 30 characters', () => {
    const headline = 'x'.repeat(GOOGLE_HEADLINE_MAX_CHARS + 1);
    const result = validateAssetContent(
      'AD_COPY',
      'GOOGLE_SEARCH_ADS',
      validGoogle({ headlines: ['Online MBA Webinar', headline, 'Reserve Your Free Seat'] }),
    );
    expect(result.passed).toBe(false);
    const issue = result.errors.find((entry) => entry.code === 'GOOGLE_HEADLINE_TOO_LONG');
    expect(issue).toBeDefined();
    expect(issue?.field).toBe('headlines[1]');
    expect(issue?.message).toContain('31 characters');
    expect(issue?.message).toContain('30 characters or fewer');
  });

  it('allows a Google Search headline of exactly 30 characters', () => {
    const headline = 'x'.repeat(GOOGLE_HEADLINE_MAX_CHARS);
    const result = validateAssetContent(
      'AD_COPY',
      'GOOGLE_SEARCH_ADS',
      validGoogle({ headlines: ['Online MBA Webinar', headline, 'Reserve Your Free Seat'] }),
    );
    expect(result.passed).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('blocks a Google Search description that exceeds 90 characters', () => {
    const description = 'd'.repeat(GOOGLE_DESCRIPTION_MAX_CHARS + 1);
    const result = validateAssetContent(
      'AD_COPY',
      'GOOGLE_SEARCH_ADS',
      validGoogle({
        descriptions: ['Free webinar. Ask questions about the Online MBA.', description],
      }),
    );
    expect(result.passed).toBe(false);
    const issue = result.errors.find((entry) => entry.code === 'GOOGLE_DESCRIPTION_TOO_LONG');
    expect(issue).toBeDefined();
    expect(issue?.field).toBe('descriptions[1]');
    expect(issue?.message).toContain('91 characters');
    expect(issue?.message).toContain('90 characters or fewer');
  });

  it('allows a Google Search description of exactly 90 characters', () => {
    const description = 'd'.repeat(GOOGLE_DESCRIPTION_MAX_CHARS);
    const result = validateAssetContent(
      'AD_COPY',
      'GOOGLE_SEARCH_ADS',
      validGoogle({
        descriptions: ['Free webinar. Ask questions about the Online MBA.', description],
      }),
    );
    expect(result.passed).toBe(true);
  });

  it('counts user-perceived characters accurately (emoji and combining marks)', () => {
    expect(countCharacters('😀')).toBe(1);
    expect(countCharacters('e\u0301')).toBe(1);
    expect(countCharacters('Online MBA')).toBe(10);
    const headline = '🎓'.repeat(GOOGLE_HEADLINE_MAX_CHARS);
    const result = validateAssetContent(
      'AD_COPY',
      'GOOGLE_SEARCH_ADS',
      validGoogle({ headlines: [headline] }),
    );
    expect(result.passed).toBe(true);
  });
});

describe('validation engine — prohibited promises', () => {
  const prohibitedPhrases = [
    'Guaranteed admission when you complete our application workshop.',
    'Our graduates enjoy guaranteed employment at top firms.',
    'This program offers a 100% placement rate for graduates.',
    'This program will get you hired within six months.',
    'Admission is guaranteed for every attendee who registers early.',
    'We guarantee you a scholarship when you attend.',
    'Our team can assure job placement for every student.',
  ];

  it.each(prohibitedPhrases)('rejects misleading promise language: "%s"', (phrase) => {
    const result = validateAssetContent('AD_COPY', 'META_ADS', validMeta({ primaryText: phrase }));
    expect(result.passed).toBe(false);
    expect(result.errors.some((issue) => issue.code === 'PROHIBITED_PROMISE')).toBe(true);
    expect(result.errors.find((issue) => issue.code === 'PROHIBITED_PROMISE')?.field).toBe(
      'primaryText',
    );
  });

  it('applies the prohibited-promise check to landing pages and registration forms too', () => {
    const landing = {
      heroHeadline: 'Guaranteed admission to the Online MBA',
      heroSubheadline: 'Join our webinar.',
      eventDescription: 'A session about the program.',
      programInfo: {
        name: 'Online MBA',
        overview: 'A flexible MBA.',
        highlights: ['Flexible classes'],
      },
      dateTimeInfo: { date: 'Thursday, January 14, 2027', time: '6:00 PM' },
      benefits: ['Meet faculty'],
      keyInformation: [{ label: 'Format', value: 'Online' }],
      callToAction: { label: 'Register', supportingText: 'Free to attend.' },
    };
    const landingResult = validateAssetContent('LANDING_PAGE', null, landing);
    expect(landingResult.passed).toBe(false);
    expect(landingResult.errors.map((issue) => issue.code)).toContain('PROHIBITED_PROMISE');

    const formResult = validateAssetContent(
      'REGISTRATION_FORM',
      null,
      validForm({
        emailConsent: { label: 'Sign up — guaranteed job placement awaits.', required: true },
      }),
    );
    expect(formResult.passed).toBe(false);
    expect(formResult.errors.map((issue) => issue.code)).toContain('PROHIBITED_PROMISE');
  });

  it('does not reject legitimate educational descriptions or negated disclaimers', () => {
    const legitimate = [
      'Learn how the admissions committee reviews each application.',
      'This session explains the admission process and key deadlines.',
      'Admission is not guaranteed by attending this event.',
      'No guarantee of admission is implied by registering.',
      'Our career services team supports students throughout the job search.',
    ];
    for (const text of legitimate) {
      const result = validateAssetContent('AD_COPY', 'META_ADS', validMeta({ primaryText: text }));
      expect(result.passed, `expected to pass: ${text}`).toBe(true);
    }
  });
});

describe('validation engine — registration form email consent', () => {
  it('blocks approval when the email consent field is missing', () => {
    const result = validateAssetContent(
      'REGISTRATION_FORM',
      null,
      validForm({ emailConsent: null }),
    );
    expect(result.passed).toBe(false);
    const issue = result.errors.find((entry) => entry.code === 'EMAIL_CONSENT_MISSING');
    expect(issue).toBeDefined();
    expect(issue?.field).toBe('emailConsent');
    expect(issue?.message).toMatch(/email consent/i);
  });

  it('blocks an email consent checkbox that is not required', () => {
    const result = validateAssetContent(
      'REGISTRATION_FORM',
      null,
      validForm({ emailConsent: { label: 'I agree to receive emails.', required: false } }),
    );
    expect(result.passed).toBe(false);
    expect(result.errors.map((entry) => entry.code)).toContain('EMAIL_CONSENT_NOT_REQUIRED');
  });

  it('passes a complete form with required full name, email and consent fields', () => {
    const result = validateAssetContent('REGISTRATION_FORM', null, validForm());
    expect(result.passed).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects malformed content structure without throwing', () => {
    const result = validateAssetContent('REGISTRATION_FORM', null, { title: 42 });
    expect(result.passed).toBe(false);
    expect(result.errors.some((issue) => issue.code === 'INVALID_CONTENT')).toBe(true);
  });
});

describe('TemplateGenerator', () => {
  const generator = new TemplateGenerator();
  const baseBrief: GenerationBrief = {
    campaignTitle: 'Online MBA Admissions Webinar',
    eventType: 'WEBINAR',
    program: 'ONLINE_MBA',
    eventTitle: 'Online MBA Admissions Webinar',
    eventDate: '2027-01-14',
    eventTime: '18:00',
    targetAudience:
      'Working professionals with at least three years of experience who are considering a part-time MBA',
    registrationGoal: 150,
    paidBudgetCents: 400_000,
  };

  it('produces channel-specific content structures', async () => {
    const meta = await generator.generateAdCopy({ brief: baseBrief, channel: 'META_ADS' });
    const linkedin = await generator.generateAdCopy({ brief: baseBrief, channel: 'LINKEDIN_ADS' });
    const google = await generator.generateAdCopy({
      brief: baseBrief,
      channel: 'GOOGLE_SEARCH_ADS',
    });
    const email = await generator.generateAdCopy({ brief: baseBrief, channel: 'EMAIL_CAMPAIGN' });
    const organic = await generator.generateAdCopy({ brief: baseBrief, channel: 'ORGANIC_SOCIAL' });
    const retargeting = await generator.generateAdCopy({
      brief: baseBrief,
      channel: 'RETARGETING',
    });

    expect(meta.content).toHaveProperty('primaryText');
    expect(meta.content).not.toHaveProperty('subject');
    expect(linkedin.content).toHaveProperty('introText');
    expect(google.content).toHaveProperty('headlines');
    expect(email.content).toHaveProperty('subject');
    expect(organic.content).toHaveProperty('caption');
    expect(retargeting.content).toHaveProperty('supportingMessage');

    for (const outcome of [meta, linkedin, google, email, organic, retargeting]) {
      expect(outcome.source).toBe('TEMPLATE');
      expect(outcome.provider).toBe('template');
    }
  });

  it('is deterministic for the same brief', async () => {
    const first = await generator.generateAdCopy({
      brief: baseBrief,
      channel: 'GOOGLE_SEARCH_ADS',
    });
    const second = await generator.generateAdCopy({
      brief: baseBrief,
      channel: 'GOOGLE_SEARCH_ADS',
    });
    expect(first.content).toEqual(second.content);
    const landingOne = await generator.generateLandingPage({ brief: baseBrief });
    const landingTwo = await generator.generateLandingPage({ brief: baseBrief });
    expect(landingOne.content).toEqual(landingTwo.content);
  });

  it('adapts content to the event type, program, date and time in the brief', async () => {
    const other = await generator.generateAdCopy({
      brief: {
        ...baseBrief,
        eventType: 'VIRTUAL_OPEN_HOUSE',
        program: 'MS_DATA_SCIENCE',
        eventTitle: 'Data Science Virtual Open House',
        eventDate: '2027-03-02',
        eventTime: '12:30',
        targetAudience: 'Analysts and early-career professionals exploring data science',
      },
      channel: 'META_ADS',
    });
    const original = await generator.generateAdCopy({ brief: baseBrief, channel: 'META_ADS' });
    expect(other.content).not.toEqual(original.content);
    expect(JSON.stringify(other.content)).toContain('virtual open house');
    expect(JSON.stringify(other.content)).toContain('MS in Data Science');
    expect(JSON.stringify(other.content)).toContain('Mar 2');
    expect(JSON.stringify(other.content)).toContain('12:30 PM');
  });

  it('generates valid assets for every event type and program combination', async () => {
    let checked = 0;
    for (const eventType of EVENT_TYPES) {
      for (const program of PROGRAMS) {
        const brief: GenerationBrief = {
          ...baseBrief,
          eventType,
          program,
          eventTitle: `Test ${eventType} for ${program}`,
        };
        for (const channel of CHANNELS) {
          const ad = await generator.generateAdCopy({ brief, channel });
          const validation = validateAssetContent('AD_COPY', channel, ad.content);
          expect(
            validation.errors,
            `${eventType}/${program}/${channel}: ${JSON.stringify(validation.errors)}`,
          ).toEqual([]);
          checked += 1;
        }
        const landing = await generator.generateLandingPage({ brief });
        expect(validateAssetContent('LANDING_PAGE', null, landing.content).errors).toEqual([]);
        const form = await generator.generateRegistrationForm({ brief });
        expect(validateAssetContent('REGISTRATION_FORM', null, form.content).errors).toEqual([]);
        checked += 2;
      }
    }
    expect(checked).toBe(EVENT_TYPES.length * PROGRAMS.length * (CHANNELS.length + 2));
  });

  it('builds a complete editable landing page and registration form from the brief', async () => {
    const brief: GenerationBrief = {
      ...baseBrief,
      targetAudience: 'Career changers and analysts exploring graduate data programs',
      eventType: 'INFORMATION_SESSION',
      program: 'BUSINESS_ANALYTICS',
    };
    const landing = await generator.generateLandingPage({ brief });
    const content = landing.content;
    expect(content.heroHeadline.length).toBeGreaterThan(0);
    expect(content.eventDescription.length).toBeGreaterThan(80);
    expect(content.programInfo.name).toBe('MS in Business Analytics');
    expect(content.programInfo.highlights.length).toBeGreaterThanOrEqual(3);
    expect(content.dateTimeInfo.date).toContain('2027');
    expect(content.dateTimeInfo.time).toBe('6:00 PM');
    expect(content.benefits.length).toBeGreaterThanOrEqual(3);
    expect(content.keyInformation.some((item) => item.value === brief.targetAudience)).toBe(true);
    expect(content.callToAction.label.length).toBeGreaterThan(0);

    const form = await generator.generateRegistrationForm({ brief });
    expect(form.content.fields.map((field) => field.key)).toEqual([
      'fullName',
      'email',
      'phone',
      'programInterest',
    ]);
    expect(form.content.emailConsent).not.toBeNull();
    expect(form.content.emailConsent?.required).toBe(true);
  });
});
