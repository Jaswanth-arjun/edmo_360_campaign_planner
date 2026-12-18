import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, CalendarDays, Megaphone, Plus, Search, X } from 'lucide-react';
import {
  EVENT_TYPE_LABELS,
  PROGRAM_LABELS,
  type CampaignStatus,
  type CampaignSummaryDto,
} from '../../../shared/src';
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
import { apiRequest, getErrorMessage } from '@/lib/api';
import {
  formatCurrency,
  formatEventDate,
  formatEventTime,
  formatNumber,
  relativeTime,
  updatedLabel,
} from '@/lib/format';

type StatusFilter = 'ALL' | CampaignStatus;

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PLAN_APPROVED', label: 'Plan approved' },
  { value: 'IN_REVIEW', label: 'In review' },
  { value: 'READY_TO_LAUNCH', label: 'Ready to launch' },
  { value: 'LAUNCHED', label: 'Launched' },
];

function CampaignMeta({ campaign }: { campaign: CampaignSummaryDto }) {
  return (
    <>
      <span>{EVENT_TYPE_LABELS[campaign.brief.eventType]}</span>
      <span aria-hidden="true">·</span>
      <span>{PROGRAM_LABELS[campaign.brief.program]}</span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <CalendarDays className="h-3 w-3" aria-hidden="true" />
        {formatEventDate(campaign.brief.eventDate, { weekday: false })} at{' '}
        {formatEventTime(campaign.brief.eventTime)}
      </span>
    </>
  );
}

export function CampaignsPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');

  const campaignsQuery = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiRequest<CampaignSummaryDto[]>('/campaigns'),
  });

  const campaigns = useMemo(() => campaignsQuery.data ?? [], [campaignsQuery.data]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { ALL: campaigns.length };
    for (const campaign of campaigns) {
      map[campaign.status] = (map[campaign.status] ?? 0) + 1;
    }
    return map;
  }, [campaigns]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return campaigns.filter((campaign) => {
      if (status !== 'ALL' && campaign.status !== status) return false;
      if (!term) return true;
      return (
        campaign.title.toLowerCase().includes(term) ||
        campaign.brief.targetAudience.toLowerCase().includes(term) ||
        PROGRAM_LABELS[campaign.brief.program].toLowerCase().includes(term) ||
        EVENT_TYPE_LABELS[campaign.brief.eventType].toLowerCase().includes(term)
      );
    });
  }, [campaigns, status, search]);

  const hasFilters = status !== 'ALL' || search.trim().length > 0;

  const clearFilters = () => {
    setStatus('ALL');
    setSearch('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campaigns"
        title="Campaigns"
        description="Every admissions campaign in your workspace, from first brief to simulated launch."
        actions={
          <Link to="/planner">
            <Button icon={<Plus className="h-4 w-4" aria-hidden="true" />}>New campaign</Button>
          </Link>
        }
      />

      {campaignsQuery.isLoading ? (
        <Card>
          <LoadingBlock label="Loading campaigns…" />
        </Card>
      ) : campaignsQuery.isError ? (
        <Notice tone="error" title="Campaigns could not be loaded">
          <p>{getErrorMessage(campaignsQuery.error)}</p>
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={() => void campaignsQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Notice>
      ) : campaigns.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Megaphone className="h-5 w-5" aria-hidden="true" />}
            title="No campaigns yet"
            description="Start with an event brief. EDMO 360 will recommend channels, allocate your budget and prepare creative for review."
            action={
              <Link to="/planner">
                <Button icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                  Create your first campaign
                </Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter campaigns by status"
            >
              {STATUS_FILTERS.map((filter) => {
                const active = status === filter.value;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatus(filter.value)}
                    className={cx(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                      active
                        ? 'border-brand-700 bg-brand-700 text-white shadow-card'
                        : 'border-line bg-surface text-ink-700 hover:border-line-strong hover:text-ink-900',
                    )}
                  >
                    {filter.label}
                    <span
                      className={cx(
                        'rounded px-1 font-mono text-[10.5px]',
                        active ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600',
                      )}
                    >
                      {counts[filter.value] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-[280px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, program or audience"
                aria-label="Search campaigns"
                className="h-9 w-full rounded-lg border border-line-strong bg-surface pl-8 pr-8 text-[13px] text-ink-900 placeholder:text-ink-400 shadow-card transition-colors hover:border-ink-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          <p className="text-xs text-ink-500" aria-live="polite">
            Showing {filtered.length} of {campaigns.length} campaign
            {campaigns.length === 1 ? '' : 's'}
            {hasFilters ? ' matching your filters' : ''}.
          </p>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search className="h-5 w-5" aria-hidden="true" />}
                title="No campaigns match these filters"
                description="Try a different status or a broader search term."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              {/* Desktop table */}
              <Card className="hidden overflow-hidden md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left">
                    <thead>
                      <tr className="border-b border-line bg-canvas/50 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                        <th scope="col" className="px-5 py-2.5">
                          Campaign
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Status
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Paid budget
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Projection
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Assets
                        </th>
                        <th scope="col" className="px-5 py-2.5 text-right">
                          Updated
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filtered.map((campaign) => {
                        const meetsGoal =
                          campaign.estimatedRegistrations >= campaign.brief.registrationGoal;
                        return (
                          <tr
                            key={campaign.id}
                            onClick={() => navigate(`/campaigns/${campaign.id}`)}
                            className="group cursor-pointer transition-colors hover:bg-canvas/60"
                          >
                            <td className="max-w-[340px] px-5 py-3.5">
                              <Link
                                to={`/campaigns/${campaign.id}`}
                                onClick={(event) => event.stopPropagation()}
                                className="block truncate text-[13.5px] font-semibold text-ink-950 transition-colors hover:text-brand-800"
                              >
                                {campaign.title}
                              </Link>
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-500">
                                <CampaignMeta campaign={campaign} />
                              </div>
                            </td>
                            <td className="px-3 py-3.5">
                              <StatusPill status={campaign.status} />
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5">
                              <span className="font-mono text-[12.5px] text-ink-800">
                                {formatCurrency(campaign.brief.paidBudgetCents)}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-ink-500">
                                {campaign.selectedCount} channel
                                {campaign.selectedCount === 1 ? '' : 's'} selected
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5">
                              <span className="font-mono text-[12.5px] text-ink-800">
                                {formatNumber(campaign.estimatedRegistrations)}
                              </span>
                              <span className="text-xs text-ink-500">
                                {' '}
                                / {formatNumber(campaign.brief.registrationGoal)} goal
                              </span>
                              <span className="mt-0.5 block">
                                {campaign.estimatedRegistrations > 0 ||
                                campaign.selectedCount > 0 ? (
                                  <Badge tone={meetsGoal ? 'green' : 'amber'}>
                                    {meetsGoal
                                      ? 'Meets goal'
                                      : `${Math.max(0, campaign.goalProgressPct)}% of goal`}
                                  </Badge>
                                ) : (
                                  <span className="text-[11px] text-ink-400">
                                    No channels selected
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5">
                              {campaign.assetCounts.total === 0 ? (
                                <span className="text-xs text-ink-400">Not generated</span>
                              ) : (
                                <>
                                  <span className="font-mono text-[12.5px] text-ink-800">
                                    {campaign.assetCounts.approved}/{campaign.assetCounts.total}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] text-ink-500">
                                    approved
                                  </span>
                                </>
                              )}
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
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Mobile cards */}
              <ul className="space-y-3 md:hidden">
                {filtered.map((campaign) => {
                  const meetsGoal =
                    campaign.estimatedRegistrations >= campaign.brief.registrationGoal;
                  return (
                    <li key={campaign.id}>
                      <Link
                        to={`/campaigns/${campaign.id}`}
                        className="block rounded-xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 text-[14px] font-semibold leading-5 text-ink-950">
                            {campaign.title}
                          </p>
                          <StatusPill status={campaign.status} className="shrink-0" />
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-500">
                          <CampaignMeta campaign={campaign} />
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
                          <div>
                            <dt className="text-ink-500">Paid budget</dt>
                            <dd className="mt-0.5 font-mono text-[12.5px] text-ink-900">
                              {formatCurrency(campaign.brief.paidBudgetCents)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-500">Projection</dt>
                            <dd className="mt-0.5 font-mono text-[12.5px] text-ink-900">
                              {formatNumber(campaign.estimatedRegistrations)} /{' '}
                              {formatNumber(campaign.brief.registrationGoal)}
                              <span
                                className={cx(
                                  'ml-1.5 font-sans text-[11px]',
                                  meetsGoal ? 'text-signal-green' : 'text-signal-amber',
                                )}
                              >
                                {meetsGoal
                                  ? 'meets goal'
                                  : `${Math.max(0, campaign.goalProgressPct)}%`}
                              </span>
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-500">Channels</dt>
                            <dd className="mt-0.5 text-[12.5px] text-ink-900">
                              {campaign.selectedCount} selected
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-500">Assets approved</dt>
                            <dd className="mt-0.5 text-[12.5px] text-ink-900">
                              {campaign.assetCounts.total === 0
                                ? 'Not generated'
                                : `${campaign.assetCounts.approved} of ${campaign.assetCounts.total}`}
                            </dd>
                          </div>
                        </dl>
                        <p
                          className="mt-3 text-[11px] text-ink-500"
                          title={updatedLabel(campaign.updatedAt)}
                        >
                          {updatedLabel(campaign.updatedAt)}
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
