import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CalendarDays, Check, Clock3 } from 'lucide-react';
import {
  EVENT_TYPE_DESCRIPTIONS,
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  PROGRAM_LABELS,
  PROGRAMS,
  eventBriefSchema,
  type EventBriefInput,
  type EventType,
} from '../../../shared/src';
import { ApiError, getErrorMessage } from '@/lib/api';
import {
  centsToDollarInput,
  formatEventDate,
  formatEventTime,
  isoDateFromNow,
  todayIsoDate,
} from '@/lib/format';
import { Button, Card, Field, Input, Notice, Select, Textarea, cx } from '@/components/ui';

export interface BriefFormDefaults {
  eventType: EventType;
  program: EventBriefInput['program'];
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  targetAudience: string;
  registrationGoal: number;
  paidBudget: number;
}

export const NEW_BRIEF_DEFAULTS: BriefFormDefaults = {
  eventType: 'WEBINAR',
  program: 'ONLINE_MBA',
  eventTitle: '',
  eventDate: isoDateFromNow(35),
  eventTime: '18:00',
  targetAudience: '',
  registrationGoal: 150,
  paidBudget: 4000,
};

const BRIEF_FIELD_NAMES: Array<keyof EventBriefInput> = [
  'eventType',
  'program',
  'eventTitle',
  'eventDate',
  'eventTime',
  'targetAudience',
  'registrationGoal',
  'paidBudget',
];

export function briefToDefaults(campaign: {
  brief: {
    eventType: EventType;
    program: EventBriefInput['program'];
    eventTitle: string;
    eventDate: string;
    eventTime: string;
    targetAudience: string;
    registrationGoal: number;
    paidBudgetCents: number;
  };
}): BriefFormDefaults {
  const { brief } = campaign;
  return {
    eventType: brief.eventType,
    program: brief.program,
    eventTitle: brief.eventTitle,
    eventDate: brief.eventDate,
    eventTime: brief.eventTime,
    targetAudience: brief.targetAudience,
    registrationGoal: brief.registrationGoal,
    paidBudget: brief.paidBudgetCents / 100,
  };
}

export function BriefForm({
  mode,
  defaultValues,
  onSubmit,
  submitLabel,
  submittingLabel,
  onCancel,
  notice,
}: {
  mode: 'create' | 'edit';
  defaultValues: BriefFormDefaults;
  onSubmit: (values: EventBriefInput) => Promise<void>;
  submitLabel: string;
  submittingLabel?: string;
  onCancel?: () => void;
  notice?: ReactNode;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EventBriefInput>({
    resolver: zodResolver(eventBriefSchema),
    defaultValues,
    mode: 'onTouched',
  });

  const eventType = watch('eventType');
  const eventTitle = watch('eventTitle') ?? '';
  const targetAudience = watch('targetAudience') ?? '';
  const eventDate = watch('eventDate');
  const eventTime = watch('eventTime');

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof ApiError) {
        let mapped = false;
        for (const detail of error.details) {
          const root = detail.path.split('.')[0] as keyof EventBriefInput;
          if (BRIEF_FIELD_NAMES.includes(root)) {
            setError(root, { type: 'server', message: detail.message });
            mapped = true;
          }
        }
        setFormError(mapped ? 'Please fix the highlighted fields and try again.' : error.message);
      } else {
        setFormError(getErrorMessage(error));
      }
    }
  });

  const previewDateValid = /^\d{4}-\d{2}-\d{2}$/.test(eventDate ?? '');

  return (
    <form onSubmit={submit} noValidate className="min-w-0 space-y-5">
      {notice}
      {formError ? (
        <Notice tone="error" title="We couldn’t save this brief">
          {formError}
        </Notice>
      ) : null}

      <Card className="overflow-hidden">
        {/* Event & program */}
        <div className="px-5 py-6 sm:px-7">
          <h2 className="text-[15px] font-semibold text-ink-950">Event &amp; program</h2>
          <p className="mt-1 text-[13px] leading-5 text-ink-600">
            Pick the event type and the program it promotes.
          </p>

          <div className="mt-5">
            <p className="mb-2 text-[13px] font-medium text-ink-800" id="event-type-label">
              Event type
            </p>
            <div
              role="radiogroup"
              aria-labelledby="event-type-label"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3"
            >
              {EVENT_TYPES.map((option) => {
                const selected = eventType === option;
                return (
                  <label
                    key={option}
                    className={cx(
                      'group relative flex h-full min-w-0 cursor-pointer gap-2.5 rounded-xl border p-3.5 transition-colors duration-150 focus-within:ring-2 focus-within:ring-brand-500/40',
                      selected
                        ? 'border-brand-600 bg-brand-50/60 ring-1 ring-brand-600'
                        : 'border-line bg-surface hover:border-line-strong hover:bg-canvas/50',
                    )}
                  >
                    <input
                      type="radio"
                      value={option}
                      className="peer sr-only"
                      {...register('eventType')}
                    />
                    <span
                      className={cx(
                        'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                        selected
                          ? 'border-brand-700 bg-brand-700 text-white'
                          : 'border-line-strong bg-surface',
                      )}
                      aria-hidden="true"
                    >
                      {selected ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} /> : null}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={cx(
                          'block text-[13.5px] font-semibold',
                          selected ? 'text-brand-900' : 'text-ink-900',
                        )}
                      >
                        {EVENT_TYPE_LABELS[option]}
                      </span>
                      <span className="mt-0.5 block text-xs leading-[1.45] text-ink-500">
                        {EVENT_TYPE_DESCRIPTIONS[option]}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {errors.eventType ? (
              <p className="mt-1.5 text-xs text-signal-red" role="alert">
                {errors.eventType.message}
              </p>
            ) : null}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Academic program" htmlFor="program" error={errors.program?.message}>
              <Select id="program" invalid={Boolean(errors.program)} {...register('program')}>
                {PROGRAMS.map((program) => (
                  <option key={program} value={program}>
                    {PROGRAM_LABELS[program]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Event title"
              htmlFor="eventTitle"
              error={errors.eventTitle?.message}
              hint={errors.eventTitle ? undefined : 'Used as the campaign name and ad headline.'}
              action={
                <span
                  className={cx(
                    'text-[11px] tabular-nums',
                    eventTitle.length > 120 ? 'text-signal-red' : 'text-ink-400',
                  )}
                >
                  {eventTitle.length}/120
                </span>
              }
            >
              <Input
                id="eventTitle"
                placeholder="e.g. Online MBA Admissions Webinar"
                maxLength={140}
                invalid={Boolean(errors.eventTitle)}
                {...register('eventTitle')}
              />
            </Field>
          </div>
        </div>

        <div className="h-px bg-line" />

        {/* Date & audience */}
        <div className="px-5 py-6 sm:px-7">
          <h2 className="text-[15px] font-semibold text-ink-950">Date &amp; audience</h2>
          <p className="mt-1 text-[13px] leading-5 text-ink-600">
            When is the event, and who should we reach?
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_220px]">
            <Field
              label="Event date"
              htmlFor="eventDate"
              error={errors.eventDate?.message}
              hint={
                errors.eventDate
                  ? undefined
                  : previewDateValid
                    ? `Attendees see: ${formatEventDate(eventDate, { weekday: true })}`
                    : 'Choose the day of the event.'
              }
            >
              <div className="relative">
                <Input
                  id="eventDate"
                  type="date"
                  min={todayIsoDate()}
                  invalid={Boolean(errors.eventDate)}
                  className="pr-10"
                  {...register('eventDate')}
                />
                <CalendarDays
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                  aria-hidden="true"
                />
              </div>
            </Field>

            <Field
              label="Event time"
              htmlFor="eventTime"
              error={errors.eventTime?.message}
              hint={
                errors.eventTime
                  ? undefined
                  : eventTime
                    ? `Local time: ${formatEventTime(eventTime)}`
                    : 'Choose a start time.'
              }
            >
              <div className="relative">
                <Input
                  id="eventTime"
                  type="time"
                  invalid={Boolean(errors.eventTime)}
                  className="pr-10"
                  {...register('eventTime')}
                />
                <Clock3
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                  aria-hidden="true"
                />
              </div>
            </Field>
          </div>

          <div className="mt-4">
            <Field
              label="Target audience"
              htmlFor="targetAudience"
              error={errors.targetAudience?.message}
              hint={
                errors.targetAudience
                  ? undefined
                  : 'Experience level, goals and interests. Used in recommendations and ad copy.'
              }
              action={
                <span
                  className={cx(
                    'text-[11px] tabular-nums',
                    targetAudience.length > 400 ? 'text-signal-red' : 'text-ink-400',
                  )}
                >
                  {targetAudience.length}/400
                </span>
              }
            >
              <Textarea
                id="targetAudience"
                rows={3}
                maxLength={440}
                placeholder="e.g. Working professionals with 3+ years of experience who are considering a part-time MBA to move into leadership."
                invalid={Boolean(errors.targetAudience)}
                {...register('targetAudience')}
              />
            </Field>
          </div>
        </div>

        <div className="h-px bg-line" />

        {/* Goal & budget */}
        <div className="px-5 py-6 sm:px-7">
          <h2 className="text-[15px] font-semibold text-ink-950">Goal &amp; budget</h2>
          <p className="mt-1 text-[13px] leading-5 text-ink-600">
            Set a registration target and the paid budget to divide.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="Registration goal"
              htmlFor="registrationGoal"
              error={errors.registrationGoal?.message}
              hint={errors.registrationGoal ? undefined : '1–100,000 registrations.'}
            >
              <Input
                id="registrationGoal"
                type="number"
                inputMode="numeric"
                min={1}
                max={100000}
                step={1}
                invalid={Boolean(errors.registrationGoal)}
                suffix="registrations"
                {...register('registrationGoal')}
              />
            </Field>

            <Field
              label="Paid marketing budget"
              htmlFor="paidBudget"
              error={errors.paidBudget?.message}
              hint={errors.paidBudget ? undefined : '$100–$1,000,000. Organic social is free.'}
            >
              <Input
                id="paidBudget"
                type="number"
                inputMode="decimal"
                min={100}
                max={1000000}
                step="0.01"
                prefix="$"
                invalid={Boolean(errors.paidBudget)}
                suffix="USD"
                {...register('paidBudget')}
              />
            </Field>
          </div>

          {mode === 'create' && !errors.paidBudget ? (
            <p className="mt-3 text-xs leading-5 text-ink-500">
              Starts at ${centsToDollarInput(Math.round(Number(defaultValues.paidBudget) * 100))}{' '}
              and a goal of {defaultValues.registrationGoal} registrations. Change either to match
              your event.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line bg-canvas/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-7">
          {onCancel ? (
            <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
          ) : null}
          <Button
            type="submit"
            size="lg"
            loading={isSubmitting}
            icon={!isSubmitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : undefined}
          >
            {isSubmitting ? (submittingLabel ?? 'Saving…') : submitLabel}
          </Button>
        </div>
      </Card>
    </form>
  );
}
