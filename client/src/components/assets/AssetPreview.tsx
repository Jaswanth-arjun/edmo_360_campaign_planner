import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Eye,
  Globe,
  Heart,
  MessageCircle,
  Search,
  Send,
  ThumbsUp,
} from 'lucide-react';
import {
  GOOGLE_DESCRIPTION_MAX_CHARS,
  GOOGLE_HEADLINE_MAX_CHARS,
  countCharacters,
  type AssetDto,
  type EmailAdCopy,
  type FormFieldKey,
  type GoogleSearchAdCopy,
  type LandingPageContent,
  type LinkedInAdCopy,
  type MetaAdCopy,
  type OrganicSocialAdCopy,
  type RegistrationFormContent,
  type RegistrationFormField,
  type RetargetingAdCopy,
} from '../../../../shared/src';
import { Button, Field, Input, Notice, Select, cx } from '@/components/ui';
import { ApiError, apiRequest, getErrorMessage } from '@/lib/api';
import {
  getEmailContent,
  getFormContent,
  getGoogleContent,
  getLandingContent,
  getLinkedInContent,
  getMetaContent,
  getOrganicContent,
  getRetargetingContent,
} from '@/lib/assetContent';

/* ------------------------------------------------------------------ */
/* Preview frame                                                        */
/* ------------------------------------------------------------------ */

function PreviewFrame({
  label,
  children,
  dark = false,
  maxWidth = 'max-w-[560px]',
}: {
  label: string;
  children: ReactNode;
  dark?: boolean;
  maxWidth?: string;
}) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-600">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </p>
        <span className="text-[11px] text-ink-500">
          Illustrative placement preview · buttons inside are visual only unless noted
        </span>
      </div>
      <div
        className={cx(
          'rounded-xl border border-line p-4 sm:p-6',
          dark ? 'bg-ink-900' : 'bg-canvas',
        )}
      >
        <div className={cx('mx-auto', maxWidth)}>{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Paid social                                                          */
/* ------------------------------------------------------------------ */

function MetaPreview({ content }: { content: MetaAdCopy }) {
  return (
    <PreviewFrame label="Facebook & Instagram feed placement">
      <div className="overflow-hidden rounded-xl border border-[#DADDE1] bg-white shadow-sm">
        <div className="flex items-start gap-2.5 px-3.5 pb-2 pt-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-800 text-[12px] font-bold text-brand-50">
            CU
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold leading-4 text-[#050505]">
              Connected University
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-[#65676B]">
              Sponsored · <Globe className="h-2.5 w-2.5" aria-hidden="true" />
            </p>
          </div>
          <span className="text-base leading-none text-[#65676B]" aria-hidden="true">
            ···
          </span>
        </div>
        {content.primaryText.trim() ? (
          <p className="whitespace-pre-line break-words px-3.5 pb-3 text-[13.5px] leading-5 text-[#050505]">
            {content.primaryText}
          </p>
        ) : (
          <p className="px-3.5 pb-3 text-[13px] italic text-[#65676B]">
            Primary text will appear here.
          </p>
        )}
        <div className="border-t border-[#DADDE1]">
          <div className="flex aspect-[1.91/1] items-end bg-gradient-to-br from-brand-700 via-brand-900 to-[#0B1F19] p-4">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E7B48A]">
                Connected University
              </p>
              <p className="editorial mt-1 break-words text-[22px] font-medium leading-[1.15] text-white">
                {content.headline || 'Your headline'}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 bg-[#F0F2F5] px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-[#65676B]">
                events.connected.edu
              </p>
              <p className="truncate text-[14px] font-semibold text-[#050505]">
                {content.headline || 'Your headline'}
              </p>
              <p className="truncate text-[12px] text-[#65676B]">
                {content.description || 'Your link description'}
              </p>
            </div>
            <span className="flex shrink-0 items-center gap-1 rounded-md bg-[#E4E6EB] px-3 py-1.5 text-[12.5px] font-semibold text-[#050505]">
              {content.callToAction || 'Learn more'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </PreviewFrame>
  );
}

function LinkedInPreview({ content }: { content: LinkedInAdCopy }) {
  return (
    <PreviewFrame label="LinkedIn sponsored feed placement">
      <div className="overflow-hidden rounded-xl border border-[#D6D6D6] bg-white shadow-sm">
        <div className="flex items-start gap-2.5 p-3.5 pb-2">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-brand-800 text-[13px] font-bold text-brand-50">
            CU
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold leading-4 text-[#191919]">
              Connected University
            </p>
            <p className="mt-0.5 text-[11.5px] leading-4 text-[#666666]">
              Higher Education · 12,480 followers
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#666666]">Promoted</p>
          </div>
          <span className="text-base leading-none text-[#666666]" aria-hidden="true">
            ···
          </span>
        </div>
        {content.introText.trim() ? (
          <p className="whitespace-pre-line break-words px-3.5 pb-3 text-[13.5px] leading-5 text-[#191919]">
            {content.introText}
          </p>
        ) : (
          <p className="px-3.5 pb-3 text-[13px] italic text-[#666666]">
            Intro text will appear here.
          </p>
        )}
        <div className="flex aspect-[1.91/1] items-end bg-gradient-to-br from-[#0F2E4F] via-brand-900 to-brand-950 p-4">
          <p className="editorial max-w-[85%] break-words text-[22px] font-medium leading-[1.15] text-white">
            {content.headline || 'Your headline'}
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-[#E0E0E0] bg-[#F4F2EE] px-3.5 py-3">
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-[#191919]">
              {content.headline || 'Your headline'}
            </p>
            <p className="truncate text-[12px] text-[#666666]">
              {content.description || 'Your link description'}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[#0A66C2] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#0A66C2]">
            {content.callToAction || 'Learn more'}
          </span>
        </div>
        <div className="flex items-center gap-4 border-t border-[#E0E0E0] px-3.5 py-2 text-[12px] font-semibold text-[#666666]">
          <span className="flex items-center gap-1.5">
            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" /> Like
          </span>
          <span className="flex items-center gap-1.5">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> Comment
          </span>
          <span className="flex items-center gap-1.5">
            <Send className="h-3.5 w-3.5" aria-hidden="true" /> Repost
          </span>
        </div>
      </div>
    </PreviewFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Google Search                                                        */
/* ------------------------------------------------------------------ */

function displayHost(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch {
    return url || 'www.connected.edu';
  }
}

function GooglePreview({ content }: { content: GoogleSearchAdCopy }) {
  const titleText = content.headlines.filter((line) => line.trim().length > 0).join(' | ');
  const descriptionText = content.descriptions.filter((line) => line.trim().length > 0).join(' ');

  return (
    <PreviewFrame label="Google Search results placement">
      <div className="rounded-xl border border-[#DADCE0] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center gap-2 rounded-full border border-[#DADCE0] px-4 py-2.5 shadow-[0_1px_4px_rgba(32,33,36,0.08)]">
          <Search className="h-4 w-4 shrink-0 text-[#70757A]" aria-hidden="true" />
          <span className="truncate text-[13.5px] text-[#202124]">
            connected university admissions event
          </span>
        </div>

        <div className="mt-5 rounded-lg px-0.5 py-1 sm:px-1">
          <div className="flex items-center gap-1.5 text-[12px] leading-5">
            <span className="font-bold text-[#202124]">Sponsored</span>
            <span className="text-[#70757A]">·</span>
            <span className="truncate font-medium text-[#202124]">
              {displayHost(content.finalUrl)}
            </span>
          </div>
          <p className="mt-0.5 break-words text-[19px] leading-[1.3] text-[#1A0DAB] sm:text-[20px]">
            {titleText || 'Your headlines will be combined here'}
          </p>
          <p className="mt-1 break-words text-[13.5px] leading-[1.55] text-[#4D5156]">
            {descriptionText || 'Your descriptions will be combined here.'}
          </p>
        </div>

        <div className="mt-5 border-t border-[#E8EAED] pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
            Assets in rotation · {content.headlines.length}/{content.descriptions.length} headlines
            / descriptions
          </p>
          <ul className="mt-2.5 space-y-1.5">
            {content.headlines.map((headline, index) => {
              const count = countCharacters(headline);
              const over = count > GOOGLE_HEADLINE_MAX_CHARS;
              return (
                <li
                  key={`h-${index}`}
                  className="flex items-baseline justify-between gap-3 text-[12.5px]"
                >
                  <span
                    className={cx('min-w-0 break-words', over ? 'text-signal-red' : 'text-ink-700')}
                  >
                    <span className="mr-1.5 font-mono text-[10.5px] text-ink-400">
                      H{index + 1}
                    </span>
                    {headline || <em className="text-ink-400">Empty headline</em>}
                  </span>
                  <span
                    className={cx(
                      'shrink-0 font-mono text-[11px] tabular-nums',
                      over ? 'font-semibold text-signal-red' : 'text-ink-500',
                    )}
                  >
                    {count}/{GOOGLE_HEADLINE_MAX_CHARS}
                  </span>
                </li>
              );
            })}
            {content.descriptions.map((description, index) => {
              const count = countCharacters(description);
              const over = count > GOOGLE_DESCRIPTION_MAX_CHARS;
              return (
                <li
                  key={`d-${index}`}
                  className="flex items-baseline justify-between gap-3 text-[12.5px]"
                >
                  <span
                    className={cx('min-w-0 break-words', over ? 'text-signal-red' : 'text-ink-700')}
                  >
                    <span className="mr-1.5 font-mono text-[10.5px] text-ink-400">
                      D{index + 1}
                    </span>
                    {description || <em className="text-ink-400">Empty description</em>}
                  </span>
                  <span
                    className={cx(
                      'shrink-0 font-mono text-[11px] tabular-nums',
                      over ? 'font-semibold text-signal-red' : 'text-ink-500',
                    )}
                  >
                    {count}/{GOOGLE_DESCRIPTION_MAX_CHARS}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </PreviewFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Retargeting & organic                                                */
/* ------------------------------------------------------------------ */

function RetargetingPreview({ content }: { content: RetargetingAdCopy }) {
  return (
    <PreviewFrame label="Display & social retargeting placement">
      <div className="mx-auto w-full max-w-[336px] overflow-hidden rounded-xl border border-brand-800 bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 shadow-card">
        <div className="flex items-center justify-between px-4 pt-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E7B48A]">
            Connected University
          </span>
          <span className="rounded-sm border border-white/20 px-1.5 py-0.5 text-[9px] leading-none text-white/60">
            Ad
          </span>
        </div>
        <div className="px-4 pb-4 pt-3">
          <p className="editorial break-words text-[24px] font-medium leading-[1.15] text-white">
            {content.headline || 'Your headline'}
          </p>
          <p className="mt-2.5 whitespace-pre-line break-words text-[13px] leading-5 text-brand-50/75">
            {content.supportingMessage || 'Your supporting message will appear here.'}
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#E7B48A] px-3.5 py-2 text-[13px] font-semibold text-brand-950">
            {content.callToAction || 'Learn more'}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </PreviewFrame>
  );
}

function OrganicPreview({ content }: { content: OrganicSocialAdCopy }) {
  return (
    <PreviewFrame label="Organic social post">
      <div className="overflow-hidden rounded-xl border border-[#DBDBDB] bg-white shadow-sm">
        <div className="flex items-center gap-2.5 px-3.5 py-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-[#F9CE34] via-[#EE2A7B] to-[#6228D7] p-[2px]">
            <span className="flex h-full w-full items-center justify-center rounded-full bg-brand-800 text-[10px] font-bold text-white">
              CU
            </span>
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[13px] font-semibold text-[#262626]">connecteduniversity</p>
            <p className="text-[11px] text-[#737373]">Original post · Connected University</p>
          </div>
          <span className="text-base leading-none text-[#262626]" aria-hidden="true">
            ···
          </span>
        </div>

        <div className="relative flex aspect-square items-end bg-gradient-to-br from-brand-700 via-brand-900 to-[#0B1F19] p-5">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_15%,rgba(231,180,138,0.35),transparent_50%)]"
            aria-hidden="true"
          />
          <div className="relative">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E7B48A]">
              You’re invited
            </p>
            <p className="editorial mt-2 max-w-[85%] break-words text-[28px] font-medium leading-[1.1] text-white">
              {content.headline || 'Your headline'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between px-3.5 pt-2.5">
          <div className="flex items-center gap-4 text-[#262626]" aria-hidden="true">
            <Heart className="h-[22px] w-[22px]" />
            <MessageCircle className="h-[22px] w-[22px]" />
            <Send className="h-[22px] w-[22px]" />
          </div>
          <Bookmark className="h-[22px] w-[22px] text-[#262626]" aria-hidden="true" />
        </div>

        <div className="px-3.5 pb-4 pt-2.5">
          <p className="text-[12px] text-[#737373]">
            Liked by connected.university and 1,284 others
          </p>
          <p className="mt-2 whitespace-pre-line break-words text-[13px] leading-[1.5] text-[#262626]">
            <span className="mr-1.5 font-semibold">connecteduniversity</span>
            {content.caption || 'Your caption will appear here.'}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#00376B]">
            {content.callToAction || 'Register via link in bio'}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </p>
        </div>
      </div>
    </PreviewFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Email                                                                */
/* ------------------------------------------------------------------ */

function EmailPreview({ content }: { content: EmailAdCopy }) {
  return (
    <PreviewFrame label="Email client preview">
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
        <div className="flex items-center gap-2 border-b border-line bg-canvas/80 px-4 py-2.5">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E5745F]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#E6B450]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#5BB37A]" />
          </span>
          <span className="ml-2 text-[11.5px] font-medium text-ink-500">
            Inbox · Connected University
          </span>
        </div>
        <div className="px-5 pb-6 pt-5 sm:px-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-copper-600">
            Email campaign
          </p>
          <h3 className="mt-1.5 break-words text-[21px] font-semibold leading-snug tracking-[-0.015em] text-ink-950">
            {content.subject || 'Your subject line'}
          </h3>
          <div className="mt-4 flex items-start gap-3 border-b border-line pb-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-800 text-[12px] font-bold text-brand-50">
              CU
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] leading-5 text-ink-900">
                <span className="font-semibold">Connected University</span>{' '}
                <span className="text-ink-500">&lt;admissions@connected.edu&gt;</span>
              </p>
              <p className="text-xs text-ink-500">to you · 9:41 AM</p>
            </div>
          </div>
          {content.previewText ? (
            <p className="mt-3 border-l-2 border-line pl-3 text-xs italic leading-5 text-ink-500">
              {content.previewText}
            </p>
          ) : null}
          <div className="mt-4 whitespace-pre-line break-words text-[14px] leading-7 text-ink-800">
            {content.body || 'Your email body will appear here.'}
          </div>
        </div>
      </div>
    </PreviewFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Landing page                                                         */
/* ------------------------------------------------------------------ */

function LandingPreview({ content }: { content: LandingPageContent }) {
  return (
    <PreviewFrame label="Landing page preview" maxWidth="max-w-[940px]" dark>
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
        <div className="relative overflow-hidden bg-brand-900 px-6 py-10 text-white sm:px-11 sm:py-14">
          <div
            className="dot-grid pointer-events-none absolute inset-0 opacity-70"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-24 -top-28 h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle_at_center,rgba(184,106,52,0.4),transparent_62%)]"
            aria-hidden="true"
          />
          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E7B48A]">
              Connected University · {content.programInfo.name || 'Academic program'}
            </p>
            <h2 className="editorial mt-4 max-w-2xl break-words text-[32px] font-medium leading-[1.1] tracking-[-0.01em] sm:text-[42px]">
              {content.heroHeadline || 'Your hero headline'}
            </h2>
            <p className="mt-4 max-w-xl break-words text-[15px] leading-7 text-brand-50/75">
              {content.heroSubheadline || 'Your hero subheadline will appear here.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <span className="inline-flex items-center gap-2 rounded-lg bg-[#E7B48A] px-5 py-3 text-sm font-semibold text-brand-950">
                {content.callToAction.label || 'Register now'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="flex items-center gap-2 text-[13px] text-brand-50/75">
                <CalendarDays className="h-4 w-4 text-[#E7B48A]" aria-hidden="true" />
                {content.dateTimeInfo.date || 'Event date'} ·{' '}
                {content.dateTimeInfo.time || 'Event time'}
              </span>
            </div>
            {content.callToAction.supportingText ? (
              <p className="mt-3 max-w-md text-xs leading-5 text-brand-50/55">
                {content.callToAction.supportingText}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-8 px-6 py-8 sm:px-11 sm:py-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-8">
            <section>
              <h3 className="editorial text-[24px] font-medium text-ink-950">About this event</h3>
              <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-ink-700">
                {content.eventDescription || 'Your event description will appear here.'}
              </p>
            </section>
            <section>
              <h3 className="editorial text-[24px] font-medium text-ink-950">Why attend</h3>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {content.benefits.length === 0 ? (
                  <li className="text-sm italic text-ink-500">Add at least one benefit.</li>
                ) : (
                  content.benefits.map((benefit, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2.5 text-sm leading-6 text-ink-700"
                    >
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0 text-brand-700"
                        aria-hidden="true"
                      />
                      <span className="break-words">{benefit}</span>
                    </li>
                  ))
                )}
              </ul>
            </section>
          </div>

          <aside className="min-w-0 space-y-4">
            <div className="rounded-xl border border-line bg-canvas/70 p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-copper-600">
                Program
              </p>
              <h3 className="mt-1.5 break-words text-[17px] font-semibold text-ink-950">
                {content.programInfo.name || 'Program name'}
              </h3>
              <p className="mt-2 break-words text-[13px] leading-6 text-ink-600">
                {content.programInfo.overview || 'Program overview will appear here.'}
              </p>
              {content.programInfo.highlights.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {content.programInfo.highlights.map((highlight, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2 text-[13px] leading-5 text-ink-700"
                    >
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700"
                        aria-hidden="true"
                      />
                      <span className="break-words">{highlight}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="rounded-xl bg-brand-900 p-5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E7B48A]">
                Event details
              </p>
              <dl className="mt-2.5 space-y-2 text-[13px]">
                <div className="flex items-center gap-2">
                  <CalendarDays
                    className="h-3.5 w-3.5 shrink-0 text-[#E7B48A]"
                    aria-hidden="true"
                  />
                  <dt className="sr-only">Date</dt>
                  <dd className="break-words">{content.dateTimeInfo.date || 'Event date'}</dd>
                </div>
                <div className="flex items-center gap-2">
                  <Clock3 className="h-3.5 w-3.5 shrink-0 text-[#E7B48A]" aria-hidden="true" />
                  <dt className="sr-only">Time</dt>
                  <dd className="break-words">{content.dateTimeInfo.time || 'Event time'}</dd>
                </div>
              </dl>
              <span className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E7B48A] px-4 py-2.5 text-[13px] font-semibold text-brand-950">
                {content.callToAction.label || 'Register now'}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </aside>
        </div>

        <div className="border-t border-line px-6 py-8 sm:px-11">
          <h3 className="editorial text-[22px] font-medium text-ink-950">Key information</h3>
          <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {content.keyInformation.length === 0 ? (
              <p className="text-sm italic text-ink-500">Add at least one key information item.</p>
            ) : (
              content.keyInformation.map((item, index) => (
                <div key={index} className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
                    {item.label || 'Label'}
                  </dt>
                  <dd className="mt-1 break-words text-sm leading-6 text-ink-800">
                    {item.value || 'Detail'}
                  </dd>
                </div>
              ))
            )}
          </dl>
        </div>

        <div className="border-t border-line bg-canvas/70 px-6 py-9 text-center sm:px-11">
          <p className="editorial text-[24px] font-medium text-ink-950">
            {content.callToAction.label || 'Register now'}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-6 text-ink-600">
            {content.callToAction.supportingText || 'Supporting text for the call to action.'}
          </p>
          <span className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white">
            {content.callToAction.label || 'Register now'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </PreviewFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Registration form (wired to the API)                                 */
/* ------------------------------------------------------------------ */

interface FormValues {
  fullName: string;
  email: string;
  phone: string;
  programInterest: string;
}

const EMPTY_VALUES: FormValues = { fullName: '', email: '', phone: '', programInterest: '' };

interface RegistrationResponse {
  registrationId: string;
  source: 'PREVIEW' | 'LAUNCHED';
  message: string;
}

function FormFieldPreview({
  field,
  value,
  onChange,
  error,
  disabled,
}: {
  field: RegistrationFormField;
  value: string;
  onChange: (next: string) => void;
  error?: string;
  disabled: boolean;
}) {
  const id = `registration-field-${field.key}`;
  const label = (
    <>
      {field.label || 'Untitled field'}
      {field.required ? (
        <span className="ml-0.5 text-signal-red" aria-hidden="true">
          *
        </span>
      ) : (
        <span className="ml-1.5 text-xs font-normal text-ink-500">Optional</span>
      )}
    </>
  );

  if (field.type === 'select') {
    return (
      <Field label={label} htmlFor={id} error={error}>
        <Select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          invalid={Boolean(error)}
          aria-required={field.required || undefined}
        >
          <option value="">{field.placeholder || 'Choose an option'}</option>
          {(field.options ?? []).map((option, index) => (
            <option key={`${option}-${index}`} value={option}>
              {option || `Option ${index + 1}`}
            </option>
          ))}
        </Select>
      </Field>
    );
  }

  return (
    <Field label={label} htmlFor={id} error={error}>
      <Input
        id={id}
        type={field.type === 'email' ? 'email' : field.type === 'tel' ? 'tel' : 'text'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        invalid={Boolean(error)}
        placeholder={field.placeholder}
        autoComplete={
          field.key === 'fullName'
            ? 'name'
            : field.key === 'email'
              ? 'email'
              : field.key === 'phone'
                ? 'tel'
                : undefined
        }
        aria-required={field.required || undefined}
      />
    </Field>
  );
}

export function RegistrationFormPreview({
  campaignId,
  content,
  dirty = false,
  launched = false,
}: {
  campaignId: string;
  content: RegistrationFormContent;
  dirty?: boolean;
  launched?: boolean;
}) {
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<RegistrationResponse | null>(null);
  const [apiError, setApiError] = useState<{
    message: string;
    details: Array<{ path: string; message: string }>;
  } | null>(null);

  const hasField = (key: FormFieldKey) => content.fields.some((field) => field.key === key);

  const clearError = (key: string) => {
    setErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const setFieldValue = (key: FormFieldKey, value: string) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    clearError(key);
  };

  const validate = (): Record<string, string> => {
    const next: Record<string, string> = {};
    for (const field of content.fields) {
      const raw = (values[field.key] ?? '').trim();
      if (field.required && !raw) {
        next[field.key] = `${field.label || 'This field'} is required.`;
        continue;
      }
      if (field.key === 'email' && raw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
        next.email = 'Enter a valid email address.';
      }
      if (
        field.key === 'programInterest' &&
        raw &&
        field.options &&
        field.options.length > 0 &&
        !field.options.includes(raw)
      ) {
        next.programInterest = 'Choose a valid option from the list.';
      }
    }
    if (!content.emailConsent) {
      next.emailConsent =
        'This form has no email consent checkbox, so registrations are blocked until one is added and required.';
    } else if (content.emailConsent.required && !consent) {
      next.emailConsent = 'Please tick the email consent box to continue.';
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setResult(null);
    setApiError(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        consent,
      };
      if (hasField('phone') && values.phone.trim()) payload.phone = values.phone.trim();
      if (hasField('programInterest') && values.programInterest.trim()) {
        payload.programInterest = values.programInterest.trim();
      }
      const response = await apiRequest<RegistrationResponse>(
        `/campaigns/${campaignId}/registrations`,
        {
          method: 'POST',
          body: payload,
        },
      );
      setResult(response);
      setValues(EMPTY_VALUES);
      setConsent(false);
      setErrors({});
    } catch (error) {
      if (error instanceof ApiError) {
        setApiError({ message: error.message, details: error.details });
      } else {
        setApiError({ message: getErrorMessage(error), details: [] });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="rounded-xl border border-line bg-white p-6 shadow-card sm:p-8">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-signal-greenSoft text-signal-green">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-signal-green">
          {result.source === 'LAUNCHED'
            ? 'Simulated registration recorded'
            : 'Preview registration captured'}
        </p>
        <h3 className="mt-1 text-[20px] font-semibold tracking-[-0.015em] text-ink-950">
          {content.title || 'Registration'}
        </h3>
        <p className="mt-3 text-sm leading-6 text-ink-700">{result.message}</p>
        <p className="mt-2 break-all text-xs leading-5 text-ink-500">
          Reference <span className="font-mono text-ink-700">{result.registrationId}</span> · source{' '}
          {result.source}.{' '}
          {result.source === 'PREVIEW'
            ? 'Stored as a preview registration only — nothing was sent to a CRM or inbox.'
            : 'The campaign is launched in simulation only — no real systems were contacted.'}
        </p>
        <Button
          variant="secondary"
          className="mt-5"
          onClick={() => {
            setResult(null);
            setApiError(null);
          }}
        >
          Submit another registration
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-line bg-white p-5 shadow-card sm:p-7"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-copper-600">
        {launched ? 'Simulated live registration form' : 'Registration form preview'}
      </p>
      <h3 className="mt-1.5 text-[21px] font-semibold tracking-[-0.015em] text-ink-950">
        {content.title || 'Registration form'}
      </h3>
      {content.description ? (
        <p className="mt-1.5 text-[13.5px] leading-6 text-ink-600">{content.description}</p>
      ) : null}

      {dirty ? (
        <p className="mt-3 rounded-lg border border-[#F3E2C4] bg-signal-amberSoft/60 px-3 py-2 text-xs leading-5 text-ink-700">
          Previewing unsaved edits. Submissions are validated against the saved form configuration.
        </p>
      ) : null}

      {content.fields.length === 0 ? (
        <Notice tone="error" className="mt-4">
          This form has no fields, so it cannot accept registrations. Add fields in the editor.
        </Notice>
      ) : (
        <div className="mt-5 space-y-4">
          {content.fields.map((field, index) => (
            <FormFieldPreview
              key={`${field.key}-${index}`}
              field={field}
              value={values[field.key] ?? ''}
              onChange={(value) => setFieldValue(field.key, value)}
              error={errors[field.key]}
              disabled={submitting}
            />
          ))}
        </div>
      )}

      {content.emailConsent ? (
        <div className="mt-5">
          <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-5 text-ink-700">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => {
                setConsent(event.target.checked);
                clearError('emailConsent');
              }}
              disabled={submitting}
              aria-label={content.emailConsent.label || 'Email consent'}
              aria-invalid={Boolean(errors.emailConsent) || undefined}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-line-strong accent-brand-700"
            />
            <span>
              {content.emailConsent.label || 'I agree to receive emails about this event.'}{' '}
              {content.emailConsent.required ? (
                <span className="text-signal-red" aria-hidden="true">
                  *
                </span>
              ) : (
                <span className="text-xs text-ink-500">(optional)</span>
              )}
            </span>
          </label>
          {errors.emailConsent ? (
            <p className="mt-1.5 text-xs leading-5 text-signal-red" role="alert">
              {errors.emailConsent}
            </p>
          ) : null}
        </div>
      ) : null}

      {apiError ? (
        <Notice tone="error" title="Registration was not accepted" className="mt-4">
          <p>{apiError.message}</p>
          {apiError.details.length > 0 ? (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs leading-5">
              {apiError.details.map((detail, index) => (
                <li key={`${detail.path}-${index}`}>
                  <span className="font-mono">{detail.path}</span>: {detail.message}
                </li>
              ))}
            </ul>
          ) : null}
        </Notice>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="mt-5 w-full"
        loading={submitting}
        disabled={content.fields.length === 0}
      >
        {submitting ? 'Submitting registration…' : content.submitLabel || 'Register'}
      </Button>
      <p className="mt-3 text-center text-[11.5px] leading-5 text-ink-500">
        {launched
          ? 'Simulation only — the registration is recorded in EDMO 360; no real CRM or email service is contacted.'
          : 'Preview mode — submissions are captured as preview registrations and nothing is sent to a CRM or inbox.'}
      </p>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Dispatcher                                                           */
/* ------------------------------------------------------------------ */

export function AssetPreview({
  asset,
  content,
  dirty = false,
  launched = false,
}: {
  asset: Pick<AssetDto, 'id' | 'campaignId' | 'type' | 'channel' | 'title'>;
  content: unknown;
  dirty?: boolean;
  launched?: boolean;
}) {
  if (asset.type === 'AD_COPY') {
    switch (asset.channel) {
      case 'META_ADS':
        return <MetaPreview content={getMetaContent(content)} />;
      case 'LINKEDIN_ADS':
        return <LinkedInPreview content={getLinkedInContent(content)} />;
      case 'GOOGLE_SEARCH_ADS':
        return <GooglePreview content={getGoogleContent(content)} />;
      case 'RETARGETING':
        return <RetargetingPreview content={getRetargetingContent(content)} />;
      case 'ORGANIC_SOCIAL':
        return <OrganicPreview content={getOrganicContent(content)} />;
      case 'EMAIL_CAMPAIGN':
        return <EmailPreview content={getEmailContent(content)} />;
      default:
        return (
          <Notice tone="warning" title="Preview unavailable">
            This ad copy asset has no channel, so a placement preview cannot be rendered.
          </Notice>
        );
    }
  }
  if (asset.type === 'LANDING_PAGE') {
    return <LandingPreview content={getLandingContent(content)} />;
  }
  return (
    <RegistrationFormPreview
      campaignId={asset.campaignId}
      content={getFormContent(content)}
      dirty={dirty}
      launched={launched}
    />
  );
}
