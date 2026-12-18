import type { EventType, Program } from '../../../../../shared/src/constants';
import { PROGRAMS, PROGRAM_LABELS } from '../../../../../shared/src/constants';

export interface ProgramProfile {
  key: Program;
  /** Full public name, e.g. "MS in Computer Science". */
  name: string;
  /** Compact label that fits Google Search headline limits alongside an event label. */
  headlineLabel: string;
  /** Short name used in hashtags and compact spots. */
  shortName: string;
  slug: string;
  hashtag: string;
  overview: string;
  highlights: string[];
  /** Contextual sentence connecting the program to the reader's situation. */
  audienceLine: string;
}

export interface EventProfile {
  label: string;
  lower: string;
  /** Wording for what a registration accomplishes, e.g. "webinar registrations". */
  focus: string;
  format: string;
  topicsSentence: string;
  landingDescription: string;
  emailIntro: string;
  emailClose: string;
  benefits: string[];
}

export const PROGRAM_PROFILES: Record<Program, ProgramProfile> = {
  ONLINE_MBA: {
    key: 'ONLINE_MBA',
    name: PROGRAM_LABELS.ONLINE_MBA,
    headlineLabel: 'Online MBA',
    shortName: 'Online MBA',
    slug: 'online-mba',
    hashtag: 'OnlineMBA',
    overview:
      'The Online MBA at Connected University is designed for working professionals who want to lead teams, shape strategy and grow into senior roles without pausing their careers.',
    highlights: [
      'Flexible online coursework built around a full-time career',
      'Core curriculum in strategy, finance, marketing and leadership',
      'Electives in digital transformation, analytics and entrepreneurship',
    ],
    audienceLine:
      'Whether you are leading a team today or preparing for your next role, the session will show how the degree fits around a working schedule.',
  },
  MS_COMPUTER_SCIENCE: {
    key: 'MS_COMPUTER_SCIENCE',
    name: PROGRAM_LABELS.MS_COMPUTER_SCIENCE,
    headlineLabel: 'Computer Science MS',
    shortName: 'Computer Science MS',
    slug: 'ms-computer-science',
    hashtag: 'ComputerScience',
    overview:
      'The MS in Computer Science pairs a strong computing core with hands-on software engineering practice for people who want to build systems that matter.',
    highlights: [
      'Coursework in algorithms, distributed systems and software engineering',
      'Online and evening options for working technologists',
      'Capstone project with faculty mentorship',
    ],
    audienceLine:
      'Whether you are a software engineer, a technical lead or moving into computing from another field, you will see how the curriculum connects to the work you want to do next.',
  },
  MS_DATA_SCIENCE: {
    key: 'MS_DATA_SCIENCE',
    name: PROGRAM_LABELS.MS_DATA_SCIENCE,
    headlineLabel: 'Data Science MS',
    shortName: 'Data Science MS',
    slug: 'ms-data-science',
    hashtag: 'DataScience',
    overview:
      'The MS in Data Science blends statistics, machine learning and data engineering so graduates can turn complex data into decisions leaders can trust.',
    highlights: [
      'Foundations in statistics, machine learning and data engineering',
      'Portfolio capstone using realistic datasets',
      'Career preparation for data and analytics roles',
    ],
    audienceLine:
      'If you work with data today or want to move into the field, the session will connect the coursework to the problems you will solve in practice.',
  },
  BUSINESS_ANALYTICS: {
    key: 'BUSINESS_ANALYTICS',
    name: PROGRAM_LABELS.BUSINESS_ANALYTICS,
    headlineLabel: 'Business Analytics MS',
    shortName: 'Business Analytics MS',
    slug: 'ms-business-analytics',
    hashtag: 'BusinessAnalytics',
    overview:
      'The MS in Business Analytics teaches students to translate data into commercial decisions through a mix of analytics methods and business strategy.',
    highlights: [
      'Hands-on labs in forecasting, experimentation and decision modeling',
      'Curriculum that connects data work to business outcomes',
      'Optional industry practicum with partner organizations',
    ],
    audienceLine:
      'For analysts, consultants and early-career managers, the session shows how the program builds the bridge between data and business decisions.',
  },
};

export const EVENT_PROFILES: Record<EventType, EventProfile> = {
  WEBINAR: {
    label: 'Webinar',
    lower: 'webinar',
    focus: 'live webinar registrations',
    format: 'Live online webinar',
    topicsSentence: 'the curriculum, how online classes work and the application steps',
    landingDescription:
      'This live webinar gives you an inside look at the program: how courses are taught, what the weekly workload looks like, and how admissions reviews applications. Bring your questions — the session closes with open Q&A.',
    emailIntro:
      'This session is a practical way to see what the program covers and how it fits your goals.',
    emailClose: 'Seats for the live session are limited so that everyone can ask questions.',
    benefits: [
      'See how the curriculum is taught through a sample class discussion',
      'Hear faculty answer the questions prospective students ask most',
      'Walk through application requirements, deadlines and next steps',
    ],
  },
  VIRTUAL_OPEN_HOUSE: {
    label: 'Virtual Open House',
    lower: 'virtual open house',
    focus: 'virtual open house registrations',
    format: 'Interactive online open house',
    topicsSentence:
      'the student experience, support services and how online learning works day to day',
    landingDescription:
      'Think of this virtual open house as a visit to campus from wherever you are. You will move through an interactive overview of the program, meet faculty and admissions staff, and hear candid answers about balancing school with work and life.',
    emailIntro: 'This open house is a chance to experience the program community before you apply.',
    emailClose:
      'Come with questions — faculty and admissions staff will be available for a live Q&A.',
    benefits: [
      'Explore the student experience and support services in an interactive format',
      'Meet faculty and admissions staff in live breakout rooms',
      'Hear how current students balance coursework with their careers',
    ],
  },
  INFORMATION_SESSION: {
    label: 'Information Session',
    lower: 'information session',
    focus: 'information session sign-ups',
    format: 'Online information session with live Q&A',
    topicsSentence:
      'curriculum, admissions requirements, tuition and the support available to students',
    landingDescription:
      'This information session is a focused, no-pressure way to learn about the program at Connected University. We will cover curriculum, admissions requirements, tuition and the academic support available to students, with time for your questions.',
    emailIntro:
      'This session covers the details prospective students ask about most before applying.',
    emailClose:
      'There is no obligation to apply after attending — it is simply a clear way to get answers.',
    benefits: [
      'Get a clear overview of the curriculum and course sequence',
      'Learn how admissions reviews applications and what to prepare',
      'Ask questions about tuition, scholarships and payment options',
    ],
  },
  PROGRAM_INTRODUCTION: {
    label: 'Program Introduction',
    lower: 'program introduction',
    focus: 'program introduction registrations',
    format: 'Short online overview followed by live Q&A',
    topicsSentence:
      'who the program is designed for, what you will study and how the online learning experience works',
    landingDescription:
      'New to the program? This short introduction explains who it is designed for, what you will study, and how online learning works at Connected University. It is the fastest way to decide whether this is the right next step for you.',
    emailIntro:
      'This short session is designed for anyone who is just starting to explore the program.',
    emailClose: 'Join live to get a straightforward introduction and ask anything on your mind.',
    benefits: [
      'Discover what the program covers and who it is designed for',
      'See a sample of the learning experience and course projects',
      'Find out how to take the first step toward applying',
    ],
  },
  ADMISSIONS_EVENT: {
    label: 'Admissions Event',
    lower: 'admissions event',
    focus: 'admissions event sign-ups',
    format: 'Interactive online admissions session',
    topicsSentence:
      'the application process, what the admissions committee looks for and key deadlines',
    landingDescription:
      'This admissions event walks you through the application from start to finish. You will learn what the admissions committee looks for, how to present your experience, and the timeline for decisions and next steps.',
    emailIntro: 'This event takes the guesswork out of the application process.',
    emailClose: 'Bring your application questions — an admissions advisor will answer them live.',
    benefits: [
      'Understand every part of the application before you start',
      'Get guidance on credentials, résumé and statement of purpose',
      'Ask an admissions advisor your questions live',
    ],
  },
};

/* ------------------------------------------------------------------ */
/* Formatting helpers (timezone-free on purpose)                       */
/* ------------------------------------------------------------------ */

export function parseDateOnly(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function formatDateLong(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateOnly(date));
}

export function formatDateShort(date: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parseDateOnly(date));
}

export function formatTimeLabel(time: string): string {
  const [hourText, minuteText] = time.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function daysUntilEvent(date: string): number {
  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.max(0, Math.round((parseDateOnly(date).getTime() - todayUtc) / 86_400_000));
}

export function timingSentence(daysUntil: number): string {
  if (daysUntil <= 7) return 'The event is about a week away, so launch this channel first.';
  if (daysUntil <= 21)
    return 'The event is a few weeks away, leaving a short runway to build momentum.';
  if (daysUntil <= 45)
    return 'The event is several weeks out, which gives this channel time to build momentum.';
  return 'With more than six weeks to the event, there is room to build awareness before the final reminder push.';
}

export function truncateText(value: string, max: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= max) return normalized;
  const slice = normalized.slice(0, Math.max(0, max - 1));
  const boundary = slice.search(/\s\S*$/);
  const clipped = boundary > 0 ? slice.slice(0, boundary) : slice;
  return `${clipped.trimEnd()}…`;
}

export function allProgramProfileList(): ProgramProfile[] {
  return PROGRAMS.map((program) => PROGRAM_PROFILES[program]);
}
