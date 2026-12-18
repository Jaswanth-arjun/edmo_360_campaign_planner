import { z } from 'zod';
import { BRIEF_LIMITS, EVENT_TYPES, PROGRAMS } from './constants';

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const hasAtMostTwoDecimals = (value: number): boolean =>
  Math.abs(Math.round(value * 100) - value * 100) < 1e-6;

export const eventBriefSchema = z.object({
  eventType: z.enum(EVENT_TYPES, {
    errorMap: () => ({ message: 'Choose an event type.' }),
  }),
  program: z.enum(PROGRAMS, {
    errorMap: () => ({ message: 'Choose an academic program.' }),
  }),
  eventTitle: z
    .string({ required_error: 'Give the event a title.' })
    .trim()
    .min(BRIEF_LIMITS.eventTitleMin, 'Use at least 4 characters for the event title.')
    .max(BRIEF_LIMITS.eventTitleMax, 'Keep the event title to 120 characters or fewer.'),
  eventDate: z
    .string({ required_error: 'Choose an event date.' })
    .refine(isValidCalendarDate, 'Enter a valid date.')
    .refine((value) => value >= todayUtcIso(), 'The event date must be today or later.'),
  eventTime: z
    .string({ required_error: 'Choose an event time.' })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid time (HH:MM).'),
  targetAudience: z
    .string({ required_error: 'Describe the target audience.' })
    .trim()
    .min(
      BRIEF_LIMITS.targetAudienceMin,
      'Describe the audience in at least 10 characters so recommendations can be tailored.',
    )
    .max(
      BRIEF_LIMITS.targetAudienceMax,
      'Keep the audience description to 400 characters or fewer.',
    ),
  registrationGoal: z.coerce
    .number({ invalid_type_error: 'Enter a registration goal.' })
    .int('The registration goal must be a whole number.')
    .min(BRIEF_LIMITS.registrationGoalMin, 'The registration goal must be at least 1.')
    .max(BRIEF_LIMITS.registrationGoalMax, 'The registration goal must be 100,000 or fewer.'),
  paidBudget: z.coerce
    .number({ invalid_type_error: 'Enter a paid marketing budget.' })
    .min(100, 'The paid marketing budget must be at least $100.')
    .max(
      BRIEF_LIMITS.budgetMaxDollars,
      `The paid marketing budget must be $${BRIEF_LIMITS.budgetMaxDollars.toLocaleString('en-US')} or less.`,
    )
    .refine(hasAtMostTwoDecimals, 'Enter a budget with at most two decimal places.'),
});

export type EventBriefInput = z.infer<typeof eventBriefSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateRecommendationsSchema = z.object({
  recommendations: z
    .array(
      z.object({
        id: z.string().min(1),
        isSelected: z.boolean(),
        allocatedBudgetCents: z
          .number({ invalid_type_error: 'Budget must be a number.' })
          .int('Budget must be a whole number of cents.')
          .min(0, 'Budget cannot be negative.')
          .max(100_000_000, 'Budget is too large.'),
      }),
    )
    .min(1, 'At least one recommendation is required.')
    .max(12, 'Too many recommendations.'),
});

export type UpdateRecommendationsInput = z.infer<typeof updateRecommendationsSchema>;

export const updateAssetSchema = z.object({
  content: z.unknown().refine((value) => value !== undefined, 'Content is required.'),
  changeNote: z
    .string()
    .trim()
    .max(300, 'Keep the change note to 300 characters or fewer.')
    .optional(),
});

export const registrationSubmissionSchema = z.object({
  fullName: z
    .string({ required_error: 'Enter your full name.' })
    .trim()
    .min(2, 'Enter your full name.')
    .max(120, 'Name is too long.'),
  email: z
    .string({ required_error: 'Enter your email address.' })
    .trim()
    .email('Enter a valid email address.')
    .max(200, 'Email address is too long.'),
  phone: z.string().trim().max(40, 'Phone number is too long.').optional().or(z.literal('')),
  programInterest: z
    .string()
    .trim()
    .max(120, 'Program interest is too long.')
    .optional()
    .or(z.literal('')),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Email consent is required to register.' }),
  }),
});

export type RegistrationSubmissionInput = z.infer<typeof registrationSubmissionSchema>;

export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export function centsToDollars(cents: number): number {
  return Math.round(cents) / 100;
}
