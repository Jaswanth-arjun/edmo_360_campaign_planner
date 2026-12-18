import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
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
    <div className="space-y-4">
      <div>
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
          Planning assumptions
        </h2>
        <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-600">
          The documented cost-per-registration model behind every budget estimate. Values are served
          by the API, so the interface never hard-codes an assumption.
        </p>
      </div>

      <Notice tone="info" title="Illustrative planning figures, not promises">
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
                Estimated registrations = floor(allocated budget ÷ cost per registration). These are
                planning assumptions, not media rates.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">USD</Badge>
            <Badge tone="neutral">Rounded down</Badge>
          </div>
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[780px] text-left">
            <thead>
              <tr className="border-b border-line bg-canvas/50 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                <th scope="col" className="px-5 py-2.5">
                  Channel
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Cost per registration
                </th>
                <th scope="col" className="px-3 py-2.5">
                  Est. regs. per $1,000
                </th>
                <th scope="col" className="px-5 py-2.5">
                  Assumption notes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {paidRows.map((row) => {
                const Icon = row.Icon;
                return (
                  <tr key={row.channel} className="align-top">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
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
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 font-mono text-[12.5px] text-ink-900">
                      {formatCurrency(row.costPerRegistrationCents, true)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 font-mono text-[12.5px] text-ink-900">
                      {formatNumber(row.perThousand)}
                    </td>
                    <td className="max-w-[340px] px-5 py-3.5 text-xs leading-5 text-ink-600">
                      {row.description}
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
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                          Cost / registration
                        </dt>
                        <dd className="mt-0.5 font-mono text-[12.5px] text-ink-900">
                          {formatCurrency(row.costPerRegistrationCents, true)}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-line bg-canvas/60 px-2.5 py-2">
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                          Per $1,000
                        </dt>
                        <dd className="mt-0.5 font-mono text-[12.5px] text-ink-900">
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
              <h3 className="text-[14.5px] font-semibold text-ink-950">Organic Social model</h3>
              <p className="mt-0.5 max-w-xl text-xs leading-5 text-ink-600">
                A documented non-paid estimate used whenever Organic Social is selected. It consumes
                no paid budget.
              </p>
            </div>
          </div>
          <Badge tone="neutral">No paid budget</Badge>
        </div>

        <dl className="grid grid-cols-2 divide-x divide-y divide-line sm:grid-cols-4 sm:divide-y-0">
          <div className="px-4 py-4">
            <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
              Assumed reach
            </dt>
            <dd className="mt-1 font-mono text-lg font-medium text-ink-950">
              {formatNumber(organic.assumedReach)}
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-500">impressions</p>
          </div>
          <div className="px-4 py-4">
            <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
              Click-through rate
            </dt>
            <dd className="mt-1 font-mono text-lg font-medium text-ink-950">
              {organic.clickThroughRatePct}%
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-500">of assumed reach</p>
          </div>
          <div className="px-4 py-4">
            <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
              Registration rate
            </dt>
            <dd className="mt-1 font-mono text-lg font-medium text-ink-950">
              {organic.registrationRatePct}%
            </dd>
            <p className="mt-0.5 text-[11px] text-ink-500">of clicks</p>
          </div>
          <div className="px-4 py-4">
            <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
              Est. registrations
            </dt>
            <dd className="mt-1 font-mono text-lg font-medium text-ink-950">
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
                Every generated asset goes through the same validation engine, whichever provider
                produced it.
              </p>
            </div>
          </div>
          <Badge tone={statusTone}>{statusLabel}</Badge>
        </div>

        <div className="space-y-4 px-5 py-4">
          {llmSelected && !generation.llmReady ? (
            <Notice tone="warning" title="LLM provider is selected but not ready">
              Set both{' '}
              <code className="rounded bg-white/60 px-1 py-0.5 font-mono text-[11px] text-ink-800">
                LLM_API_KEY
              </code>{' '}
              and{' '}
              <code className="rounded bg-white/60 px-1 py-0.5 font-mono text-[11px] text-ink-800">
                LLM_MODEL
              </code>{' '}
              on the server, then restart it.{' '}
              {generation.fallbackToTemplate
                ? 'Until then, generation falls back to the deterministic template generator.'
                : 'Template fallback is disabled, so generation will fail until the provider is configured.'}
            </Notice>
          ) : null}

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

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-canvas/60 p-3.5">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-900">
                <Sparkles className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                TemplateGenerator
              </p>
              <p className="mt-1 text-xs leading-5 text-ink-600">
                Always available and fully offline. Deterministic output built from the brief, the
                selected channel and the planning assumptions — no API key or network access
                required.
              </p>
            </div>
            <div className="rounded-lg border border-line bg-canvas/60 p-3.5">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-900">
                <Wand2 className="h-3.5 w-3.5 text-copper-600" aria-hidden="true" />
                LLMGenerator
              </p>
              <p className="mt-1 text-xs leading-5 text-ink-600">
                Optional. Enable with{' '}
                <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[11px] text-ink-800">
                  GENERATION_PROVIDER=llm
                </code>
                ,{' '}
                <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[11px] text-ink-800">
                  LLM_API_KEY
                </code>{' '}
                and{' '}
                <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[11px] text-ink-800">
                  LLM_MODEL
                </code>
                . Its output is validated by the same rules, and failures fall back to the template
                when LLM_FALLBACK_TO_TEMPLATE is enabled.
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function AdvisorPlanningNotice() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
          Workspace settings
        </h2>
        <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-600">
          EDMO 360 separates admissions advising from campaign management, and that boundary is
          enforced by the API.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-copper-50 text-copper-600"
            aria-hidden="true"
          >
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <Badge tone="copper">{ROLE_LABELS.ADMISSIONS_ADVISOR}</Badge>
            <h3 className="mt-3 text-[16px] font-semibold tracking-[-0.01em] text-ink-950">
              Planning assumptions are Marketing-only
            </h3>
            <p className="mt-1.5 text-[13px] leading-6 text-ink-600">
              The cost-per-registration model, organic estimation method and creative generation
              configuration belong to the Marketing campaign workspace. Your account never requests
              those endpoints, so nothing on this page was loaded from the planning API.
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
      </Card>

      <Card className="p-5">
        <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-ink-950">
          <Lock className="h-4 w-4 text-ink-500" aria-hidden="true" />
          Simulation-only workspace
        </h3>
        <p className="mt-2 text-xs leading-5 text-ink-600">
          Launches are recorded in EDMO 360 only. No advertising platforms, CRM or email systems are
          connected, and all campaign estimates are illustrative planning assumptions rather than
          guarantees.
        </p>
      </Card>
    </div>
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Settings"
        description={
          isMarketing
            ? 'Your account, the workspace planning assumptions and the creative generation configuration.'
            : 'Your account and the workspace access attached to your role.'
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="relative h-20 overflow-hidden bg-brand-900">
              <div
                className="dot-grid pointer-events-none absolute inset-0 opacity-70"
                aria-hidden="true"
              />
            </div>
            <div className="px-5 pb-5">
              <div className="-mt-8 flex items-end justify-between gap-3">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-surface bg-brand-50 text-lg font-semibold text-brand-800 shadow-card">
                  {initials(user.name)}
                </span>
                <Badge tone={isMarketing ? 'brand' : 'copper'}>{ROLE_LABELS[user.role]}</Badge>
              </div>
              <h2 className="mt-3 text-[18px] font-semibold tracking-[-0.01em] text-ink-950">
                {user.name}
              </h2>
              <p className="break-all text-sm text-ink-600">{user.email}</p>

              <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Account role</dt>
                  <dd className="font-medium text-ink-900">{ROLE_LABELS[user.role]}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Member since</dt>
                  <dd className="text-ink-900">{formatDateOnly(user.createdAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Session expires</dt>
                  <dd className="text-right text-xs text-ink-900">
                    {formatDateTime(session.expiresAt)}
                  </dd>
                </div>
              </dl>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink-950">
              <ShieldCheck className="h-4 w-4 text-ink-500" aria-hidden="true" />
              Session &amp; access
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-ink-600">
              {isMarketing
                ? 'You can create briefs, shape plans and budgets, generate and approve creative, run simulated launches and review the activity log.'
                : 'You can review the Overview and manage your profile. Campaign planning, budgets, creative approvals, launch simulation and the activity log are restricted to Marketing accounts by the API.'}
            </p>
            <ul className="mt-3 space-y-2 text-xs leading-5 text-ink-600">
              <li className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                Sessions use a revocable, httpOnly cookie backed by the database.
              </li>
              <li className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                Role permissions are enforced by the API, not only hidden in the interface.
              </li>
              <li className="flex items-start gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                Signing out revokes this session immediately on the server.
              </li>
            </ul>
            <Button
              variant="secondary"
              className="mt-4 w-full"
              onClick={handleLogout}
              loading={logout.isPending}
              icon={
                !logout.isPending ? <LogOut className="h-4 w-4" aria-hidden="true" /> : undefined
              }
            >
              {logout.isPending ? 'Signing out…' : 'Sign out'}
            </Button>
          </Card>
        </div>

        <div className="min-w-0">
          {isMarketing ? <PlanningAssumptions /> : <AdvisorPlanningNotice />}
        </div>
      </div>
    </div>
  );
}
