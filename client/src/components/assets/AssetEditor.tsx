import type { ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  FORM_FIELD_KEYS,
  GOOGLE_DESCRIPTION_MAX_CHARS,
  GOOGLE_HEADLINE_MAX_CHARS,
  GOOGLE_MAX_DESCRIPTIONS,
  GOOGLE_MAX_HEADLINES,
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
import { Button, Checkbox, Field, Input, Select, Textarea, cx } from '@/components/ui';
import {
  DEFAULT_EMAIL_CONSENT,
  FIELD_KEY_LABELS,
  FIELD_TYPE_LABELS,
  createEmptyField,
  getEmailContent,
  getFormContent,
  getGoogleContent,
  getLandingContent,
  getLinkedInContent,
  getMetaContent,
  getOrganicContent,
  getRetargetingContent,
} from '@/lib/assetContent';

export interface AssetEditorProps {
  asset: Pick<AssetDto, 'type' | 'channel'>;
  content: unknown;
  onChange: (next: unknown) => void;
  disabled?: boolean;
}

interface EditorProps<T> {
  value: T;
  onChange: (next: T) => void;
  disabled: boolean;
}

/* ------------------------------------------------------------------ */
/* Shared field helpers                                                 */
/* ------------------------------------------------------------------ */

function LimitCounter({ count, limit }: { count: number; limit: number }) {
  return (
    <span
      className={cx(
        'font-mono text-[11px] tabular-nums',
        count > limit ? 'font-semibold text-signal-red' : 'text-ink-500',
      )}
    >
      {count}/{limit}
    </span>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  disabled,
  limit,
  placeholder,
  hint,
  optional,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  disabled: boolean;
  limit: number;
  placeholder?: string;
  hint?: string;
  optional?: boolean;
}) {
  const over = value.length > limit;
  return (
    <Field
      label={label}
      htmlFor={id}
      optional={optional}
      hint={over ? undefined : hint}
      error={
        over
          ? `Shorten this to ${limit} characters or fewer (currently ${value.length}).`
          : undefined
      }
      action={<LimitCounter count={value.length} limit={limit} />}
    >
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        invalid={over}
      />
    </Field>
  );
}

function TextareaField({
  id,
  label,
  value,
  onChange,
  disabled,
  limit,
  rows = 4,
  placeholder,
  hint,
  optional,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  disabled: boolean;
  limit: number;
  rows?: number;
  placeholder?: string;
  hint?: string;
  optional?: boolean;
}) {
  const over = value.length > limit;
  return (
    <Field
      label={label}
      htmlFor={id}
      optional={optional}
      hint={over ? undefined : hint}
      error={
        over
          ? `Shorten this to ${limit} characters or fewer (currently ${value.length}).`
          : undefined
      }
      action={<LimitCounter count={value.length} limit={limit} />}
    >
      <Textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        invalid={over}
      />
    </Field>
  );
}

/** Editable list of plain strings with add/remove controls and min/max bounds. */
function StringListEditor({
  label,
  hint,
  items,
  onChange,
  min,
  max,
  addDefault,
  addLabel,
  itemLabel,
  disabled,
  placeholder,
}: {
  label: string;
  hint?: string;
  items: string[];
  onChange: (next: string[]) => void;
  min: number;
  max: number;
  addDefault: string;
  addLabel: string;
  itemLabel: string;
  disabled: boolean;
  placeholder?: string;
}) {
  const hasEmpty = items.some((item) => item.trim().length === 0);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium text-ink-800">{label}</span>
        <span className="font-mono text-[11px] text-ink-500">
          {items.length}/{max}
        </span>
      </div>
      {hint ? <p className="mb-2 text-xs leading-5 text-ink-500">{hint}</p> : null}
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong bg-canvas/50 px-3 py-2.5 text-xs text-ink-500">
          No items yet. Use “{addLabel}” to add one.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="flex items-center gap-2">
              <span
                className="w-5 shrink-0 text-right font-mono text-[11px] text-ink-400"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <Input
                value={item}
                onChange={(event) => {
                  const next = [...items];
                  next[index] = event.target.value;
                  onChange(next);
                }}
                disabled={disabled}
                placeholder={placeholder}
                aria-label={`${itemLabel} ${index + 1}`}
                invalid={item.trim().length === 0}
              />
              <button
                type="button"
                onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
                disabled={disabled || items.length <= min}
                aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 hover:text-signal-red disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
      {hasEmpty ? (
        <p className="mt-1.5 text-xs text-signal-red" role="alert">
          Items cannot be empty. Fill in or remove the highlighted item.
        </p>
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        className="mt-2.5"
        onClick={() => onChange([...items, addDefault])}
        disabled={disabled || items.length >= max}
        icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
      >
        {items.length >= max ? `${max} item limit reached` : addLabel}
      </Button>
    </div>
  );
}

function EditorSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-[13.5px] font-semibold text-ink-950">{title}</h3>
      {description ? <p className="mt-0.5 text-xs leading-5 text-ink-500">{description}</p> : null}
      <div className="mt-3 space-y-4">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Ad copy editors                                                      */
/* ------------------------------------------------------------------ */

function MetaEditor({ value, onChange, disabled }: EditorProps<MetaAdCopy>) {
  return (
    <div className="space-y-5">
      <TextareaField
        id="meta-primary-text"
        label="Primary text"
        value={value.primaryText}
        onChange={(primaryText) => onChange({ ...value, primaryText })}
        disabled={disabled}
        limit={2000}
        rows={5}
        hint="The main copy shown above the link preview in the Facebook and Instagram feed."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="meta-headline"
          label="Headline"
          value={value.headline}
          onChange={(headline) => onChange({ ...value, headline })}
          disabled={disabled}
          limit={120}
        />
        <TextField
          id="meta-cta"
          label="Call to action"
          value={value.callToAction}
          onChange={(callToAction) => onChange({ ...value, callToAction })}
          disabled={disabled}
          limit={60}
          hint="Short button label, e.g. “Register now”."
        />
      </div>
      <TextareaField
        id="meta-description"
        label="Link description"
        value={value.description}
        onChange={(description) => onChange({ ...value, description })}
        disabled={disabled}
        limit={300}
        rows={2}
      />
    </div>
  );
}

function LinkedInEditor({ value, onChange, disabled }: EditorProps<LinkedInAdCopy>) {
  return (
    <div className="space-y-5">
      <TextareaField
        id="linkedin-intro"
        label="Intro text"
        value={value.introText}
        onChange={(introText) => onChange({ ...value, introText })}
        disabled={disabled}
        limit={1200}
        rows={5}
        hint="Shown above the link preview in the LinkedIn sponsored feed."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="linkedin-headline"
          label="Headline"
          value={value.headline}
          onChange={(headline) => onChange({ ...value, headline })}
          disabled={disabled}
          limit={120}
        />
        <TextField
          id="linkedin-cta"
          label="Call to action"
          value={value.callToAction}
          onChange={(callToAction) => onChange({ ...value, callToAction })}
          disabled={disabled}
          limit={60}
        />
      </div>
      <TextareaField
        id="linkedin-description"
        label="Link description"
        value={value.description}
        onChange={(description) => onChange({ ...value, description })}
        disabled={disabled}
        limit={300}
        rows={2}
      />
    </div>
  );
}

function GoogleEditor({ value, onChange, disabled }: EditorProps<GoogleSearchAdCopy>) {
  const setHeadline = (index: number, next: string) =>
    onChange({
      ...value,
      headlines: value.headlines.map((entry, i) => (i === index ? next : entry)),
    });
  const setDescription = (index: number, next: string) =>
    onChange({
      ...value,
      descriptions: value.descriptions.map((entry, i) => (i === index ? next : entry)),
    });

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[13.5px] font-semibold text-ink-950">Headlines</h3>
            <p className="mt-0.5 max-w-xl text-xs leading-5 text-ink-500">
              Up to {GOOGLE_MAX_HEADLINES} headlines. Each must be {GOOGLE_HEADLINE_MAX_CHARS}{' '}
              characters or fewer — counts update as you type, and any headline over the limit
              blocks approval.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-ink-500">
            {value.headlines.length}/{GOOGLE_MAX_HEADLINES}
          </span>
        </div>
        <div className="mt-3 space-y-2.5">
          {value.headlines.map((headline, index) => {
            const count = countCharacters(headline);
            const over = count > GOOGLE_HEADLINE_MAX_CHARS;
            const empty = headline.trim().length === 0;
            return (
              <div key={index}>
                <div className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-xs font-medium text-ink-600">
                    Headline {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Input
                      value={headline}
                      onChange={(event) => setHeadline(index, event.target.value)}
                      disabled={disabled}
                      invalid={over || empty}
                      aria-label={`Google headline ${index + 1}`}
                    />
                  </div>
                  <span
                    className={cx(
                      'w-[68px] shrink-0 text-right font-mono text-[12px] tabular-nums',
                      over ? 'font-semibold text-signal-red' : 'text-ink-500',
                    )}
                    aria-label={`Headline ${index + 1}: ${count} of ${GOOGLE_HEADLINE_MAX_CHARS} characters`}
                  >
                    {count}/{GOOGLE_HEADLINE_MAX_CHARS}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        headlines: value.headlines.filter((_, i) => i !== index),
                      })
                    }
                    disabled={disabled || value.headlines.length <= 1}
                    aria-label={`Remove headline ${index + 1}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 hover:text-signal-red disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {over ? (
                  <p role="alert" className="mt-1 pl-[88px] text-xs leading-5 text-signal-red">
                    Headline {index + 1} is {count} characters — {count - GOOGLE_HEADLINE_MAX_CHARS}{' '}
                    over the {GOOGLE_HEADLINE_MAX_CHARS}-character limit. Approval is blocked until
                    this is shortened.
                  </p>
                ) : empty ? (
                  <p role="alert" className="mt-1 pl-[88px] text-xs leading-5 text-signal-red">
                    Headline {index + 1} cannot be empty.
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => onChange({ ...value, headlines: [...value.headlines, 'New headline'] })}
          disabled={disabled || value.headlines.length >= GOOGLE_MAX_HEADLINES}
          icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {value.headlines.length >= GOOGLE_MAX_HEADLINES
            ? `${GOOGLE_MAX_HEADLINES} headline limit reached`
            : 'Add headline'}
        </Button>
      </section>

      <section className="border-t border-line pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[13.5px] font-semibold text-ink-950">Descriptions</h3>
            <p className="mt-0.5 max-w-xl text-xs leading-5 text-ink-500">
              Up to {GOOGLE_MAX_DESCRIPTIONS} descriptions. Each must be{' '}
              {GOOGLE_DESCRIPTION_MAX_CHARS} characters or fewer — counts update as you type, and
              any description over the limit blocks approval.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-ink-500">
            {value.descriptions.length}/{GOOGLE_MAX_DESCRIPTIONS}
          </span>
        </div>
        <div className="mt-3 space-y-2.5">
          {value.descriptions.map((description, index) => {
            const count = countCharacters(description);
            const over = count > GOOGLE_DESCRIPTION_MAX_CHARS;
            const empty = description.trim().length === 0;
            return (
              <div key={index}>
                <div className="flex items-start gap-2">
                  <span className="flex h-10 w-20 shrink-0 items-center text-xs font-medium text-ink-600">
                    Description {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Textarea
                      rows={2}
                      value={description}
                      onChange={(event) => setDescription(index, event.target.value)}
                      disabled={disabled}
                      invalid={over || empty}
                      aria-label={`Google description ${index + 1}`}
                    />
                  </div>
                  <span
                    className={cx(
                      'flex h-10 w-[68px] shrink-0 items-center justify-end font-mono text-[12px] tabular-nums',
                      over ? 'font-semibold text-signal-red' : 'text-ink-500',
                    )}
                    aria-label={`Description ${index + 1}: ${count} of ${GOOGLE_DESCRIPTION_MAX_CHARS} characters`}
                  >
                    {count}/{GOOGLE_DESCRIPTION_MAX_CHARS}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        descriptions: value.descriptions.filter((_, i) => i !== index),
                      })
                    }
                    disabled={disabled || value.descriptions.length <= 1}
                    aria-label={`Remove description ${index + 1}`}
                    className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 hover:text-signal-red disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {over ? (
                  <p role="alert" className="mt-1 pl-[88px] text-xs leading-5 text-signal-red">
                    Description {index + 1} is {count} characters —{' '}
                    {count - GOOGLE_DESCRIPTION_MAX_CHARS} over the {GOOGLE_DESCRIPTION_MAX_CHARS}
                    -character limit. Approval is blocked until this is shortened.
                  </p>
                ) : empty ? (
                  <p role="alert" className="mt-1 pl-[88px] text-xs leading-5 text-signal-red">
                    Description {index + 1} cannot be empty.
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() =>
            onChange({ ...value, descriptions: [...value.descriptions, 'New description'] })
          }
          disabled={disabled || value.descriptions.length >= GOOGLE_MAX_DESCRIPTIONS}
          icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {value.descriptions.length >= GOOGLE_MAX_DESCRIPTIONS
            ? `${GOOGLE_MAX_DESCRIPTIONS} description limit reached`
            : 'Add description'}
        </Button>
      </section>

      <div className="border-t border-line pt-5">
        <Field
          label="Final URL"
          htmlFor="google-final-url"
          hint="The landing page for this ad. Enter a full URL including https://."
        >
          <Input
            id="google-final-url"
            value={value.finalUrl}
            onChange={(event) => onChange({ ...value, finalUrl: event.target.value })}
            disabled={disabled}
            placeholder="https://events.example.edu/online-mba/webinar"
          />
        </Field>
      </div>
    </div>
  );
}

function RetargetingEditor({ value, onChange, disabled }: EditorProps<RetargetingAdCopy>) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <TextField
          id="retargeting-headline"
          label="Headline"
          value={value.headline}
          onChange={(headline) => onChange({ ...value, headline })}
          disabled={disabled}
          limit={120}
        />
        <TextField
          id="retargeting-cta"
          label="Call to action"
          value={value.callToAction}
          onChange={(callToAction) => onChange({ ...value, callToAction })}
          disabled={disabled}
          limit={60}
        />
      </div>
      <TextareaField
        id="retargeting-message"
        label="Supporting message"
        value={value.supportingMessage}
        onChange={(supportingMessage) => onChange({ ...value, supportingMessage })}
        disabled={disabled}
        limit={500}
        rows={4}
        hint="Shown beneath the headline in display and social retargeting placements."
      />
    </div>
  );
}

function OrganicEditor({ value, onChange, disabled }: EditorProps<OrganicSocialAdCopy>) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <TextField
          id="organic-headline"
          label="Headline"
          value={value.headline}
          onChange={(headline) => onChange({ ...value, headline })}
          disabled={disabled}
          limit={120}
          hint="The hook shown on the post image and first line of the caption."
        />
        <TextField
          id="organic-cta"
          label="Call to action"
          value={value.callToAction}
          onChange={(callToAction) => onChange({ ...value, callToAction })}
          disabled={disabled}
          limit={60}
        />
      </div>
      <TextareaField
        id="organic-caption"
        label="Caption"
        value={value.caption}
        onChange={(caption) => onChange({ ...value, caption })}
        disabled={disabled}
        limit={2200}
        rows={7}
        hint="The full caption for the organic social post, including hashtags and the link-in-bio prompt."
      />
    </div>
  );
}

function EmailEditor({ value, onChange, disabled }: EditorProps<EmailAdCopy>) {
  return (
    <div className="space-y-5">
      <TextField
        id="email-subject"
        label="Subject line"
        value={value.subject}
        onChange={(subject) => onChange({ ...value, subject })}
        disabled={disabled}
        limit={160}
        hint="Appears in the recipient’s inbox."
      />
      <TextField
        id="email-preview"
        label="Preview text"
        value={value.previewText}
        onChange={(previewText) => onChange({ ...value, previewText })}
        disabled={disabled}
        limit={240}
        hint="Inbox preheader shown next to the subject line."
      />
      <TextareaField
        id="email-body"
        label="Body"
        value={value.body}
        onChange={(body) => onChange({ ...value, body })}
        disabled={disabled}
        limit={4000}
        rows={12}
        hint="Plain-text email body. Line breaks are preserved in the preview and when sent."
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Landing page editor                                                  */
/* ------------------------------------------------------------------ */

function KeyInformationEditor({
  items,
  onChange,
  disabled,
}: {
  items: LandingPageContent['keyInformation'];
  onChange: (next: LandingPageContent['keyInformation']) => void;
  disabled: boolean;
}) {
  const updateItem = (index: number, partial: Partial<{ label: string; value: string }>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...partial } : item)));
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium text-ink-800">Key information</span>
        <span className="font-mono text-[11px] text-ink-500">{items.length}/6</span>
      </div>
      <p className="mb-2 text-xs leading-5 text-ink-500">
        Label and detail pairs shown in the “Key information” grid on the landing page.
      </p>
      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={index} className="flex items-start gap-2">
            <span
              className="flex h-10 w-5 shrink-0 items-center justify-end font-mono text-[11px] text-ink-400"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <div className="min-w-0 flex-[0_0_34%]">
              <Input
                value={item.label}
                onChange={(event) => updateItem(index, { label: event.target.value })}
                disabled={disabled}
                aria-label={`Key information ${index + 1} label`}
                placeholder="Label"
                invalid={item.label.trim().length === 0}
              />
            </div>
            <div className="min-w-0 flex-1">
              <Input
                value={item.value}
                onChange={(event) => updateItem(index, { value: event.target.value })}
                disabled={disabled}
                aria-label={`Key information ${index + 1} value`}
                placeholder="Detail"
                invalid={item.value.trim().length === 0}
              />
            </div>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              disabled={disabled || items.length <= 1}
              aria-label={`Remove key information item ${index + 1}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 hover:text-signal-red disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      {items.some((item) => item.label.trim().length === 0 || item.value.trim().length === 0) ? (
        <p className="mt-1.5 text-xs text-signal-red" role="alert">
          Labels and details cannot be empty. Fill in or remove the highlighted item.
        </p>
      ) : null}
      <Button
        variant="secondary"
        size="sm"
        className="mt-2.5"
        onClick={() => onChange([...items, { label: 'New label', value: 'New detail' }])}
        disabled={disabled || items.length >= 6}
        icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
      >
        {items.length >= 6 ? '6 item limit reached' : 'Add key information'}
      </Button>
    </div>
  );
}

function LandingEditor({ value, onChange, disabled }: EditorProps<LandingPageContent>) {
  const patchProgram = (partial: Partial<LandingPageContent['programInfo']>) =>
    onChange({ ...value, programInfo: { ...value.programInfo, ...partial } });
  const patchDateTime = (partial: Partial<LandingPageContent['dateTimeInfo']>) =>
    onChange({ ...value, dateTimeInfo: { ...value.dateTimeInfo, ...partial } });
  const patchCta = (partial: Partial<LandingPageContent['callToAction']>) =>
    onChange({ ...value, callToAction: { ...value.callToAction, ...partial } });

  return (
    <div className="space-y-6">
      <EditorSection
        title="Hero"
        description="The first screen visitors see. Keep the headline benefit-led and concise."
      >
        <TextField
          id="landing-hero-headline"
          label="Hero headline"
          value={value.heroHeadline}
          onChange={(heroHeadline) => onChange({ ...value, heroHeadline })}
          disabled={disabled}
          limit={120}
        />
        <TextareaField
          id="landing-hero-subheadline"
          label="Hero subheadline"
          value={value.heroSubheadline}
          onChange={(heroSubheadline) => onChange({ ...value, heroSubheadline })}
          disabled={disabled}
          limit={240}
          rows={2}
        />
      </EditorSection>

      <div className="border-t border-line pt-5">
        <EditorSection
          title="Event description"
          description="Explain what the event covers and why a prospective student should attend."
        >
          <TextareaField
            id="landing-description"
            label="Description"
            value={value.eventDescription}
            onChange={(eventDescription) => onChange({ ...value, eventDescription })}
            disabled={disabled}
            limit={2000}
            rows={6}
          />
        </EditorSection>
      </div>

      <div className="border-t border-line pt-5">
        <EditorSection
          title="Program information"
          description="A short overview of the academic program this event supports."
        >
          <TextField
            id="landing-program-name"
            label="Program name"
            value={value.programInfo.name}
            onChange={(name) => patchProgram({ name })}
            disabled={disabled}
            limit={120}
          />
          <TextareaField
            id="landing-program-overview"
            label="Program overview"
            value={value.programInfo.overview}
            onChange={(overview) => patchProgram({ overview })}
            disabled={disabled}
            limit={600}
            rows={3}
          />
          <StringListEditor
            label="Program highlights"
            hint="Short proof points about the program (1–6)."
            items={value.programInfo.highlights}
            onChange={(highlights) => patchProgram({ highlights })}
            min={1}
            max={6}
            addDefault="New program highlight"
            addLabel="Add highlight"
            itemLabel="Program highlight"
            disabled={disabled}
          />
        </EditorSection>
      </div>

      <div className="border-t border-line pt-5">
        <EditorSection
          title="Date & time"
          description="Displayed on the hero card and in the key information section."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="landing-date"
              label="Date label"
              value={value.dateTimeInfo.date}
              onChange={(date) => patchDateTime({ date })}
              disabled={disabled}
              limit={80}
            />
            <TextField
              id="landing-time"
              label="Time label"
              value={value.dateTimeInfo.time}
              onChange={(time) => patchDateTime({ time })}
              disabled={disabled}
              limit={40}
            />
          </div>
        </EditorSection>
      </div>

      <div className="border-t border-line pt-5">
        <EditorSection title="Benefits" description="What attendees will walk away with (1–6).">
          <StringListEditor
            label="Benefits"
            items={value.benefits}
            onChange={(benefits) => onChange({ ...value, benefits })}
            min={1}
            max={6}
            addDefault="New attendee benefit"
            addLabel="Add benefit"
            itemLabel="Benefit"
            disabled={disabled}
          />
        </EditorSection>
      </div>

      <div className="border-t border-line pt-5">
        <EditorSection
          title="Key information"
          description="Practical details such as format, cost and joining instructions."
        >
          <KeyInformationEditor
            items={value.keyInformation}
            onChange={(keyInformation) => onChange({ ...value, keyInformation })}
            disabled={disabled}
          />
        </EditorSection>
      </div>

      <div className="border-t border-line pt-5">
        <EditorSection
          title="Call to action"
          description="The label on the primary button and the reassurance text beneath it."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="landing-cta-label"
              label="Button label"
              value={value.callToAction.label}
              onChange={(label) => patchCta({ label })}
              disabled={disabled}
              limit={60}
            />
            <TextField
              id="landing-cta-supporting"
              label="Supporting text"
              value={value.callToAction.supportingText}
              onChange={(supportingText) => patchCta({ supportingText })}
              disabled={disabled}
              limit={240}
            />
          </div>
        </EditorSection>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Registration form editor                                             */
/* ------------------------------------------------------------------ */

function FormEditor({ value, onChange, disabled }: EditorProps<RegistrationFormContent>) {
  const consent = value.emailConsent;
  const usedKeys = new Set(value.fields.map((field) => field.key));
  const availableKeys = FORM_FIELD_KEYS.filter((key) => !usedKeys.has(key));

  const updateField = (index: number, partial: Partial<RegistrationFormField>) => {
    onChange({
      ...value,
      fields: value.fields.map((field, i) => (i === index ? { ...field, ...partial } : field)),
    });
  };

  const changeType = (index: number, type: RegistrationFormField['type']) => {
    const field = value.fields[index];
    const next: RegistrationFormField = {
      key: field.key,
      label: field.label,
      type,
      required: field.required,
      ...(field.placeholder !== undefined ? { placeholder: field.placeholder } : {}),
      ...(type === 'select'
        ? {
            options:
              field.options && field.options.length > 0
                ? [...field.options]
                : ['Option 1', 'Option 2'],
          }
        : {}),
    };
    onChange({ ...value, fields: value.fields.map((entry, i) => (i === index ? next : entry)) });
  };

  const removeField = (index: number) => {
    onChange({ ...value, fields: value.fields.filter((_, i) => i !== index) });
  };

  const addField = () => {
    const nextKey = availableKeys[0];
    if (!nextKey) return;
    onChange({ ...value, fields: [...value.fields, createEmptyField(nextKey)] });
  };

  return (
    <div className="space-y-6">
      <EditorSection title="Form header" description="Shown at the top of the registration form.">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <TextField
            id="form-title"
            label="Form title"
            value={value.title}
            onChange={(title) => onChange({ ...value, title })}
            disabled={disabled}
            limit={120}
          />
          <TextField
            id="form-submit-label"
            label="Submit button label"
            value={value.submitLabel}
            onChange={(submitLabel) => onChange({ ...value, submitLabel })}
            disabled={disabled}
            limit={60}
          />
        </div>
        <TextareaField
          id="form-description"
          label="Description"
          value={value.description}
          onChange={(description) => onChange({ ...value, description })}
          disabled={disabled}
          limit={400}
          rows={2}
        />
      </EditorSection>

      <div className="border-t border-line pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[13.5px] font-semibold text-ink-950">Form fields</h3>
            <p className="mt-0.5 max-w-xl text-xs leading-5 text-ink-500">
              Up to 8 fields. Full name and email address must be present and required, and the
              email field must use the email input type. Field keys map each input to the
              registration record.
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] text-ink-500">
            {value.fields.length}/8
          </span>
        </div>

        {value.fields.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-line-strong bg-canvas/50 px-3 py-3 text-xs text-ink-500">
            This form has no fields. Add a field to get started.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {value.fields.map((field, index) => (
              <div key={index} className="rounded-xl border border-line bg-canvas/40 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-semibold text-ink-800">
                    Field {index + 1}
                    <span className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-600">
                      {field.key}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => removeField(index)}
                    disabled={disabled}
                    aria-label={`Remove field ${index + 1} (${FIELD_KEY_LABELS[field.key]})`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 hover:text-signal-red disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Field key"
                    htmlFor={`form-field-key-${index}`}
                    hint="Which registration value this input captures."
                  >
                    <Select
                      id={`form-field-key-${index}`}
                      value={field.key}
                      onChange={(event) =>
                        updateField(index, { key: event.target.value as FormFieldKey })
                      }
                      disabled={disabled}
                    >
                      {FORM_FIELD_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {FIELD_KEY_LABELS[key]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Label" htmlFor={`form-field-label-${index}`}>
                    <Input
                      id={`form-field-label-${index}`}
                      value={field.label}
                      onChange={(event) => updateField(index, { label: event.target.value })}
                      disabled={disabled}
                      invalid={field.label.trim().length === 0}
                    />
                  </Field>
                  <Field label="Input type" htmlFor={`form-field-type-${index}`}>
                    <Select
                      id={`form-field-type-${index}`}
                      value={field.type}
                      onChange={(event) =>
                        changeType(index, event.target.value as RegistrationFormField['type'])
                      }
                      disabled={disabled}
                    >
                      {(Object.keys(FIELD_TYPE_LABELS) as Array<RegistrationFormField['type']>).map(
                        (type) => (
                          <option key={type} value={type}>
                            {FIELD_TYPE_LABELS[type]}
                          </option>
                        ),
                      )}
                    </Select>
                  </Field>
                  <Field label="Placeholder" htmlFor={`form-field-placeholder-${index}`} optional>
                    <Input
                      id={`form-field-placeholder-${index}`}
                      value={field.placeholder ?? ''}
                      onChange={(event) =>
                        updateField(index, { placeholder: event.target.value || undefined })
                      }
                      disabled={disabled}
                    />
                  </Field>
                </div>

                <div className="mt-3">
                  <Checkbox
                    label="Required field"
                    description="Registrants must complete this field before the form can be submitted."
                    checked={field.required}
                    onChange={(event) => updateField(index, { required: event.target.checked })}
                    disabled={disabled}
                  />
                </div>

                {field.type === 'select' ? (
                  <div className="mt-3 rounded-lg border border-line bg-surface p-3">
                    <StringListEditor
                      label="Dropdown options"
                      hint="The choices shown in this dropdown."
                      items={field.options ?? []}
                      onChange={(options) => updateField(index, { options })}
                      min={0}
                      max={20}
                      addDefault="New option"
                      addLabel="Add option"
                      itemLabel="Dropdown option"
                      disabled={disabled}
                    />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}

        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={addField}
          disabled={disabled || availableKeys.length === 0}
          icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {availableKeys.length === 0 ? 'All supported fields are in use' : 'Add field'}
        </Button>
      </div>

      <div className="border-t border-line pt-5">
        <div className="rounded-xl border border-line bg-canvas/40 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[13.5px] font-semibold text-ink-950">Email consent</h3>
              <p className="mt-0.5 max-w-lg text-xs leading-5 text-ink-500">
                Mandatory for approval. Registrants must be able to opt in to receive event and
                admissions emails.
              </p>
            </div>
            <Checkbox
              label="Include consent checkbox"
              checked={consent !== null}
              onChange={(event) =>
                onChange({
                  ...value,
                  emailConsent: event.target.checked ? { ...DEFAULT_EMAIL_CONSENT } : null,
                })
              }
              disabled={disabled}
              className="shrink-0"
            />
          </div>

          {consent ? (
            <div className="mt-4 space-y-3">
              <Field
                label="Consent label"
                htmlFor="form-consent-label"
                error={
                  consent.label.trim().length === 0
                    ? 'Enter the consent wording shown next to the checkbox.'
                    : undefined
                }
              >
                <Textarea
                  id="form-consent-label"
                  rows={3}
                  value={consent.label}
                  onChange={(event) =>
                    onChange({ ...value, emailConsent: { ...consent, label: event.target.value } })
                  }
                  disabled={disabled}
                  invalid={consent.label.trim().length === 0}
                />
              </Field>
              <Checkbox
                label="Required checkbox"
                description="Registrants must tick the consent box before they can submit the form."
                checked={consent.required}
                onChange={(event) =>
                  onChange({
                    ...value,
                    emailConsent: { ...consent, required: event.target.checked },
                  })
                }
                disabled={disabled}
              />
              {!consent.required ? (
                <p
                  className="rounded-lg border border-[#EDB9B2] bg-signal-redSoft/60 px-3 py-2 text-xs leading-5 text-signal-red"
                  role="alert"
                >
                  The consent checkbox must be required. A form with optional consent cannot be
                  approved.
                </p>
              ) : null}
            </div>
          ) : (
            <p
              className="mt-3 rounded-lg border border-[#EDB9B2] bg-signal-redSoft/60 px-3 py-2 text-xs leading-5 text-signal-red"
              role="alert"
            >
              No email consent checkbox will be shown on the form. Approval is blocked and
              registration submissions are rejected until a required consent checkbox is included.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dispatcher                                                           */
/* ------------------------------------------------------------------ */

export function AssetEditor({ asset, content, onChange, disabled = false }: AssetEditorProps) {
  if (asset.type === 'AD_COPY') {
    switch (asset.channel) {
      case 'META_ADS':
        return (
          <MetaEditor value={getMetaContent(content)} onChange={onChange} disabled={disabled} />
        );
      case 'LINKEDIN_ADS':
        return (
          <LinkedInEditor
            value={getLinkedInContent(content)}
            onChange={onChange}
            disabled={disabled}
          />
        );
      case 'GOOGLE_SEARCH_ADS':
        return (
          <GoogleEditor value={getGoogleContent(content)} onChange={onChange} disabled={disabled} />
        );
      case 'RETARGETING':
        return (
          <RetargetingEditor
            value={getRetargetingContent(content)}
            onChange={onChange}
            disabled={disabled}
          />
        );
      case 'ORGANIC_SOCIAL':
        return (
          <OrganicEditor
            value={getOrganicContent(content)}
            onChange={onChange}
            disabled={disabled}
          />
        );
      case 'EMAIL_CAMPAIGN':
        return (
          <EmailEditor value={getEmailContent(content)} onChange={onChange} disabled={disabled} />
        );
      default:
        return (
          <p className="rounded-lg border border-line bg-canvas/60 px-3 py-3 text-sm text-ink-600">
            This ad copy asset is missing its channel and cannot be edited.
          </p>
        );
    }
  }
  if (asset.type === 'LANDING_PAGE') {
    return (
      <LandingEditor value={getLandingContent(content)} onChange={onChange} disabled={disabled} />
    );
  }
  return <FormEditor value={getFormContent(content)} onChange={onChange} disabled={disabled} />;
}
