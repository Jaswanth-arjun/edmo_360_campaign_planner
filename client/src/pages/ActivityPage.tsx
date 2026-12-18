import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  Megaphone,
  RefreshCw,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import {
  AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  ROLE_LABELS,
  type AuditAction,
  type AuditLogDto,
  type CampaignSummaryDto,
  type Paginated,
} from '../../../shared/src';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  LoadingBlock,
  Notice,
  PageHeader,
  Select,
  cx,
} from '@/components/ui';
import { apiRequest, getErrorMessage } from '@/lib/api';
import { auditTone } from '@/lib/auditMeta';
import { formatDateTime, formatNumber, relativeTime } from '@/lib/format';

const PAGE_SIZE = 25;

const ACTION_ICONS: Record<AuditAction, LucideIcon> = {
  CAMPAIGN_CREATED: Megaphone,
  BRIEF_UPDATED: FileText,
  RECOMMENDATIONS_GENERATED: Sparkles,
  CAMPAIGN_SELECTED: CheckCircle2,
  CAMPAIGN_DESELECTED: XCircle,
  BUDGET_UPDATED: Wallet,
  PLAN_APPROVED: ShieldCheck,
  ASSET_GENERATED: Sparkles,
  ASSET_EDITED: FileText,
  ASSET_REGENERATED: RefreshCw,
  ASSET_APPROVED: CheckCircle2,
  ASSET_APPROVAL_BLOCKED: ShieldAlert,
  LAUNCH_INITIATED: Rocket,
  CAMPAIGN_LAUNCHED: Rocket,
};

function AuditActionTile({ action }: { action: AuditAction }) {
  const tone = auditTone(action);
  const Icon = ACTION_ICONS[action];
  return (
    <span
      className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', tone.tile)}
      aria-hidden="true"
    >
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}

export function ActivityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawAction = searchParams.get('action') ?? '';
  const action = (AUDIT_ACTIONS as readonly string[]).includes(rawAction)
    ? (rawAction as AuditAction)
    : null;
  const campaignId = searchParams.get('campaignId') ?? '';

  const filterKey = `${action ?? ''}|${campaignId}`;
  const [activeFilterKey, setActiveFilterKey] = useState(filterKey);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  // Reset paging and expanded rows whenever the URL filters change, including
  // browser back/forward or a link from a campaign workspace.
  if (activeFilterKey !== filterKey) {
    setActiveFilterKey(filterKey);
    setPage(1);
    setExpanded(new Set());
  }

  const logsQuery = useQuery({
    queryKey: ['audit', { page, pageSize: PAGE_SIZE, action, campaignId: campaignId || null }],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (action) params.set('action', action);
      if (campaignId) params.set('campaignId', campaignId);
      return apiRequest<Paginated<AuditLogDto>>(`/audit-logs?${params.toString()}`);
    },
    placeholderData: keepPreviousData,
  });

  const campaignsQuery = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiRequest<CampaignSummaryDto[]>('/campaigns'),
  });
  const campaigns = campaignsQuery.data ?? [];
  const selectedCampaign = campaigns.find((campaign) => campaign.id === campaignId);

  const updateFilter = (key: 'action' | 'campaignId', value: string) => {
    const params = new URLSearchParams();
    if (action) params.set('action', action);
    if (campaignId) params.set('campaignId', campaignId);
    if (value) params.set(key, value);
    else params.delete(key);
    setSearchParams(params, { replace: true });
  };

  const clearFilters = () => setSearchParams(new URLSearchParams(), { replace: true });

  const toggleExpanded = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const data = logsQuery.data;
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = data && data.items.length > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const rangeEnd = data ? (data.page - 1) * data.pageSize + data.items.length : 0;
  const hasFilters = Boolean(action || campaignId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Activity Log"
        description="An append-only audit trail of every campaign action in the workspace — who did what, on which campaign, and when."
        actions={
          <Button
            variant="secondary"
            icon={
              <RefreshCw
                className={cx('h-4 w-4', logsQuery.isFetching && 'animate-spin')}
                aria-hidden="true"
              />
            }
            onClick={() => void logsQuery.refetch()}
            disabled={logsQuery.isFetching}
          >
            Refresh
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
          <Field label="Action" htmlFor="audit-action-filter">
            <Select
              id="audit-action-filter"
              value={action ?? ''}
              onChange={(event) => updateFilter('action', event.target.value)}
            >
              <option value="">All actions</option>
              {AUDIT_ACTIONS.map((entry) => (
                <option key={entry} value={entry}>
                  {AUDIT_ACTION_LABELS[entry]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Campaign" htmlFor="audit-campaign-filter">
            <Select
              id="audit-campaign-filter"
              value={campaignId}
              onChange={(event) => updateFilter('campaignId', event.target.value)}
            >
              <option value="">All campaigns</option>
              {campaignId && !selectedCampaign ? (
                <option value={campaignId}>
                  {campaignsQuery.isLoading ? 'Loading selected campaign…' : 'Selected campaign'}
                </option>
              ) : null}
              {campaigns.map((campaign) => (
                <option key={campaign.id} value={campaign.id}>
                  {campaign.title}
                </option>
              ))}
            </Select>
          </Field>

          <Button
            variant="secondary"
            onClick={clearFilters}
            disabled={!hasFilters}
            icon={<X className="h-4 w-4" aria-hidden="true" />}
          >
            Clear filters
          </Button>
        </div>

        {hasFilters ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
              Filtered by
            </span>
            {action ? (
              <button
                type="button"
                onClick={() => updateFilter('action', '')}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink-700 shadow-card transition-colors hover:border-line-strong hover:text-ink-900"
                aria-label={`Remove action filter: ${AUDIT_ACTION_LABELS[action]}`}
              >
                <span className="text-ink-500">Action</span>
                {AUDIT_ACTION_LABELS[action]}
                <X className="h-3 w-3 text-ink-400" aria-hidden="true" />
              </button>
            ) : null}
            {campaignId ? (
              <button
                type="button"
                onClick={() => updateFilter('campaignId', '')}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink-700 shadow-card transition-colors hover:border-line-strong hover:text-ink-900"
                aria-label="Remove campaign filter"
              >
                <span className="text-ink-500">Campaign</span>
                <span className="max-w-[240px] truncate">
                  {selectedCampaign?.title ?? 'Selected campaign'}
                </span>
                <X className="h-3 w-3 shrink-0 text-ink-400" aria-hidden="true" />
              </button>
            ) : null}
            <span className="text-[11px] text-ink-400">
              Filters are stored in the URL, so this view can be bookmarked or shared.
            </span>
          </div>
        ) : null}
      </Card>

      {logsQuery.isError ? (
        <Notice tone="error" title="Activity could not be loaded">
          <p>{getErrorMessage(logsQuery.error)}</p>
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={() => void logsQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Notice>
      ) : !data ? (
        <Card>
          <LoadingBlock label="Loading the audit trail…" />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-500" aria-live="polite">
              {total === 0
                ? 'No matching events'
                : `Showing ${formatNumber(rangeStart)}–${formatNumber(rangeEnd)} of ${formatNumber(total)} matching event${total === 1 ? '' : 's'}`}
              {hasFilters ? ' with the current filters' : ''}.
            </p>
            {logsQuery.isFetching ? (
              <span className="text-[11.5px] text-ink-400" role="status">
                Refreshing…
              </span>
            ) : null}
          </div>

          {data.items.length === 0 ? (
            <Card>
              <EmptyState
                icon={<History className="h-5 w-5" aria-hidden="true" />}
                title={
                  hasFilters ? 'No activity matches these filters' : 'No activity recorded yet'
                }
                description={
                  hasFilters
                    ? 'Try a different action or campaign, or clear the filters to see the full audit trail.'
                    : 'Every campaign action — creating a brief, editing budgets, generating creative, approvals and simulated launches — will be recorded here automatically.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : (
                    <Link to="/planner">
                      <Button icon={<Megaphone className="h-4 w-4" aria-hidden="true" />}>
                        Plan a campaign
                      </Button>
                    </Link>
                  )
                }
              />
            </Card>
          ) : (
            <>
              {/* Desktop table */}
              <Card
                className={cx(
                  'hidden overflow-hidden md:block',
                  logsQuery.isFetching && 'opacity-60',
                )}
                aria-busy={logsQuery.isFetching}
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left">
                    <thead>
                      <tr className="border-b border-line bg-canvas/50 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                        <th scope="col" className="px-5 py-2.5">
                          Event
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          User
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Campaign
                        </th>
                        <th scope="col" className="px-5 py-2.5 text-right">
                          When
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.items.map((item) => {
                        const isExpanded = expanded.has(item.id);
                        const hasDetails = Boolean(
                          item.metadata || item.entityType || item.entityId,
                        );
                        return (
                          <tr
                            key={item.id}
                            className="align-top transition-colors hover:bg-canvas/40"
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-start gap-3">
                                <AuditActionTile action={item.action} />
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold leading-5 text-ink-950">
                                    {AUDIT_ACTION_LABELS[item.action] ?? item.action}
                                  </p>
                                  <p className="mt-0.5 max-w-2xl text-xs leading-5 text-ink-600">
                                    {item.details}
                                  </p>
                                  {hasDetails ? (
                                    <button
                                      type="button"
                                      onClick={() => toggleExpanded(item.id)}
                                      aria-expanded={isExpanded}
                                      className="mt-1.5 inline-flex items-center gap-1 rounded text-[11.5px] font-medium text-ink-500 transition-colors hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                                    >
                                      <ChevronDown
                                        className={cx(
                                          'h-3.5 w-3.5 transition-transform',
                                          isExpanded && 'rotate-180',
                                        )}
                                        aria-hidden="true"
                                      />
                                      {isExpanded ? 'Hide details' : 'Details'}
                                    </button>
                                  ) : null}
                                  {isExpanded ? (
                                    <div className="mt-2 space-y-2">
                                      {item.entityType || item.entityId ? (
                                        <p className="break-all font-mono text-[11px] leading-5 text-ink-500">
                                          entity: {item.entityType ?? '—'} · {item.entityId ?? '—'}
                                        </p>
                                      ) : null}
                                      {item.metadata ? (
                                        <pre className="max-h-56 max-w-2xl overflow-auto rounded-lg border border-line bg-canvas/70 p-3 font-mono text-[11px] leading-5 text-ink-700">
                                          {JSON.stringify(item.metadata, null, 2)}
                                        </pre>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5">
                              <p className="text-[12.5px] font-medium text-ink-900">
                                {item.user?.name ?? 'System'}
                              </p>
                              <p className="mt-0.5 text-[11.5px] text-ink-500">
                                {item.userRole ? ROLE_LABELS[item.userRole] : 'Unknown role'}
                              </p>
                            </td>
                            <td className="max-w-[230px] px-3 py-3.5">
                              {item.campaign ? (
                                <Link
                                  to={`/campaigns/${item.campaign.id}`}
                                  className="block truncate text-[12.5px] font-medium text-brand-700 hover:text-brand-900"
                                >
                                  {item.campaign.title}
                                </Link>
                              ) : (
                                <span className="text-xs text-ink-400">Workspace</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                              <p
                                className="text-xs font-medium text-ink-700"
                                title={formatDateTime(item.createdAt)}
                              >
                                {relativeTime(item.createdAt)}
                              </p>
                              <p className="mt-0.5 text-[11px] text-ink-500">
                                {formatDateTime(item.createdAt)}
                              </p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Mobile cards */}
              <ul
                className={cx('space-y-3 md:hidden', logsQuery.isFetching && 'opacity-60')}
                aria-busy={logsQuery.isFetching}
              >
                {data.items.map((item) => {
                  const isExpanded = expanded.has(item.id);
                  const hasDetails = Boolean(item.metadata || item.entityType || item.entityId);
                  return (
                    <li
                      key={item.id}
                      className="rounded-xl border border-line bg-surface p-4 shadow-card"
                    >
                      <div className="flex items-start gap-3">
                        <AuditActionTile action={item.action} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                            <p className="text-[13.5px] font-semibold leading-5 text-ink-950">
                              {AUDIT_ACTION_LABELS[item.action] ?? item.action}
                            </p>
                            <span
                              className="shrink-0 text-[11px] text-ink-500"
                              title={formatDateTime(item.createdAt)}
                            >
                              {relativeTime(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-5 text-ink-600">{item.details}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] text-ink-500">
                            <span className="font-medium text-ink-700">
                              {item.user?.name ?? 'System'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.userRole ? ROLE_LABELS[item.userRole] : 'Unknown role'}
                            </span>
                            {item.campaign ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <Link
                                  to={`/campaigns/${item.campaign.id}`}
                                  className="truncate font-medium text-brand-700 hover:text-brand-900"
                                >
                                  {item.campaign.title}
                                </Link>
                              </>
                            ) : null}
                          </div>
                          <p className="mt-1 text-[11px] text-ink-400">
                            {formatDateTime(item.createdAt)}
                          </p>
                          {hasDetails ? (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleExpanded(item.id)}
                                aria-expanded={isExpanded}
                                className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-500 hover:text-ink-800"
                              >
                                <ChevronDown
                                  className={cx(
                                    'h-3.5 w-3.5 transition-transform',
                                    isExpanded && 'rotate-180',
                                  )}
                                  aria-hidden="true"
                                />
                                {isExpanded ? 'Hide details' : 'Details'}
                              </button>
                              {isExpanded ? (
                                <div className="mt-2 space-y-2">
                                  {item.entityType || item.entityId ? (
                                    <p className="break-all font-mono text-[11px] leading-5 text-ink-500">
                                      entity: {item.entityType ?? '—'} · {item.entityId ?? '—'}
                                    </p>
                                  ) : null}
                                  {item.metadata ? (
                                    <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-canvas/70 p-3 font-mono text-[11px] leading-5 text-ink-700">
                                      {JSON.stringify(item.metadata, null, 2)}
                                    </pre>
                                  ) : null}
                                </div>
                              ) : null}
                            </>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <Card className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-ink-500">
                  Page <span className="font-mono text-ink-800">{page}</span> of{' '}
                  <span className="font-mono text-ink-800">{totalPages}</span>
                  <span className="ml-2 text-ink-400">· {formatNumber(total)} total</span>
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page <= 1 || logsQuery.isFetching}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPage((current) => current + 1)}
                    disabled={!data.hasMore || logsQuery.isFetching}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </Card>
            </>
          )}
        </>
      )}

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:p-5">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-600"
          aria-hidden="true"
        >
          <History className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-ink-900">Append-only by design</p>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-ink-600">
            Each entry records the acting user and role, the action, the campaign it belongs to,
            structured details and a timestamp. EDMO 360 exposes no API to modify or delete audit
            records, so this history cannot be rewritten from the app.
          </p>
        </div>
        <Badge tone="neutral" className="w-fit shrink-0 sm:ml-auto">
          Read-only
        </Badge>
      </Card>
    </div>
  );
}
