import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  History,
  Megaphone,
  Plus,
  Rocket,
  Settings as SettingsIcon,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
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

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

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
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium text-ink-600">{label}</p>
        <span
          className={cx(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            tones[tone],
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink-950 tabular-nums">
        {value}
      </p>
      <p className="mt-2 text-xs leading-5 text-ink-500">{hint}</p>
    </Card>
  );
}

function AdvisorOverview() {
  const { data: session } = useAuth();
  const user = session?.user;
  const canAccess = ['Overview', 'Settings and profile', 'Sign out'];
  const restricted = [
    'Campaign Planner and briefs',
    'Creative Studio and approvals',
    'Launch and activity log',
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name.split(' ')[0] ?? 'there'}`}
        description="You have advisor access to this workspace."
      />
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-copper-50 text-copper-600">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <Badge tone="copper">{ROLE_LABELS.ADMISSIONS_ADVISOR}</Badge>
            <h2 className="mt-3 text-[18px] font-semibold tracking-[-0.01em] text-ink-950">
              You can view the overview and manage your settings
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-ink-600">
              Campaign tools are for Marketing accounts. If you need them, ask a Marketing teammate.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-canvas/60 p-4">
                <p className="text-[13px] font-semibold text-ink-900">Available to you</p>
                <ul className="mt-2.5 space-y-2 text-[13px] leading-5 text-ink-600">
                  {canAccess.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-signal-green"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-line bg-canvas/60 p-4">
                <p className="text-[13px] font-semibold text-ink-900">For Marketing only</p>
                <ul className="mt-2.5 space-y-2 text-[13px] leading-5 text-ink-600">
                  {restricted.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink-300"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="mt-6">
              <Link to="/settings">
                <Button
                  variant="secondary"
                  icon={<SettingsIcon className="h-4 w-4" aria-hidden="true" />}
                >
                  Open settings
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
      title: 'Write the brief',
      copy: 'Choose the event, program, date, audience, registration goal and paid budget.',
    },
    {
      icon: SlidersHorizontal,
      title: 'Shape the plan',
      copy: 'Review the suggested channels, then adjust what runs and how the budget is split.',
    },
    {
      icon: Rocket,
      title: 'Check and launch',
      copy: 'Approve each asset, then run the launch simulation. Every step is recorded.',
    },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${name.split(' ')[0]}`}
        description="Your workspace is ready. Start with one event."
      />

      <section className="overflow-hidden rounded-xl border border-brand-800 bg-brand-800 shadow-card">
        <div className="px-6 py-8 sm:px-9 sm:py-10">
          <h2 className="max-w-xl text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[28px]">
            Turn your next admissions event into a campaign plan.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-brand-50/70">
            Add the event details and budget. EDMO 360 suggests where to spend, drafts the ad copy,
            landing page and form, and checks each one before a simulated launch.
          </p>
          <Button
            variant="secondary"
            size="lg"
            className="mt-6"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => navigate('/planner')}
          >
            Create campaign
          </Button>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <Card key={step.title} className="p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-800">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[14.5px] font-semibold text-ink-950">{step.title}</h3>
              <p className="mt-1.5 text-[13px] leading-6 text-ink-600">{step.copy}</p>
            </Card>
          );
        })}
      </div>

      <p className="text-xs leading-5 text-ink-500">
        Connected University is a fictional institution. Launches are simulations — no real ad
        platforms are connected.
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
        <PageHeader title="Overview" description="Loading your workspace…" />
        <Card>
          <LoadingBlock label="Loading campaign overview…" />
        </Card>
      </div>
    );
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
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
        title={`${greeting()}, ${user?.name.split(' ')[0] ?? 'there'}`}
        description="Here’s where your campaigns stand today."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<History className="h-4 w-4" aria-hidden="true" />}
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
          hint={`${inReviewOrReady} in review or ready to launch`}
          icon={Megaphone}
          tone="brand"
        />
        <StatCard
          label="Draft plans"
          value={formatNumber(stats.counts.draft)}
          hint="Being shaped or waiting for plan approval"
          icon={FileText}
          tone="amber"
        />
        <StatCard
          label="Waiting to launch"
          value={formatNumber(stats.counts.approved)}
          hint="Plan approved, launch not yet run"
          icon={Rocket}
          tone="blue"
        />
        <StatCard
          label="Simulated launches"
          value={formatNumber(stats.counts.launched)}
          hint="Completed and recorded in the audit log"
          icon={Sparkles}
          tone="brand"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink-950">Recent campaigns</h2>
                <p className="mt-0.5 text-xs text-ink-500">Most recently updated first</p>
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
                <table className="w-full min-w-[520px] text-left">
                  <thead>
                    <tr className="border-b border-line text-[11.5px] font-medium text-ink-500">
                      <th scope="col" className="px-5 py-2.5 font-medium">
                        Campaign
                      </th>
                      <th scope="col" className="px-2.5 py-2.5 font-medium">
                        Status
                      </th>
                      <th scope="col" className="px-2.5 py-2.5 font-medium">
                        Budget
                      </th>
                      <th scope="col" className="px-2.5 py-2.5 font-medium">
                        Registrations
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {stats.recentCampaigns.slice(0, 6).map((campaign: CampaignSummaryDto) => (
                      <tr
                        key={campaign.id}
                        onClick={() => navigate(`/campaigns/${campaign.id}`)}
                        className="group cursor-pointer transition-colors hover:bg-canvas/50"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            to={`/campaigns/${campaign.id}`}
                            onClick={(event) => event.stopPropagation()}
                            className="group/title flex items-center gap-1 text-[13.5px] font-semibold text-ink-950 hover:text-brand-800"
                          >
                            <span className="min-w-0">{campaign.title}</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0 text-ink-300 transition-colors group-hover:text-brand-700"
                              aria-hidden="true"
                            />
                          </Link>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-500">
                            <span>{EVENT_TYPE_LABELS[campaign.brief.eventType]}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {formatEventDate(campaign.brief.eventDate, { weekday: false })}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatEventTime(campaign.brief.eventTime)}</span>
                            <span aria-hidden="true">·</span>
                            <span title={updatedLabel(campaign.updatedAt)}>
                              {relativeTime(campaign.updatedAt)}
                            </span>
                          </div>
                        </td>
                        <td className="px-2.5 py-3.5">
                          <StatusPill status={campaign.status} />
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3.5 text-[12.5px] text-ink-700 tabular-nums">
                          {formatCurrency(campaign.brief.paidBudgetCents)}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3.5">
                          <span className="text-[12.5px] font-medium text-ink-800 tabular-nums">
                            {formatNumber(campaign.estimatedRegistrations)}
                          </span>
                          <span className="text-xs text-ink-500">
                            {' '}
                            / {formatNumber(campaign.brief.registrationGoal)} goal
                          </span>
                          <span className="mt-0.5 block text-[11px] text-ink-500">
                            {campaign.selectedCount} channel
                            {campaign.selectedCount === 1 ? '' : 's'}
                            {campaign.assetCounts.total > 0
                              ? ` · ${campaign.assetCounts.approved}/${campaign.assetCounts.total} approved`
                              : ''}
                          </span>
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
              <span className="text-xs text-ink-500 tabular-nums">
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
                    <dd className="mt-0.5 text-[17px] font-semibold text-ink-900 tabular-nums">
                      {formatNumber(segment.value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink-950">Recent activity</h2>
                <p className="mt-0.5 text-xs text-ink-500">Latest actions in the workspace</p>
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

          <Card className="p-5">
            <h2 className="text-[14px] font-semibold text-ink-900">About the estimates</h2>
            <p className="mt-1.5 text-[13px] leading-6 text-ink-600">
              Registration numbers come from fixed cost-per-registration assumptions and a non-paid
              model for organic social. They are planning figures, not guarantees.
            </p>
            <Link
              to="/settings"
              className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:text-brand-900"
            >
              See assumptions <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
