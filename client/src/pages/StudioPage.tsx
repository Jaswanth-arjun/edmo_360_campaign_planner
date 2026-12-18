import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  FileText,
  Palette,
  Plus,
  Search,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import {
  ASSET_TYPE_LABELS,
  CHANNEL_LABELS,
  type AssetStatus,
  type Channel,
  type StudioAssetDto,
} from '../../../shared/src';
import {
  AssetStatusPill,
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
import { CHANNEL_META } from '@/lib/channelMeta';
import { formatDateTime, relativeTime, updatedLabel } from '@/lib/format';

type StudioFilter = 'ALL' | AssetStatus;

const FILTERS: Array<{ value: StudioFilter; label: string }> = [
  { value: 'ALL', label: 'All assets' },
  { value: 'DRAFT', label: 'Awaiting approval' },
  { value: 'APPROVED', label: 'Approved' },
];

interface Visual {
  Icon: LucideIcon;
  tile: string;
  typeLabel: string;
  placement: string;
}

function assetVisual(asset: Pick<StudioAssetDto, 'type' | 'channel'>): Visual {
  if (asset.type === 'AD_COPY' && asset.channel) {
    const meta = CHANNEL_META[asset.channel as Channel];
    return {
      Icon: meta.icon,
      tile: meta.tile,
      typeLabel: ASSET_TYPE_LABELS.AD_COPY,
      placement: `${CHANNEL_LABELS[asset.channel as Channel]} · ${meta.placement}`,
    };
  }
  if (asset.type === 'LANDING_PAGE') {
    return {
      Icon: FileText,
      tile: 'bg-copper-50 text-copper-700',
      typeLabel: 'Landing page',
      placement: 'Event landing page',
    };
  }
  return {
    Icon: ClipboardList,
    tile: 'bg-signal-blueSoft text-signal-blue',
    typeLabel: 'Registration form',
    placement: 'Registration capture',
  };
}

function ValidationCell({ asset }: { asset: StudioAssetDto }) {
  const validation = asset.validation;
  if (!validation) {
    return <span className="text-xs text-ink-400">Not checked</span>;
  }
  if (validation.passed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-signal-green">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Passed
        {validation.warnings.length > 0 ? (
          <span className="font-normal text-ink-500">
            · {validation.warnings.length} note{validation.warnings.length === 1 ? '' : 's'}
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-signal-red">
      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
      {validation.errors.length} error{validation.errors.length === 1 ? '' : 's'}
    </span>
  );
}

export function StudioPage() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<StudioFilter>('ALL');
  const [search, setSearch] = useState('');

  const allAssetsQuery = useQuery({
    queryKey: ['assets', 'ALL'],
    queryFn: () => apiRequest<StudioAssetDto[]>('/assets'),
  });

  const filteredQuery = useQuery({
    queryKey: ['assets', filter],
    queryFn: () =>
      apiRequest<StudioAssetDto[]>(
        filter === 'ALL' ? '/assets' : `/assets?status=${encodeURIComponent(filter)}`,
      ),
    enabled: filter !== 'ALL',
  });

  const activeQuery = filter === 'ALL' ? allAssetsQuery : filteredQuery;
  const allAssets = useMemo(() => allAssetsQuery.data ?? [], [allAssetsQuery.data]);
  const tabAssets = useMemo(() => activeQuery.data ?? [], [activeQuery.data]);

  const counts = useMemo(() => {
    let draft = 0;
    let approved = 0;
    for (const asset of allAssets) {
      if (asset.status === 'APPROVED') approved += 1;
      else draft += 1;
    }
    return { ALL: allAssets.length, DRAFT: draft, APPROVED: approved };
  }, [allAssets]);

  const campaignCount = useMemo(
    () => new Set(allAssets.map((asset) => asset.campaignId)).size,
    [allAssets],
  );

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return tabAssets;
    return tabAssets.filter((asset) => {
      const visual = assetVisual(asset);
      return (
        asset.title.toLowerCase().includes(term) ||
        asset.campaign.title.toLowerCase().includes(term) ||
        (asset.recommendationName ?? '').toLowerCase().includes(term) ||
        visual.typeLabel.toLowerCase().includes(term) ||
        visual.placement.toLowerCase().includes(term)
      );
    });
  }, [tabAssets, search]);

  const hasSearch = search.trim().length > 0;
  const hasAnyAssets = counts.ALL > 0;

  const clearFilters = () => {
    setFilter('ALL');
    setSearch('');
  };

  const openAsset = (asset: StudioAssetDto) => {
    navigate(`/campaigns/${asset.campaignId}/creative?asset=${asset.id}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Creative Studio"
        title="Creative Studio"
        description="Every ad copy, landing page and registration form generated across your campaigns — open one to edit, validate and approve it in its campaign workspace."
        actions={
          <Link to="/planner">
            <Button icon={<Plus className="h-4 w-4" aria-hidden="true" />}>New campaign</Button>
          </Link>
        }
      />

      {allAssetsQuery.isLoading ? (
        <Card>
          <LoadingBlock label="Loading creative assets…" />
        </Card>
      ) : allAssetsQuery.isError ? (
        <Notice tone="error" title="Creative Studio could not be loaded">
          <p>{getErrorMessage(allAssetsQuery.error)}</p>
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={() => void allAssetsQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Notice>
      ) : !hasAnyAssets ? (
        <Card>
          <EmptyState
            icon={<Palette className="h-5 w-5" aria-hidden="true" />}
            title="No creative assets yet"
            description="Creative assets appear here once a campaign plan is approved and its ad copy, landing page and registration form are generated. Create a campaign to get started."
            action={
              <Link to="/planner">
                <Button icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                  Plan a campaign
                </Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12.5px] font-medium text-ink-600">Total assets</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-800">
                  <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-[28px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                {counts.ALL}
              </p>
              <p className="mt-2 text-xs leading-5 text-ink-500">
                Across {campaignCount} campaign{campaignCount === 1 ? '' : 's'}
              </p>
            </Card>
            <Card className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12.5px] font-medium text-ink-600">Awaiting approval</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-signal-amberSoft text-signal-amber">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-[28px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                {counts.DRAFT}
              </p>
              <p className="mt-2 text-xs leading-5 text-ink-500">
                Drafts that still need review and approval
              </p>
            </Card>
            <Card className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12.5px] font-medium text-ink-600">Approved</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-signal-greenSoft text-signal-green">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-[28px] font-medium leading-none tracking-[-0.03em] text-ink-950">
                {counts.APPROVED}
              </p>
              <p className="mt-2 text-xs leading-5 text-ink-500">
                Passed validation and ready for simulated launch
              </p>
            </Card>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter assets by status"
            >
              {FILTERS.map((entry) => {
                const active = filter === entry.value;
                return (
                  <button
                    key={entry.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(entry.value)}
                    className={cx(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                      active
                        ? 'border-brand-700 bg-brand-700 text-white shadow-card'
                        : 'border-line bg-surface text-ink-700 hover:border-line-strong hover:text-ink-900',
                    )}
                  >
                    {entry.label}
                    <span
                      className={cx(
                        'rounded px-1 font-mono text-[10.5px]',
                        active ? 'bg-white/15 text-white' : 'bg-ink-100 text-ink-600',
                      )}
                    >
                      {counts[entry.value]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-[300px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search asset, campaign or channel"
                aria-label="Search creative assets"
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-500" aria-live="polite">
              Showing {visible.length} of {counts[filter]} asset{counts[filter] === 1 ? '' : 's'}
              {hasSearch
                ? ' matching your search'
                : filter === 'ALL'
                  ? ''
                  : ` with status “${FILTERS.find((entry) => entry.value === filter)?.label}”`}
              .
            </p>
            {activeQuery.isFetching ? (
              <span className="text-[11.5px] text-ink-400" role="status">
                Refreshing…
              </span>
            ) : null}
          </div>

          {activeQuery.isLoading ? (
            <Card>
              <LoadingBlock label="Loading filtered assets…" />
            </Card>
          ) : activeQuery.isError ? (
            <Notice tone="error" title="These assets could not be loaded">
              <p>{getErrorMessage(activeQuery.error)}</p>
              <div className="mt-3">
                <Button variant="secondary" size="sm" onClick={() => void activeQuery.refetch()}>
                  Try again
                </Button>
              </div>
            </Notice>
          ) : visible.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Search className="h-5 w-5" aria-hidden="true" />}
                title="No assets match these filters"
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
                  <table className="w-full min-w-[940px] text-left">
                    <thead>
                      <tr className="border-b border-line bg-canvas/50 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-500">
                        <th scope="col" className="px-5 py-2.5">
                          Asset
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Campaign
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Type &amp; channel
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Approval
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Validation
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          Updated
                        </th>
                        <th scope="col" className="px-5 py-2.5 text-right">
                          <span className="sr-only">Open</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {visible.map((asset) => {
                        const visual = assetVisual(asset);
                        const Icon = visual.Icon;
                        return (
                          <tr
                            key={asset.id}
                            onClick={() => openAsset(asset)}
                            className="group cursor-pointer transition-colors hover:bg-canvas/60"
                          >
                            <td className="max-w-[280px] px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <span
                                  className={cx(
                                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                    visual.tile,
                                  )}
                                  aria-hidden="true"
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <div className="min-w-0">
                                  <Link
                                    to={`/campaigns/${asset.campaignId}/creative?asset=${asset.id}`}
                                    onClick={(event) => event.stopPropagation()}
                                    className="block truncate text-[13.5px] font-semibold text-ink-950 hover:text-brand-800"
                                  >
                                    {asset.title}
                                  </Link>
                                  <p className="mt-0.5 truncate text-xs text-ink-500">
                                    {asset.recommendationName ?? visual.typeLabel}
                                    <span className="ml-1.5 font-mono text-[11px] text-ink-400">
                                      v{asset.version}
                                    </span>
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="max-w-[220px] px-3 py-3.5">
                              <Link
                                to={`/campaigns/${asset.campaignId}`}
                                onClick={(event) => event.stopPropagation()}
                                className="block truncate text-[13px] font-medium text-brand-700 hover:text-brand-900"
                              >
                                {asset.campaign.title}
                              </Link>
                              <div className="mt-1">
                                <StatusPill status={asset.campaign.status} />
                              </div>
                            </td>
                            <td className="max-w-[200px] px-3 py-3.5">
                              <p className="text-[12.5px] font-medium text-ink-800">
                                {visual.typeLabel}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-ink-500">
                                {visual.placement}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5">
                              <AssetStatusPill status={asset.status} />
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5">
                              <ValidationCell asset={asset} />
                              {asset.validatedAt ? (
                                <p
                                  className="mt-1 text-[11px] text-ink-400"
                                  title={formatDateTime(asset.validatedAt)}
                                >
                                  Checked {relativeTime(asset.validatedAt)}
                                </p>
                              ) : null}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5 text-xs text-ink-500">
                              <span title={updatedLabel(asset.updatedAt)}>
                                {relativeTime(asset.updatedAt)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                              <Link
                                to={`/campaigns/${asset.campaignId}/creative?asset=${asset.id}`}
                                onClick={(event) => event.stopPropagation()}
                                aria-label={`Open ${asset.title} in its campaign workspace`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 transition-colors group-hover:bg-brand-50 group-hover:text-brand-700"
                              >
                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                              </Link>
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
                {visible.map((asset) => {
                  const visual = assetVisual(asset);
                  const Icon = visual.Icon;
                  return (
                    <li key={asset.id}>
                      <Link
                        to={`/campaigns/${asset.campaignId}/creative?asset=${asset.id}`}
                        className="block rounded-xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong"
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={cx(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                              visual.tile,
                            )}
                            aria-hidden="true"
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold leading-5 text-ink-950">
                              {asset.title}
                            </p>
                            <p className="mt-0.5 text-xs text-ink-500">
                              {visual.typeLabel} ·{' '}
                              <span className="font-mono">v{asset.version}</span>
                            </p>
                          </div>
                          <AssetStatusPill status={asset.status} />
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-xs">
                          <div className="min-w-0">
                            <dt className="text-ink-500">Campaign</dt>
                            <dd className="mt-0.5 truncate font-medium text-ink-900">
                              {asset.campaign.title}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-500">Validation</dt>
                            <dd className="mt-0.5">
                              <ValidationCell asset={asset} />
                            </dd>
                          </div>
                        </dl>
                        <p
                          className="mt-2.5 text-[11px] text-ink-500"
                          title={updatedLabel(asset.updatedAt)}
                        >
                          {updatedLabel(asset.updatedAt)}
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <p className="text-xs leading-5 text-ink-500">
            Creative Studio is a library view across campaigns. Editing, version history, validation
            and approval happen inside each campaign&apos;s Creative assets stage.
          </p>
        </>
      )}
    </div>
  );
}
