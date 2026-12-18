import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  FileText,
  Megaphone,
  Plus,
  Rocket,
  ShieldAlert,
  Sparkles,
  Settings as SettingsIcon,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import {
  AUDIT_ACTION_LABELS,
  EVENT_TYPE_LABELS,
  ROLE_LABELS,
  type CampaignSummaryDto,
  type DashboardStatsDto,
} from '../../../shared/src';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest, getErrorMessage } from '@/lib/api';
import { auditTone } from '@/lib/auditMeta';
import {
  formatCurrency,
  formatEventDate,
  formatEventTime,
  formatNumber,
  relativeTime,
  updatedLabel,
} from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  Notice,
  PageHeader,
  StatusPill,
  cx,
} from '@/components/ui';

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone?: 'neutral' | 'brand' | 'amber' | 'blue';
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-ink-100 text-ink-700',
    brand: 'bg-brand-50 text-brand-800',
    amber: 'bg-signal-amberSoft text-signal-amber',
    blue: 'bg-signal-blueSoft text-signal-blue',
  };
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12.5px] font-medium text-ink-600">{label}</p>
        <span
          className={cx(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
            tones[tone],
          )}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 font-mono text-[30px] font-medium leading-none tracking-[-0.03em] text-ink-950">
        {value}
      </p>
      <p className="mt-2 text-xs leading-5 text-ink-500">{hint}</p>
    </Card>
  );
}

function AdvisorOverview() {
  const { data: session } = useAuth();
  const user = session?.user;
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Welcome, ${user?.name.split(' ')[0] ?? 'there'}`}
        description="Your Admissions Advisor account has limited access in EDMO 360."
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start sm:p-8">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-copper-50 text-copper-600">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <Badge tone="copper">{ROLE_LABELS.ADMISSIONS_ADVISOR}</Badge>
            <h2 className="mt-3 text-[19px] font-semibold tracking-[-0.01em] text-ink-950">
              Campaign planning tools are restricted to Marketing accounts
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-600">
              EDMO 360 separates admissions advising from campaign management. As an Admissions
              Advisor you can review this overview and manage your profile settings. Campaign
              briefs, budgets, creative assets, launch actions and the activity log are enforced
              server-side as Marketing-only.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-canvas/60 p-4">
                <p className="text-[13px] font-semibold text-ink-900">What you can access</p>
                <ul className="mt-2 space-y-1.5 text-[13px] leading-5 text-ink-600">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-signal-green" aria-hidden="true" />{' '}
                    Overview (this page)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-signal-green" aria-hidden="true" />{' '}
                    Settings &amp; profile
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-signal-green" aria-hidden="true" />{' '}
                    Sign out
                  </li>
                </ul>
              </div>
              <div className="rounded-xl border border-line bg-canvas/60 p-4">
                <p className="text-[13px] font-semibold text-ink-900">Restricted to Marketing</p>
                <ul className="mt-2 space-y-1.5 text-[13px] leading-5 text-ink-600">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-ink-300" aria-hidden="true" />{' '}
                    Campaign Planner &amp; briefs
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-ink-300" aria-hidden="true" />{' '}
                    Creative Studio &amp; approvals
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-ink-300" aria-hidden="true" />{' '}
                    Launch simulation &amp; activity log
                  </li>
                </ul>
              </div>
            </div>
            <div className="mt-6">
              <Link to="/settings">
                <Button
                  variant="secondary"
                  icon={<SettingsIcon className="h-4 w-4" aria-hidden="true" />}
                >
                  Go to Settings
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Onboarding({ name }: { name: string }) {
  const navigate = useNavigate();
  const steps = [
    {
      icon: FileText,
      title: 'Create the event brief',
      copy: 'Choose the event type and program, then add the date, audience, registration goal and paid budget.',
    },
    {
      icon: Wand2,
      title: 'Review recommendations & approve the plan',
      copy: 'EDMO 360 suggests 4–6 channels with rationales and budget allocations. Adjust them, then approve the plan.',
    },
    {
      icon: Rocket,
      title: 'Approve creative, then simulate the launch',
      copy: 'Generate channel ad copy, a landing page and a registration form. Once every validation gate passes, run the simulated launch.',
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Welcome, ${name.split(' ')[0]}`}
        description="Your workspace is ready. Every number here is computed from real campaign data — and right now, there are no campaigns yet."
      />
      <Card className="relative overflow-hidden">
        <div
          className="dot-grid pointer-events-none absolute inset-0 bg-brand-900 opacity-[0.97]"
          aria-hidden="true"
        />
        <div className="relative px-6 py-8 sm:px-10 sm:py-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium tracking-wide text-[#EBC7A6]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Getting started
          </span>
          <h2 className="editorial mt-4 max-w-2xl text-[30px] font-medium leading-[1.12] tracking-[-0.01em] text-white sm:text-[36px]">
            Turn your next admissions event into a campaign plan.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-brand-50/70">
            Start with a short brief. EDMO 360 recommends where to invest your paid budget,
            generates review-ready creative, and walks every asset through validation gates before a
            fully audited simulated launch.
          </p>
          <Button
            size="lg"
            className="mt-6 bg-[#E7B48A] text-brand-950 hover:bg-[#F0C7A3] active:bg-[#DBA372] focus-visible:ring-offset-brand-900"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/planner')}
          >
            Create campaign
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {steps.map((step, index) => {
          const Icon = step.icon;
          return (
            <Card key={step.title} className="p-5">
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-800">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] text-ink-400">0{index + 1}</span>
              </div>
              <h3 className="mt-4 text-[14.5px] font-semibold text-ink-950">{step.title}</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-ink-600">{step.copy}</p>
            </Card>
          );
        })}
      </div>

      <p className="text-xs leading-5 text-ink-500">
        Connected University is a fictional institution. Launches in EDMO 360 are simulations — no
        real advertising platforms are connected.
      </p>
    </div>
  );
}

export function OverviewPage() {
  const { data: session } = useAuth();
  const user = session?.user;
  const isMarketing = user?.role === 'MARKETING';
  const navigate = useNavigate();

  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiRequest<DashboardStatsDto>('/dashboard/stats'),
    enabled: isMarketing,
  });

  if (!isMarketing) return <AdvisorOverview />;

  if (dashboardQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Overview" title="Overview" description="Loading your workspace…" />
        <Card>
          <LoadingBlock label="Loading campaign overview…" />
        </Card>
      </div>
    );
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Overview" title="Overview" />
        <Notice tone="error" title="Overview could not be loaded">
          <p>{getErrorMessage(dashboardQuery.error)}</p>
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={() => void dashboardQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Notice>
      </div>
    );
  }

  const stats = dashboardQuery.data;
  if (stats.counts.total === 0) return <Onboarding name={user?.name ?? 'there'} />;

  const pipeline = [
    { label: 'Draft', value: stats.breakdown.draft, bar: 'bg-ink-300' },
    { label: 'Plan approved', value: stats.breakdown.planApproved, bar: 'bg-signal-blue' },
    { label: 'In review', value: stats.breakdown.inReview, bar: 'bg-signal-amber' },
    { label: 'Ready to launch', value: stats.breakdown.readyToLaunch, bar: 'bg-signal-green' },
    { label: 'Launched', value: stats.breakdown.launched, bar: 'bg-brand-700' },
  ];
  const inReviewOrReady = stats.breakdown.inReview + stats.breakdown.readyToLaunch;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title={`Good to see you, ${user?.name.split(' ')[0] ?? 'there'}`}
        description="A live view of every event campaign in the Connected University marketing workspace."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Clock3 className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/activity')}
            >
              Activity log
            </Button>
            <Button
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/planner')}
            >
              New campaign
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total campaigns"
          value={formatNumber(stats.counts.total)}
          hint={`${inReviewOrReady} in creative review or ready to launch`}
          icon={Megaphone}
          tone="brand"
        />
        <StatCard
          label="Draft plans"
          value={formatNumber(stats.counts.draft)}
          hint="Briefs being shaped or awaiting plan approval"
          icon={FileText}
          tone="amber"
        />
        <StatCard
          label="Awaiting simulated launch"
          value={formatNumber(stats.counts.approved)}
          hint="Plan approved and not yet launched"
          icon={Rocket}
          tone="blue"
        />
        <StatCard
          label="Simulated launches"
          value={formatNumber(stats.counts.launched)}
          hint="Completed launch simulations, fully audited"
          icon={Sparkles}
          tone="brand"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink-950">Recent campaigns</h2>
                <p className="mt-0.5 text-xs text-ink-500">
                  Most recently updated campaigns across every stage
                </p>
              </div>
              <Link
                to="/campaigns"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:text-brand-900"
              >
                View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            {stats.recentCampaigns.length === 0 ? (
              <EmptyState
                icon={<Megaphone className="h-5 w-5" aria-hidden="true" />}
                title="No campaigns yet"
                description="Create a campaign from an event brief to see it here."
                action={
                  <Button
                    onClick={() => navigate('/planner')}
                    icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                  >
                    Create campaign
                  </Button>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left">
                  <thead>
                    <tr className="border-b border-line bg-canvas/50 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                      <th scope="col" className="px-5 py-2.5">
                        Campaign
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Status
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Budget
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        Est. registrations
                      </th>
                      <th scope="col" className="px-5 py-2.5 text-right">
                        Updated
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {stats.recentCampaigns.slice(0, 6).map((campaign: CampaignSummaryDto) => (
                      <tr
                        key={campaign.id}
                        onClick={() => navigate(`/campaigns/${campaign.id}`)}
                        className="group cursor-pointer transition-colors hover:bg-canvas/60"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            to={`/campaigns/${campaign.id}`}
                            onClick={(event) => event.stopPropagation()}
                            className="block truncate text-[13.5px] font-semibold text-ink-950 hover:text-brand-800"
                          >
                            {campaign.title}
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-500">
                            <span>{EVENT_TYPE_LABELS[campaign.brief.eventType]}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {formatEventDate(campaign.brief.eventDate, { weekday: false })}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatEventTime(campaign.brief.eventTime)}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <StatusPill status={campaign.status} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 font-mono text-[12.5px] text-ink-700">
                          {formatCurrency(campaign.brief.paidBudgetCents)}
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="font-mono text-[12.5px] text-ink-800">
                            {formatNumber(campaign.estimatedRegistrations)}
                          </span>
                          <span className="text-xs text-ink-500">
                            {' '}
                            / {formatNumber(campaign.brief.registrationGoal)} goal
                          </span>
                          <span className="mt-0.5 block text-[11px] text-ink-500">
                            {campaign.selectedCount} channel
                            {campaign.selectedCount === 1 ? '' : 's'} selected
                            {campaign.assetCounts.total > 0
                              ? ` · ${campaign.assetCounts.approved}/${campaign.assetCounts.total} assets approved`
                              : ''}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs text-ink-500">
                          <span title={updatedLabel(campaign.updatedAt)}>
                            {relativeTime(campaign.updatedAt)}
                          </span>
                          <ArrowUpRight
                            className="ml-1 inline h-3.5 w-3.5 text-ink-300 transition-colors group-hover:text-brand-700"
                            aria-hidden="true"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {stats.recentCampaigns.length > 0 ? (
              <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas/40 px-5 py-3 text-xs text-ink-500">
                <span>
                  {stats.recentCampaigns[0].title
                    ? `Latest update: ${updatedLabel(stats.recentCampaigns[0].updatedAt)}`
                    : ''}
                </span>
                <span>All figures are planning estimates.</span>
              </div>
            ) : null}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink-950">Campaign pipeline</h2>
                <p className="mt-0.5 text-xs text-ink-500">Where every campaign stands right now</p>
              </div>
              <span className="font-mono text-xs text-ink-500">
                {formatNumber(stats.counts.total)} total
              </span>
            </div>
            <div className="px-5 py-5">
              <div
                className="flex h-2.5 w-full overflow-hidden rounded-full bg-ink-100"
                aria-hidden="true"
              >
                {pipeline.map((segment) =>
                  segment.value > 0 ? (
                    <div
                      key={segment.label}
                      className={cx('h-full', segment.bar)}
                      style={{ width: `${(segment.value / stats.counts.total) * 100}%` }}
                      title={`${segment.label}: ${segment.value}`}
                    />
                  ) : null,
                )}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
                {pipeline.map((segment) => (
                  <div key={segment.label}>
                    <dt className="flex items-center gap-1.5 text-[11.5px] text-ink-500">
                      <span
                        className={cx('h-2 w-2 rounded-full', segment.bar)}
                        aria-hidden="true"
                      />
                      {segment.label}
                    </dt>
                    <dd className="mt-0.5 font-mono text-lg font-medium text-ink-900">
                      {formatNumber(segment.value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink-950">Recent activity</h2>
                <p className="mt-0.5 text-xs text-ink-500">
                  Append-only audit trail of workspace actions
                </p>
              </div>
              <Link
                to="/activity"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:text-brand-900"
              >
                View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            {stats.recentActivity.length === 0 ? (
              <EmptyState
                title="No activity recorded yet"
                description="Actions you take on campaigns will appear here."
                className="py-10"
              />
            ) : (
              <ul className="divide-y divide-line">
                {stats.recentActivity.slice(0, 7).map((item) => {
                  const tone = auditTone(item.action);
                  return (
                    <li key={item.id} className="flex gap-3 px-5 py-3.5">
                      <span
                        className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', tone.dot)}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[13px] font-semibold text-ink-900">
                            {AUDIT_ACTION_LABELS[item.action] ?? item.action}
                          </p>
                          <span className="shrink-0 text-[11px] text-ink-500">
                            {relativeTime(item.createdAt)}
                          </span>
                        </div>
                        {item.campaign ? (
                          <Link
                            to={`/campaigns/${item.campaign.id}`}
                            className="mt-0.5 block truncate text-xs font-medium text-brand-700 hover:text-brand-900"
                          >
                            {item.campaign.title}
                          </Link>
                        ) : null}
                        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-ink-600">
                          {item.details}
                        </p>
                        <p className="mt-1 text-[11px] text-ink-400">
                          {item.user?.name ?? 'System'} ·{' '}
                          {item.userRole ? ROLE_LABELS[item.userRole] : 'Unknown role'}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="bg-canvas/60 p-5">
            <h2 className="text-[14px] font-semibold text-ink-900">
              Planning estimates, not promises
            </h2>
            <p className="mt-1.5 text-[13px] leading-6 text-ink-600">
              Registration estimates use documented cost-per-registration assumptions and a non-paid
              model for organic social. They are illustrative planning figures for this simulated
              workspace — never guarantees of advertising performance.
            </p>
            <Link
              to="/settings"
              className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:text-brand-900"
            >
              Review assumptions <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
