import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Cpu,
  Lock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PAID_CHANNELS, ROLE_LABELS } from '../../../shared/src';
import { useAuth, useLogout } from '@/hooks/useAuth';
import { useAssumptionsQuery } from '@/hooks/useWorkspace';
import { getErrorMessage } from '@/lib/api';
import { CHANNEL_META } from '@/lib/channelMeta';
import {
  formatCurrency,
  formatDateOnly,
  formatDateTime,
  formatNumber,
  initials,
} from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  LoadingBlock,
  Notice,
  PageHeader,
  cx,
  useToast,
} from '@/components/ui';

function SectionHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-ink-950">{title}</h2>
      {description ? (
        <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-600">{description}</p>
      ) : null}
    </div>
  );
}

function Code({ children }: { children: string }) {
  return (
    <code className="rounded bg-ink-100 px-1 py-0.5 font-mono text-[11px] text-ink-800">
      {children}
    </code>
  );
}

/* ------------------------------------------------------------------ */
/* Planning assumptions (Marketing only)                                */
/* ------------------------------------------------------------------ */

function PlanningAssumptions() {
  const assumptionsQuery = useAssumptionsQuery();

  if (assumptionsQuery.isLoading) {
    return (
      <Card>
        <LoadingBlock label="Loading planning assumptions…" />
      </Card>
    );
  }

  if (assumptionsQuery.isError || !assumptionsQuery.data) {
    return (
      <Notice tone="error" title="Planning assumptions could not be loaded">
        <p>{getErrorMessage(assumptionsQuery.error)}</p>
        <div className="mt-3">
          <Button variant="secondary" size="sm" onClick={() => void assumptionsQuery.refetch()}>
            Try again
          </Button>
        </div>
      </Notice>
    );
  }

  const { assumptions, generation } = assumptionsQuery.data;
  const organic = assumptions.organic;
  const organicMeta = CHANNEL_META.ORGANIC_SOCIAL;
  const OrganicIcon = organicMeta.icon;

  const paidRows = PAID_CHANNELS.map((channel) => {
    const entry = assumptions.paidChannels[channel];
    const meta = CHANNEL_META[channel];
    return {
      channel,
      Icon: meta.icon,
      tile: meta.tile,
      placement: meta.placement,
      label: entry.label,
      costPerRegistrationCents: entry.costPerRegistrationCents,
      description: entry.description,
      perThousand:
        entry.costPerRegistrationCents > 0
          ? Math.floor(100_000 / entry.costPerRegistrationCents)
          : 0,
    };
  });

  const llmSelected = generation.configuredProvider === 'llm';
  const statusTone: 'green' | 'amber' = !llmSelected || generation.llmReady ? 'green' : 'amber';
  const statusLabel = !llmSelected
    ? 'Template generator · offline'
    : generation.llmReady
      ? `LLM · ${generation.model ?? 'configured'}`
      : 'LLM selected · not ready';

  return (
    <section className="space-y-4">
      <SectionHeading
        title="Planning assumptions"
        description="How EDMO 360 estimates registrations from your budget. Values come from the API, so nothing is hard-coded here."
      />

      <Notice tone="info" title="Illustrative figures, not promises">
        {assumptions.disclaimer}
      </Notice>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-800"
              aria-hidden="true"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[14.5px] font-semibold text-ink-950">Paid channel assumptions</h3>
              <p className="mt-0.5 max-w-xl text-xs leading-5 text-ink-600">
                Estimated registrations = budget ÷ cost per registration, rounded down. These are
                planning assumptions, not media rates.
              </p>
            </div>
          </div>
          <p className="text-xs text-ink-500">Amounts in USD · rounded down</p>
        </div>

        {/* Desktop table */}
        <div className="hidden md:block">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line text-[11.5px] font-medium text-ink-500">
                <th scope="col" className="px-5 py-2.5 font-medium">
                  Channel
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Cost per registration
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">
                  Est. regs. per $1,000
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {paidRows.map((row) => {
                const Icon = row.Icon;
                return (
                  <tr key={row.channel} className="align-top">
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <span
                          className={cx(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                            row.tile,
                          )}
                          aria-hidden="true"
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-ink-950">{row.label}</p>
                          <p className="mt-0.5 text-[11.5px] text-ink-500">{row.placement}</p>
                          <p className="mt-1.5 max-w-md text-xs leading-5 text-ink-600">
                            {row.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-right text-[13px] font-medium text-ink-900 tabular-nums">
                      {formatCurrency(row.costPerRegistrationCents, true)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right text-[13px] font-medium text-ink-900 tabular-nums">
                      {formatNumber(row.perThousand)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <ul className="divide-y divide-line md:hidden">
          {paidRows.map((row) => {
            const Icon = row.Icon;
            return (
              <li key={row.channel} className="px-4 py-4">
                <div className="flex items-start gap-3">
                  <span
                    className={cx(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                      row.tile,
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-ink-950">{row.label}</p>
                    <p className="mt-0.5 text-[11.5px] text-ink-500">{row.placement}</p>
                    <dl className="mt-2.5 grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-line bg-canvas/60 px-2.5 py-2">
                        <dt className="text-[11px] font-medium text-ink-500">
                          Cost / registration
                        </dt>
                        <dd className="mt-0.5 text-[12.5px] font-medium text-ink-900 tabular-nums">
                          {formatCurrency(row.costPerRegistrationCents, true)}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-line bg-canvas/60 px-2.5 py-2">
                        <dt className="text-[11px] font-medium text-ink-500">Per $1,000</dt>
                        <dd className="mt-0.5 text-[12.5px] font-medium text-ink-900 tabular-nums">
                          {formatNumber(row.perThousand)} regs.
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-xs leading-5 text-ink-600">{row.description}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-start gap-3">
            <span
              className={cx(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                organicMeta.tile,
              )}
              aria-hidden="true"
            >
              <OrganicIcon className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[14.5px] font-semibold text-ink-950">Organic social model</h3>
              <p className="mt-0.5 max-w-xl text-xs leading-5 text-ink-600">
                A non-paid reach estimate used whenever Organic Social is selected. It uses no paid
                budget.
              </p>
            </div>
          </div>
          <Badge tone="neutral">No paid budget</Badge>
        </div>

        <dl className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
          <div className="px-5 py-4">
            <dt className="text-[11.5px] font-medium text-ink-500">Assumed reach</dt>
            <dd className="mt-1 text-lg font-semibold text-ink-950 tabular-nums">
              {formatNumber(organic.assumedReach)}
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-500">impressions</p>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[11.5px] font-medium text-ink-500">Click-through rate</dt>
            <dd className="mt-1 text-lg font-semibold text-ink-950 tabular-nums">
              {organic.clickThroughRatePct}%
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-500">of assumed reach</p>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[11.5px] font-medium text-ink-500">Registration rate</dt>
            <dd className="mt-1 text-lg font-semibold text-ink-950 tabular-nums">
              {organic.registrationRatePct}%
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-500">of clicks</p>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[11.5px] font-medium text-ink-500">Est. registrations</dt>
            <dd className="mt-1 text-lg font-semibold text-ink-950 tabular-nums">
              {formatNumber(organic.estimatedRegistrations)}
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-500">per campaign</p>
          </div>
        </dl>

        <p className="border-t border-line bg-canvas/40 px-5 py-3 text-xs leading-5 text-ink-600">
          {organic.description}
        </p>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-800"
              aria-hidden="true"
            >
              <Cpu className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[14.5px] font-semibold text-ink-950">
                Creative generation provider
              </h3>
              <p className="mt-0.5 max-w-xl text-xs leading-5 text-ink-600">
                Every asset goes through the same validation, whichever provider produced it.
              </p>
            </div>
          </div>
          <Badge tone={statusTone}>{statusLabel}</Badge>
        </div>

        <div className="space-y-4 px-5 py-4">
          {llmSelected && !generation.llmReady ? (
            <Notice tone="warning" title="LLM provider is selected but not ready">
              Set both <Code>LLM_API_KEY</Code> and <Code>LLM_MODEL</Code> on the server, then
              restart it.{' '}
              {generation.fallbackToTemplate
                ? 'Until then, generation falls back to the deterministic template generator.'
                : 'Template fallback is disabled, so generation will fail until the provider is configured.'}
            </Notice>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div
              className={cx(
                'rounded-xl border p-4',
                !llmSelected ? 'border-brand-100 bg-brand-50/50' : 'border-line bg-canvas/50',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-950">
                  <Sparkles className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                  Template generator
                </p>
                {!llmSelected ? (
                  <Badge tone="brand">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    In use
                  </Badge>
                ) : (
                  <Badge tone="neutral">Fallback</Badge>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-5 text-ink-600">
                Always available offline. Builds predictable copy from the brief, channel and
                planning assumptions. No API key needed.
              </p>
            </div>
            <div
              className={cx(
                'rounded-xl border p-4',
                llmSelected ? 'border-brand-100 bg-brand-50/50' : 'border-line bg-canvas/50',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-950">
                  <Wand2 className="h-3.5 w-3.5 text-copper-600" aria-hidden="true" />
                  LLM generator
                </p>
                {llmSelected ? (
                  <Badge tone="brand">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    In use
                  </Badge>
                ) : (
                  <Badge tone="neutral">Optional</Badge>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-5 text-ink-600">
                Enable with <Code>GENERATION_PROVIDER=llm</Code>, <Code>LLM_API_KEY</Code> and{' '}
                <Code>LLM_MODEL</Code>. Its output goes through the same validation and falls back
                to the template when <Code>LLM_FALLBACK_TO_TEMPLATE</Code> is enabled.
              </p>
            </div>
          </div>

          <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
              <dt className="text-ink-600">Configured provider</dt>
              <dd className="font-medium text-ink-900">
                {llmSelected ? 'LLM (optional)' : 'Template (offline)'}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
              <dt className="text-ink-600">Provider status</dt>
              <dd className="font-medium text-ink-900">
                {generation.llmReady
                  ? 'Ready'
                  : llmSelected
                    ? 'Not ready'
                    : 'Ready (always available)'}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
              <dt className="text-ink-600">Model</dt>
              <dd className="font-mono text-[12px] text-ink-900">{generation.model ?? '—'}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
              <dt className="text-ink-600">Fallback to template</dt>
              <dd className="font-medium text-ink-900">
                {generation.fallbackToTemplate ? 'Enabled' : 'Disabled'}
              </dd>
            </div>
          </dl>
        </div>
      </Card>
    </section>
  );
}

function AdvisorPlanningNotice() {
  return (
    <section className="space-y-4">
      <SectionHeading
        title="Workspace settings"
        description="Planning assumptions and creative settings belong to Marketing accounts."
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:p-6">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-copper-50 text-copper-600"
            aria-hidden="true"
          >
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <Badge tone="copper">{ROLE_LABELS.ADMISSIONS_ADVISOR}</Badge>
            <h3 className="mt-3 text-[16px] font-semibold tracking-[-0.01em] text-ink-950">
              Planning assumptions are for Marketing accounts
            </h3>
            <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-ink-600">
              Cost-per-registration rates, organic estimates and creative settings belong to the
              Marketing campaign workspace, so nothing extra is loaded on this page.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:text-brand-900"
            >
              Back to Overview
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="flex items-start gap-3 border-t border-line bg-canvas/40 px-5 py-4 sm:px-6">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
          <p className="text-xs leading-5 text-ink-600">
            <span className="font-semibold text-ink-900">Simulation-only workspace.</span> Launches
            are recorded in EDMO 360 only. No ad platforms, CRM or email systems are connected, and
            all estimates are planning figures, not guarantees.
          </p>
        </div>
      </Card>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Settings page                                                        */
/* ------------------------------------------------------------------ */

export function SettingsPage() {
  const { data: session } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();
  const toast = useToast();

  if (!session) return null;

  const user = session.user;
  const isMarketing = user.role === 'MARKETING';

  const handleLogout = () => {
    logout.mutate(undefined, {
      onError: (error) => {
        toast.error('Sign out failed', getErrorMessage(error));
      },
      onSettled: () => navigate('/login', { replace: true }),
    });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description={
          isMarketing
            ? 'Manage your account and see how EDMO 360 estimates campaign results.'
            : 'Manage your account and see what your role can access.'
        }
      />

      <section className="space-y-4">
        <SectionHeading title="Account" description="Your profile and current session." />

        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[17px] font-semibold text-brand-800">
                {initials(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
                  {user.name}
                </h3>
                <p className="mt-0.5 break-all text-[13px] leading-5 text-ink-600">
                  {user.email}
                </p>
                <div className="mt-2">
                  <Badge tone={isMarketing ? 'brand' : 'copper'}>{ROLE_LABELS[user.role]}</Badge>
                </div>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-line pt-4 text-[13px] sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-500">Member since</dt>
                <dd className="mt-0.5 font-medium text-ink-900">
                  {formatDateOnly(user.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">Session expires</dt>
                <dd className="mt-0.5 font-medium text-ink-900 tabular-nums">
                  {formatDateTime(session.expiresAt)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="flex flex-col p-5 sm:p-6">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink-950">
              <ShieldCheck className="h-4 w-4 text-ink-500" aria-hidden="true" />
              Session &amp; access
            </h3>
            <p className="mt-2 text-[13px] leading-6 text-ink-600">
              {isMarketing
                ? 'You can plan campaigns, approve creative, run simulated launches and read the activity log.'
                : 'You can review the overview and manage your profile. Campaign tools are restricted to Marketing accounts.'}
            </p>
            <ul className="mt-3 space-y-2 text-[13px] leading-5 text-ink-600">
              <li className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                Signing in uses a secure session cookie.
              </li>
              <li className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                Role permissions are enforced by the server.
              </li>
              <li className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                Signing out ends this session right away.
              </li>
            </ul>
            <div className="mt-auto pt-5">
              <Button
                variant="secondary"
                className="w-full"
                onClick={handleLogout}
                loading={logout.isPending}
                icon={
                  !logout.isPending ? <LogOut className="h-4 w-4" aria-hidden="true" /> : undefined
                }
              >
                {logout.isPending ? 'Signing out…' : 'Sign out'}
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {isMarketing ? <PlanningAssumptions /> : <AdvisorPlanningNotice />}
    </div>
  );
}
