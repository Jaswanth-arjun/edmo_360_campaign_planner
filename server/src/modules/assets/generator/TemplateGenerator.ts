import type {
  AdCopyByChannel,
  Channel,
  LandingPageContent,
  RegistrationFormContent,
} from '../../../../../shared/src';
import { PROGRAMS, PROGRAM_LABELS, countCharacters } from '../../../../../shared/src';
import {
  EVENT_PROFILES,
  PROGRAM_PROFILES,
  daysUntilEvent,
  formatDateLong,
  formatDateShort,
  formatTimeLabel,
  truncateText,
} from './catalog';
import type {
  GenerateAdCopyInput,
  GenerateAssetInput,
  GeneratedContentMap,
  GeneratedText,
  GenerationBrief,
  TextGenerator,
} from './types';

function pickFitting(candidates: string[], max: number): string {
  for (const candidate of candidates) {
    if (countCharacters(candidate) <= max) return candidate;
  }
  return candidates[candidates.length - 1] ?? '';
}

function buildContext(brief: GenerationBrief) {
  const program = PROGRAM_PROFILES[brief.program];
  const event = EVENT_PROFILES[brief.eventType];
  const dateLong = formatDateLong(brief.eventDate);
  const dateShort = formatDateShort(brief.eventDate);
  const timeLabel = formatTimeLabel(brief.eventTime);
  const eventSlug = brief.eventType.toLowerCase().replace(/_/g, '-');
  const eventUrl = `https://events.example.edu/${program.slug}/${eventSlug}`;
  const daysUntil = daysUntilEvent(brief.eventDate);
  const hashtags = `#ConnectedUniversity #${program.hashtag} #${event.label.replace(/\s+/g, '')}`;
  return {
    program,
    event,
    dateLong,
    dateShort,
    timeLabel,
    eventSlug,
    eventUrl,
    daysUntil,
    hashtags,
  };
}

/**
 * Offline, deterministic generator. Requires no API key or network access and
 * produces channel-specific copy from the event brief. Output is always passed
 * through the shared validation engine before it can be approved.
 */
export class TemplateGenerator implements TextGenerator {
  readonly provider = 'template' as const;

  async generateAdCopy(
    input: GenerateAdCopyInput,
  ): Promise<GeneratedText<GeneratedContentMap['adCopy']>> {
    const content = this.buildAdCopy(input);
    return { content, source: 'TEMPLATE', provider: 'template' };
  }

  async generateLandingPage(
    input: GenerateAssetInput,
  ): Promise<GeneratedText<GeneratedContentMap['landingPage']>> {
    const content = this.buildLandingPage(input.brief);
    return { content, source: 'TEMPLATE', provider: 'template' };
  }

  async generateRegistrationForm(
    input: GenerateAssetInput,
  ): Promise<GeneratedText<GeneratedContentMap['registrationForm']>> {
    const content = this.buildRegistrationForm(input.brief);
    return { content, source: 'TEMPLATE', provider: 'template' };
  }

  private buildAdCopy(input: GenerateAdCopyInput): AdCopyByChannel[Channel] {
    const { brief, channel } = input;
    const ctx = buildContext(brief);
    const { program: p, event: e, dateLong, dateShort, timeLabel, eventUrl, hashtags } = ctx;

    switch (channel) {
      case 'META_ADS':
        return {
          primaryText: `Join us for a free ${e.lower} on ${dateShort} at ${timeLabel} to explore the ${p.name} at Connected University.\n\nIn this session, we'll cover ${e.topicsSentence} — with time for your questions.\n\nRegister today and we'll send the session link straight to your inbox.`,
          headline: `${e.label} · ${p.headlineLabel}`,
          description: `${dateShort} at ${timeLabel} · Free ${e.lower}`,
          callToAction: 'Register now',
        } satisfies AdCopyByChannel['META_ADS'];

      case 'LINKEDIN_ADS':
        return {
          introText: `${p.name} at Connected University is hosting a free ${e.lower} on ${dateLong} at ${timeLabel}.\n\nWe'll walk through ${e.topicsSentence}, with time for questions from attendees. ${p.audienceLine}\n\nReserve your seat to receive the session details and a reminder before the event.`,
          headline: `${p.headlineLabel} ${e.label} | Connected University`,
          description: `${dateShort} at ${timeLabel} · Free to attend · Live Q&A`,
          callToAction: 'Register',
        } satisfies AdCopyByChannel['LINKEDIN_ADS'];

      case 'GOOGLE_SEARCH_ADS': {
        const headlines = [
          pickFitting(
            [
              `${p.headlineLabel} ${e.label}`,
              `${p.headlineLabel} Session`,
              `${p.headlineLabel} Event`,
            ],
            30,
          ),
          pickFitting(
            [`${dateShort} at ${timeLabel}`, `${dateShort} · ${timeLabel}`, `${dateShort} Session`],
            30,
          ),
          pickFitting(
            [
              'Reserve Your Free Seat',
              'Register for Free Today',
              `Free ${e.label}`,
              'Free Online Session',
            ],
            30,
          ),
        ];
        const descriptions = [
          pickFitting(
            [
              `Join our ${e.lower} on ${dateShort} at ${timeLabel}. Explore the ${p.name}.`,
              `Join our ${e.lower} on ${dateShort}. Explore the ${p.name}.`,
              `Explore the ${p.name} at our ${e.lower}.`,
            ],
            90,
          ),
          pickFitting(
            [
              `Free ${e.lower}. Ask questions about the ${p.name}.`,
              `Free ${e.lower}. Get your questions answered.`,
              `Free ${e.lower}. Learn more and register today.`,
            ],
            90,
          ),
        ];
        return {
          headlines,
          descriptions,
          finalUrl: eventUrl,
        } satisfies AdCopyByChannel['GOOGLE_SEARCH_ADS'];
      }

      case 'RETARGETING':
        return {
          headline: `Still exploring the ${p.name}?`,
          supportingMessage: `You've already taken a first look at the ${p.name} at Connected University. Join our free ${e.lower} on ${dateShort} at ${timeLabel} for a clear view of ${e.topicsSentence} — and what applying involves.`,
          callToAction: 'Save my seat',
        } satisfies AdCopyByChannel['RETARGETING'];

      case 'ORGANIC_SOCIAL':
        return {
          caption: `Save the date: ${e.label} for the ${p.name} on ${dateLong} at ${timeLabel}.\n\nWe'll cover ${e.topicsSentence} and answer questions from attendees. Registration is free — tap the link in our bio to save your seat.\n\n${hashtags}`,
          headline: `${e.label}: ${dateShort} at ${timeLabel}`,
          callToAction: 'Register via link in bio',
        } satisfies AdCopyByChannel['ORGANIC_SOCIAL'];

      case 'EMAIL_CAMPAIGN': {
        const body = [
          'Hi there,',
          `You're invited to a free ${e.lower} for the ${p.name} at Connected University on ${dateLong} at ${timeLabel}.`,
          `${e.emailIntro} ${p.audienceLine}`,
          `During the session, you'll:\n${e.benefits.map((benefit) => `- ${benefit}`).join('\n')}`,
          `Event details\nDate: ${dateLong}\nTime: ${timeLabel}\nFormat: ${e.format}\nCost: Free`,
          `${e.emailClose}`,
          `Register for the ${e.label}: ${eventUrl}`,
          'We hope to see you there,\nConnected University Admissions Team',
        ].join('\n\n');
        return {
          subject: `${p.name} ${e.label}: ${dateShort} at ${timeLabel}`,
          previewText: `Join us ${dateLong} for a free ${e.lower} and get your questions answered.`,
          body,
        } satisfies AdCopyByChannel['EMAIL_CAMPAIGN'];
      }

      default: {
        const exhaustive: never = channel;
        throw new Error(`Unsupported channel: ${String(exhaustive)}`);
      }
    }
  }

  private buildLandingPage(brief: GenerationBrief): LandingPageContent {
    const { program: p, event: e, dateLong, dateShort, timeLabel } = buildContext(brief);
    return {
      heroHeadline: `Join the ${p.name} ${e.label}`,
      heroSubheadline: `A free online session on ${dateLong} at ${timeLabel}, built for prospective students considering the ${p.name}.`,
      eventDescription: `${e.landingDescription}\n\nYou'll leave with a clear picture of the ${p.name} at Connected University, including ${e.topicsSentence}.`,
      programInfo: {
        name: p.name,
        overview: p.overview,
        highlights: [...p.highlights],
      },
      dateTimeInfo: {
        date: dateLong,
        time: timeLabel,
      },
      benefits: [
        ...e.benefits,
        `Leave with a clear next step for your ${p.headlineLabel} application`,
      ],
      keyInformation: [
        { label: 'Format', value: e.format },
        { label: 'Date', value: dateLong },
        { label: 'Time', value: timeLabel },
        { label: 'Audience', value: truncateText(brief.targetAudience, 160) },
        { label: 'Cost', value: 'Free to attend' },
        { label: 'Joining details', value: `Emailed after registration · ${dateShort}` },
      ],
      callToAction: {
        label: 'Reserve your seat',
        supportingText: `Registration is free and takes less than a minute. We'll email the joining link before the event.`,
      },
    };
  }

  private buildRegistrationForm(brief: GenerationBrief): RegistrationFormContent {
    const { event: e } = buildContext(brief);
    return {
      title: `Register for the ${e.label}`,
      description:
        "Complete the form below and we'll send the session link and a calendar reminder to your inbox.",
      submitLabel: 'Complete registration',
      fields: [
        {
          key: 'fullName',
          label: 'Full name',
          type: 'text',
          required: true,
          placeholder: 'Jordan Smith',
        },
        {
          key: 'email',
          label: 'Email address',
          type: 'email',
          required: true,
          placeholder: 'you@example.edu',
        },
        {
          key: 'phone',
          label: 'Phone number (optional)',
          type: 'tel',
          required: false,
          placeholder: '+1 (555) 010-0199',
        },
        {
          key: 'programInterest',
          label: 'Program of interest',
          type: 'select',
          required: true,
          options: PROGRAMS.map((program) => PROGRAM_LABELS[program]),
        },
      ],
      emailConsent: {
        label:
          'I agree to receive emails from Connected University about this event and related admissions information. I can unsubscribe at any time.',
        required: true,
      },
    };
  }
}
