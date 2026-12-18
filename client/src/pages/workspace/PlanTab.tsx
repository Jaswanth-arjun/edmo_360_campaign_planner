import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CircleDollarSign, Lock, RefreshCw, Save, Sparkles, Wand2 } from 'lucide-react';
import {
  CHANNEL_LABELS,
  computePlanningSummary,
  estimateRegistrations,
  isPaidChannel,
  type CampaignDto,
  type PlanningSummary,
  type RecommendationDto,
} from '../../../../shared/src';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Notice,
  ProgressBar,
  cx,
  useToast,
} from '@/components/ui';
import { applyCampaignUpdate, useAssumptionsQuery } from '@/hooks/useWorkspace';
import { apiRequest, getErrorMessage } from '@/lib/api';
import { CHANNEL_META } from '@/lib/channelMeta';
import {
  centsToDollarInput,
  formatCurrency,
  formatDateTime,
  formatNumber,
  parseDollarInput,
} from '@/lib/format';
import { useWorkspaceCampaign } from './CampaignWorkspacePage';

/* ------------------------------------------------------------------ */
/* Draft state helpers                                                  */
/* ------------------------------------------------------------------ */

interface DraftEntry {
  isSelected: boolean;
  amountInput: string;
}

type DraftMap = Record<string, DraftEntry>;

const MIN_PAID_ALLOCATION_CENTS = 100;

function buildDraft(recommendations: RecommendationDto[]): DraftMap {
  return Object.fromEntries(
    recommendations.map((rec) => [
      rec.id,
      {
        isSelected: rec.isSelected,
        amountInput: isPaidChannel(rec.channel)
          ? centsToDollarInput(rec.allocatedBudgetCents)
          : '0',
      },
    ]),
  );
}

interface PlanRow {
  rec: RecommendationDto;
  paid: boolean;
  isSelected: boolean;
  amountInput: string;
  /** Parsed allocation in cents; 0 for unselected/organic; null when the input is invalid. */
  cents: number | null;
  error: string | null;
  estimate: number;
}

/* ------------------------------------------------------------------ */
/* Presentational pieces                                                */
/* ------------------------------------------------------------------ */

function ChannelTile({
  channel,
  muted = false,
}: {
  channel: RecommendationDto['channel'];
  muted?: boolean;
}) {
  const meta = CHANNEL_META[channel];
  const Icon = meta.icon;
  return (
    <span
      className={cx(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
        meta.tile,
        muted && 'opacity-60',
      )}
      aria-hidden="true"
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}

function PlanSummaryCard({
  summary,
  selectedCount,
  totalCount,
  children,
}: {
  summary: PlanningSummary;
  selectedCount: number;
  totalCount: number;
  children?: ReactNode;
}) {
  const overBudget = summary.remainingBudgetCents < 0;
  const allocatedPct =
    summary.totalBudgetCents > 0
      ? (summary.selectedBudgetCents / summary.totalBudgetCents) * 100
      : 0;
  const shortfall = Math.max(0, summary.registrationGoal - summary.estimatedRegistrations);

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[14px] font-semibold text-ink-950">Budget</h2>
        <span className="font-mono text-[11px] text-ink-500">
          {formatCurrency(summary.selectedBudgetCents)} / {formatCurrency(summary.totalBudgetCents)}
        </span>
      </div>
      <ProgressBar
        value={allocatedPct}
        tone={overBudget ? 'red' : 'brand'}
        className="mt-3"
        label="Share of paid budget allocated to selected campaigns"
      />
      <dl className="mt-4 space-y-2 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-600">Paid budget</dt>
          <dd className="font-mono text-ink-900">{formatCurrency(summary.totalBudgetCents)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-600">Allocated to selected</dt>
          <dd className="font-mono text-ink-900">{formatCurrency(summary.selectedBudgetCents)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-2">
          <dt className="font-medium text-ink-800">Remaining</dt>
          <dd
            className={cx('font-mono font-medium', overBudget ? 'text-signal-red' : 'text-ink-950')}
          >
            {overBudget
              ? `${formatCurrency(Math.abs(summary.remainingBudgetCents))} over budget`
              : formatCurrency(summary.remainingBudgetCents)}
          </dd>
        </div>
      </dl>

      <div className="mt-5 border-t border-line pt-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-500">Estimated registrations</p>
            <p className="mt-1 font-mono text-[28px] font-medium leading-none tracking-[-0.02em] text-ink-950">
              {formatNumber(summary.estimatedRegistrations)}
            </p>
          </div>
          <p className="text-right text-xs leading-5 text-ink-500">
            Goal
            <span className="mt-0.5 block font-mono text-[14px] font-medium text-ink-800">
              {formatNumber(summary.registrationGoal)}
            </span>
          </p>
        </div>
        <ProgressBar
          value={summary.goalProgressPct}
          tone={summary.meetsGoal ? 'green' : 'amber'}
          className="mt-3"
          label="Progress toward the registration goal"
        />
        <p
          className={cx(
            'mt-2 text-xs leading-5',
            summary.meetsGoal ? 'font-medium text-signal-green' : 'font-medium text-signal-amber',
          )}
        >
          {summary.meetsGoal
            ? `Projected to meet the goal (${formatNumber(summary.goalProgressPct)}% of target).`
            : `Projected at ${formatNumber(summary.goalProgressPct)}% of goal — ${formatNumber(shortfall)} registration${shortfall === 1 ? '' : 's'} short.`}
        </p>
        <p className="mt-1 text-[11.5px] leading-5 text-ink-500">
          {formatNumber(selectedCount)} of {formatNumber(totalCount)} recommended campaigns
          selected. Paid estimates are floor(budget ÷ cost per registration); organic social uses a
          non-paid reach model.
        </p>
      </div>
      {children}
    </Card>
  );
}

function ApprovedRecCard({
  rec,
  organicRegistrations,
}: {
  rec: RecommendationDto;
  organicRegistrations: number;
}) {
  const meta = CHANNEL_META[rec.channel];
  const paid = isPaidChannel(rec.channel);
  const estimate = estimateRegistrations(
    rec.channel,
    rec.allocatedBudgetCents,
    rec.costPerRegistrationCents,
    organicRegistrations,
  );
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <ChannelTile channel={rec.channel} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <h3 className="text-[14.5px] font-semibold leading-5 text-ink-950">{rec.name}</h3>
              <p className="mt-0.5 text-xs text-ink-500">
                {CHANNEL_LABELS[rec.channel]} · {meta.placement}
              </p>
            </div>
            <Badge tone="green">Approved in plan</Badge>
          </div>
          <p className="mt-2.5 text-[13px] leading-6 text-ink-700">{rec.rationale}</p>
          <p className="mt-1.5 text-xs leading-5 text-ink-500">
            <span className="font-medium text-ink-600">Audience:</span> {rec.targetAudience}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-line bg-canvas/60 p-3 sm:grid-cols-3">
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                Allocated budget
              </dt>
              <dd className="mt-1 font-mono text-[14px] font-medium text-ink-950">
                {paid ? formatCurrency(rec.allocatedBudgetCents) : 'No paid budget'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                Cost per registration
              </dt>
              <dd className="mt-1 font-mono text-[14px] font-medium text-ink-950">
                {paid ? formatCurrency(rec.costPerRegistrationCents, true) : 'Organic model'}
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-1 sm:text-right">
              <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                Est. registrations
              </dt>
              <dd className="mt-1 font-mono text-[17px] font-medium text-ink-950">
                {formatNumber(estimate)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Plan tab                                                             */
/* ------------------------------------------------------------------ */

export function PlanTab() {
  const campaign = useWorkspaceCampaign();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const assumptionsQuery = useAssumptionsQuery();

  const [draft, setDraft] = useState<DraftMap | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [recsBusy, setRecsBusy] = useState(false);
  const [recsError, setRecsError] = useState<string | null>(null);

  const recommendations = campaign.recommendations;
  const recSignature = recommendations
    .map((rec) => `${rec.id}:${rec.isSelected}:${rec.allocatedBudgetCents}:${rec.updatedAt}`)
    .join('|');

  // Any successful save (or external refresh with new server values) discards the local draft.
  useEffect(() => {
    setDraft(null);
    setSaveError(null);
  }, [recSignature]);

  const base = useMemo(() => buildDraft(recommendations), [recommendations]);
  const current = draft ?? base;

  const organicRegistrations =
    assumptionsQuery.data?.assumptions.organic.estimatedRegistrations ??
    recommendations.find((rec) => rec.channel === 'ORGANIC_SOCIAL')?.estimatedRegistrations ??
    0;

  const rows: PlanRow[] = recommendations.map((rec) => {
    const paid = isPaidChannel(rec.channel);
    const entry = current[rec.id] ??
      base[rec.id] ?? { isSelected: rec.isSelected, amountInput: '0' };
    const isSelected = entry.isSelected;
    let cents: number | null = 0;
    let error: string | null = null;
    if (paid && isSelected) {
      const parsed = parseDollarInput(entry.amountInput);
      if (parsed === null) {
        cents = null;
        error =
          entry.amountInput.trim() === ''
            ? 'Enter a dollar allocation, or deselect this campaign.'
            : 'Enter a valid dollar amount with up to 2 decimals.';
      } else if (parsed < MIN_PAID_ALLOCATION_CENTS) {
        cents = parsed;
        error = 'Selected paid campaigns need at least $1.00 — or deselect this campaign.';
      } else {
        cents = parsed;
      }
    }
    const estimate =
      isSelected && cents !== null
        ? estimateRegistrations(
            rec.channel,
            paid ? cents : 0,
            rec.costPerRegistrationCents,
            organicRegistrations,
          )
        : 0;
    return { rec, paid, isSelected, amountInput: entry.amountInput, cents, error, estimate };
  });

  const dirty =
    draft !== null &&
    recommendations.some((rec) => {
      const entry = draft[rec.id];
      if (!entry) return false;
      if (entry.isSelected !== rec.isSelected) return true;
      if (!isPaidChannel(rec.channel) || !entry.isSelected) return false;
      return parseDollarInput(entry.amountInput) !== rec.allocatedBudgetCents;
    });

  const summary = computePlanningSummary({
    registrationGoal: campaign.brief.registrationGoal,
    totalBudgetCents: campaign.brief.paidBudgetCents,
    organicRegistrations,
    recommendations: rows.map((row) => ({
      channel: row.rec.channel,
      isSelected: row.isSelected,
      allocatedBudgetCents: row.paid ? (row.cents ?? 0) : 0,
      costPerRegistrationCents: row.rec.costPerRegistrationCents,
    })),
  });

  const invalidRows = rows.filter((row) => row.error !== null);
  const overBudget = summary.remainingBudgetCents < 0;
  const overByCents = Math.max(0, -summary.remainingBudgetCents);
  const noneSelected = rows.length > 0 && rows.every((row) => !row.isSelected);
  const blockingErrors = invalidRows.length > 0 || overBudget;
  const selectedRows = rows.filter((row) => row.isSelected);

  const updateDraft = (updater: (previous: DraftMap) => DraftMap) => {
    setDraft((previous) => updater(previous ?? base));
    setSaveError(null);
  };

  const toggleRow = (row: PlanRow) => {
    updateDraft((previous) => {
      const entry = previous[row.rec.id] ?? base[row.rec.id];
      if (entry.isSelected) {
        return { ...previous, [row.rec.id]: { isSelected: false, amountInput: '0' } };
      }
      const restoreCents = row.paid
        ? row.rec.allocatedBudgetCents >= MIN_PAID_ALLOCATION_CENTS
          ? row.rec.allocatedBudgetCents
          : row.rec.suggestedBudgetCents
        : 0;
      return {
        ...previous,
        [row.rec.id]: {
          isSelected: true,
          amountInput: row.paid ? centsToDollarInput(restoreCents) : '0',
        },
      };
    });
  };

  const setAmount = (recId: string, raw: string) => {
    const cleaned = raw.replace(/[^\d.]/g, '').slice(0, 12);
    updateDraft((previous) => {
      const entry = previous[recId] ?? base[recId];
      return { ...previous, [recId]: { ...entry, amountInput: cleaned } };
    });
  };

  const saveChanges = async () => {
    if (!dirty || blockingErrors || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}/recommendations`, {
        method: 'PUT',
        body: {
          recommendations: rows.map((row) => ({
            id: row.rec.id,
            isSelected: row.isSelected,
            allocatedBudgetCents: row.paid && row.isSelected ? (row.cents ?? 0) : 0,
          })),
        },
      });
      applyCampaignUpdate(queryClient, updated);
      setDraft(null);
      toast.success(
        'Plan updated',
        'Selections and budget allocations were saved to the campaign.',
      );
    } catch (error) {
      const message = getErrorMessage(error, 'The plan changes could not be saved.');
      setSaveError(message);
      toast.error('Could not save plan changes', message);
      void queryClient.invalidateQueries({ queryKey: ['campaign', campaign.id] });
    } finally {
      setSaving(false);
    }
  };

  const approveAndGenerate = async () => {
    if (dialogBusy) return;
    setDialogBusy(true);
    setGenerationError(null);
    try {
      const approved = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}/approve-plan`, {
        method: 'POST',
      });
      applyCampaignUpdate(queryClient, approved);
      try {
        const generated = await apiRequest<CampaignDto>(
          `/campaigns/${campaign.id}/assets/generate`,
          {
            method: 'POST',
          },
        );
        applyCampaignUpdate(queryClient, generated);
        setConfirmOpen(false);
        toast.success(
          'Plan approved & creative generated',
          'Each asset starts as a draft — review, validate and approve every one before launch.',
        );
        navigate(`/campaigns/${campaign.id}/creative`);
      } catch (generationFailure) {
        const message = getErrorMessage(generationFailure, 'Creative generation failed.');
        setConfirmOpen(false);
        setGenerationError(message);
        toast.error('Plan approved, but creative generation failed', message);
        void queryClient.invalidateQueries({ queryKey: ['campaign', campaign.id] });
      }
    } catch (error) {
      setConfirmOpen(false);
      toast.error('Could not approve the plan', getErrorMessage(error));
      void queryClient.invalidateQueries({ queryKey: ['campaign', campaign.id] });
    } finally {
      setDialogBusy(false);
    }
  };

  const generateCreative = async () => {
    if (generating) return;
    setGenerating(true);
    setGenerationError(null);
    try {
      const generated = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}/assets/generate`, {
        method: 'POST',
      });
      applyCampaignUpdate(queryClient, generated);
      toast.success(
        'Creative assets generated',
        'Review, edit and approve each asset before launch.',
      );
      navigate(`/campaigns/${campaign.id}/creative`);
    } catch (error) {
      const message = getErrorMessage(error, 'Creative generation failed.');
      setGenerationError(message);
      toast.error('Creative generation failed', message);
      void queryClient.invalidateQueries({ queryKey: ['campaign', campaign.id] });
    } finally {
      setGenerating(false);
    }
  };

  const generateRecommendations = async () => {
    if (recsBusy) return;
    setRecsBusy(true);
    setRecsError(null);
    try {
      const updated = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}/recommendations`, {
        method: 'POST',
      });
      applyCampaignUpdate(queryClient, updated);
      setDraft(null);
      toast.success(
        'Recommendations generated',
        'Review the suggested channels and budgets below.',
      );
    } catch (error) {
      const message = getErrorMessage(error, 'Recommendations could not be generated.');
      setRecsError(message);
      toast.error('Could not generate recommendations', message);
    } finally {
      setRecsBusy(false);
    }
  };

  const disclaimer =
    assumptionsQuery.data?.assumptions.disclaimer ??
    'Estimates use illustrative cost-per-registration assumptions and are rounded down to whole registrations. They are not guarantees of advertising performance.';

  /* ---------------------------------------------------------------- */
  /* No recommendations yet                                            */
  /* ---------------------------------------------------------------- */
  if (recommendations.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
          title="No recommendations yet"
          description="EDMO 360 builds 4–6 contextual channel recommendations from this brief — each with a rationale, suggested budget and registration projection within your paid budget."
          action={
            <div className="flex flex-col items-center gap-3">
              <Button
                onClick={() => void generateRecommendations()}
                loading={recsBusy}
                icon={!recsBusy ? <Wand2 className="h-4 w-4" aria-hidden="true" /> : undefined}
              >
                {recsBusy ? 'Generating recommendations…' : 'Generate recommendations'}
              </Button>
              <Link to="brief" className="text-xs font-medium text-brand-700 hover:text-brand-900">
                Review the brief first
              </Link>
            </div>
          }
        />
        {recsError ? (
          <div className="px-5 pb-5 sm:px-6">
            <Notice tone="error" title="Recommendations could not be generated">
              {recsError}
            </Notice>
          </div>
        ) : null}
      </Card>
    );
  }

  /* ---------------------------------------------------------------- */
  /* Plan approved (read-only)                                          */
  /* ---------------------------------------------------------------- */
  if (campaign.plan) {
    const plan = campaign.plan;
    const unselected = recommendations.filter((rec) => !rec.isSelected);
    const hasAssets = campaign.assets.length > 0;

    return (
      <div className="space-y-5">
        <Notice
          tone={generationError ? 'error' : 'success'}
          title={
            generationError ? 'Plan approved — creative generation needs a retry' : 'Plan approved'
          }
          action={
            hasAssets ? (
              <Link to="../creative">
                <Button size="sm" icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}>
                  Review creative
                </Button>
              </Link>
            ) : (
              <Button
                size="sm"
                onClick={() => void generateCreative()}
                loading={generating}
                icon={
                  !generating ? <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> : undefined
                }
              >
                {generating ? 'Generating…' : 'Generate creative assets'}
              </Button>
            )
          }
        >
          <p>
            Approved{plan.approvedBy ? ` by ${plan.approvedBy.name}` : ''} on{' '}
            {formatDateTime(plan.approvedAt)}. Selections and budgets are locked.
            {generationError
              ? ` Creative generation failed: ${generationError}`
              : hasAssets
                ? ' Creative assets are ready for review and approval.'
                : ' Generate creative assets to continue to review.'}
          </p>
        </Notice>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
                Approved channel plan
              </h2>
              <p className="mt-1 text-[13px] leading-6 text-ink-600">
                These are the campaigns that will run when you simulate the launch. Every one needs
                an approved ad copy asset before launch.
              </p>
            </div>
            {selectedRows.length === 0 ? (
              <Notice tone="warning" title="No campaigns were selected">
                This plan was approved without any selected campaigns, so there is nothing to
                launch.
              </Notice>
            ) : (
              selectedRows.map((row) => (
                <ApprovedRecCard
                  key={row.rec.id}
                  rec={row.rec}
                  organicRegistrations={organicRegistrations}
                />
              ))
            )}

            {unselected.length > 0 ? (
              <Card className="overflow-hidden">
                <div className="border-b border-line px-5 py-3.5">
                  <h3 className="text-[13.5px] font-semibold text-ink-900">
                    Not selected ({unselected.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-500">
                    These channels were left out of the approved plan.
                  </p>
                </div>
                <ul className="divide-y divide-line">
                  {unselected.map((rec) => (
                    <li key={rec.id} className="flex items-center gap-3 px-5 py-3">
                      <ChannelTile channel={rec.channel} muted />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-ink-700">{rec.name}</p>
                        <p className="text-xs text-ink-500">{CHANNEL_LABELS[rec.channel]}</p>
                      </div>
                      <Badge>Not selected</Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </div>

          <aside className="space-y-4 xl:sticky xl:top-[84px]">
            <PlanSummaryCard
              summary={campaign.planningSummary}
              selectedCount={selectedRows.length}
              totalCount={recommendations.length}
            >
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-canvas/70 px-3 py-2.5 text-xs leading-5 text-ink-600">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                <span>
                  <span className="font-medium text-ink-800">Locked.</span> Selections and budgets
                  cannot change after approval. Each selected channel gets an ad copy asset to
                  review.
                </span>
              </div>
              <div className="mt-4 grid gap-2">
                <Link to="../creative">
                  <Button
                    className="w-full"
                    icon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  >
                    Review creative assets
                  </Button>
                </Link>
                <Link to="../launch">
                  <Button variant="secondary" className="w-full">
                    Go to launch
                  </Button>
                </Link>
              </div>
            </PlanSummaryCard>
            <p className="px-1 text-[11.5px] leading-5 text-ink-500">{disclaimer}</p>
          </aside>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- */
  /* Draft plan (interactive)                                          */
  /* ---------------------------------------------------------------- */
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
            Campaign plan &amp; budget
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-600">
            Choose which recommended campaigns run and how the{' '}
            {formatCurrency(campaign.brief.paidBudgetCents)} paid budget is split between them.
            Allocations can’t exceed the available budget; totals and projections update as you
            type.
          </p>
        </div>
        <span className="shrink-0 text-xs text-ink-500">
          {selectedRows.length} of {rows.length} selected
        </span>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-3">
          {rows.map((row) => {
            const meta = CHANNEL_META[row.rec.channel];
            return (
              <Card
                key={row.rec.id}
                className={cx('p-4 transition-colors sm:p-5', !row.isSelected && 'bg-canvas/50')}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={row.isSelected}
                    onChange={() => toggleRow(row)}
                    aria-label={`Include ${row.rec.name}`}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-line-strong accent-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2"
                  />
                  <ChannelTile channel={row.rec.channel} muted={!row.isSelected} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0">
                        <h3
                          className={cx(
                            'text-[14.5px] font-semibold leading-5',
                            row.isSelected ? 'text-ink-950' : 'text-ink-600',
                          )}
                        >
                          {row.rec.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {CHANNEL_LABELS[row.rec.channel]} · {meta.placement}
                        </p>
                      </div>
                      <Badge tone={row.isSelected ? 'brand' : 'neutral'}>
                        {row.isSelected ? 'Selected' : 'Not selected'}
                      </Badge>
                    </div>

                    <p
                      className={cx(
                        'mt-2.5 text-[13px] leading-6',
                        row.isSelected ? 'text-ink-700' : 'text-ink-500',
                      )}
                    >
                      {row.rec.rationale}
                    </p>
                    <p className="mt-1.5 text-xs leading-5 text-ink-500">
                      <span className="font-medium text-ink-600">Audience:</span>{' '}
                      {row.rec.targetAudience}
                    </p>

                    <div className="mt-4 grid gap-3 rounded-lg border border-line bg-canvas/60 p-3 sm:grid-cols-[minmax(0,1fr)_170px_108px] sm:items-start">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                          Budget allocation
                        </p>
                        <div className="mt-1.5">
                          {row.paid ? (
                            <Input
                              value={row.amountInput}
                              onChange={(event) => setAmount(row.rec.id, event.target.value)}
                              disabled={!row.isSelected}
                              inputMode="decimal"
                              autoComplete="off"
                              prefix="$"
                              suffix="USD"
                              placeholder="0"
                              aria-label={`Budget allocation for ${row.rec.name}`}
                              invalid={Boolean(row.error)}
                              className="font-mono"
                            />
                          ) : (
                            <div className="flex h-10 items-center rounded-lg border border-line bg-ink-100/60 px-3 text-[12.5px] text-ink-600">
                              No paid budget — organic reach
                            </div>
                          )}
                        </div>
                        {row.error ? (
                          <p className="mt-1.5 text-xs leading-5 text-signal-red" role="alert">
                            {row.error}
                          </p>
                        ) : !row.isSelected && row.paid ? (
                          <p className="mt-1.5 text-xs leading-5 text-ink-500">
                            Deselected — its allocation is released back to the budget.
                          </p>
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                          Suggested
                        </p>
                        <p className="mt-1.5 text-[13px] leading-5 text-ink-800">
                          {row.paid ? (
                            <>
                              <span className="font-mono">
                                {formatCurrency(row.rec.suggestedBudgetCents)}
                              </span>
                              <span className="mt-0.5 block text-[11.5px] text-ink-500">
                                {formatCurrency(row.rec.costPerRegistrationCents, true)} per
                                registration
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="font-medium">$0 paid</span>
                              <span className="mt-0.5 block text-[11.5px] text-ink-500">
                                Organic reach model
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="min-w-0 sm:text-right">
                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-500">
                          Est. registrations
                        </p>
                        <p
                          className={cx(
                            'mt-1.5 font-mono text-[18px] font-medium leading-6',
                            row.isSelected ? 'text-ink-950' : 'text-ink-400',
                          )}
                        >
                          {row.isSelected ? formatNumber(row.estimate) : '0'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}

          <p className="px-1 text-xs leading-5 text-ink-500">
            Suggested allocations are a starting point only. Toggle a campaign to include or exclude
            it, and edit any paid allocation in whole dollars or cents (minimum $1.00 per selected
            paid campaign).
          </p>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-[84px]">
          <PlanSummaryCard
            summary={summary}
            selectedCount={selectedRows.length}
            totalCount={rows.length}
          >
            <div className="mt-4 space-y-2">
              {saveError ? (
                <Notice tone="error" title="Changes were not saved">
                  {saveError}
                </Notice>
              ) : null}
              {invalidRows.length > 0 ? (
                <Notice tone="error" title="Fix invalid allocations">
                  <ul className="list-disc space-y-0.5 pl-4 text-xs leading-5">
                    {invalidRows.map((row) => (
                      <li key={row.rec.id}>
                        {row.rec.name}: {row.error}
                      </li>
                    ))}
                  </ul>
                </Notice>
              ) : null}
              {overBudget ? (
                <Notice tone="error" title="Selected budgets exceed the available budget">
                  Selected paid allocations total {formatCurrency(summary.selectedBudgetCents)},
                  which is {formatCurrency(overByCents)} over the{' '}
                  {formatCurrency(campaign.brief.paidBudgetCents)} paid budget. Reduce an allocation
                  or deselect a campaign.
                </Notice>
              ) : null}
              {noneSelected ? (
                <Notice tone="warning" title="Select at least one campaign">
                  The plan needs at least one selected campaign before it can be approved.
                </Notice>
              ) : null}
              {!blockingErrors && !noneSelected && !summary.meetsGoal ? (
                <Notice tone="warning" title="Projected below your registration goal">
                  Projected {formatNumber(summary.estimatedRegistrations)} registrations against a
                  goal of {formatNumber(summary.registrationGoal)}. You can still approve below
                  goal, or rebalance budgets to close the gap.
                </Notice>
              ) : null}
              {!blockingErrors && !noneSelected && summary.meetsGoal ? (
                <p className="flex items-center gap-1.5 text-xs font-medium text-signal-green">
                  <CircleDollarSign className="h-3.5 w-3.5" aria-hidden="true" />
                  Within budget and projected to meet the registration goal.
                </p>
              ) : null}
              {dirty ? (
                <p className="rounded-lg border border-[#F3E2C4] bg-signal-amberSoft/60 px-3 py-2 text-xs leading-5 text-ink-700">
                  You have unsaved changes.{' '}
                  {blockingErrors
                    ? 'Resolve the issues above to save.'
                    : 'Save changes before approving the plan.'}
                </p>
              ) : null}
            </div>

            <div className="mt-4 grid gap-2">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => void saveChanges()}
                disabled={!dirty || blockingErrors || saving}
                loading={saving}
                icon={!saving ? <Save className="h-4 w-4" aria-hidden="true" /> : undefined}
              >
                {saving ? 'Saving changes…' : dirty ? 'Save changes' : 'No unsaved changes'}
              </Button>
              <Button
                className="w-full"
                onClick={() => setConfirmOpen(true)}
                disabled={dirty || blockingErrors || noneSelected || saving}
                icon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
              >
                Approve plan
              </Button>
            </div>
            <p className="mt-2.5 text-[11.5px] leading-5 text-ink-500">
              Approving locks selections and budgets, then generates channel ad copy, a landing page
              and a registration form for review. Nothing launches until every asset is approved and
              you confirm.
            </p>
          </PlanSummaryCard>

          <p className="px-1 text-[11.5px] leading-5 text-ink-500">{disclaimer}</p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => {
          if (!dialogBusy) setConfirmOpen(false);
        }}
        onConfirm={() => void approveAndGenerate()}
        title="Approve this plan and generate creative?"
        description="Approval locks the selected campaigns and their budgets. Creative assets are then generated as drafts for your review."
        confirmLabel={dialogBusy ? 'Approving & generating…' : 'Approve plan & generate creative'}
        cancelLabel="Not yet"
        loading={dialogBusy}
      >
        <div className="space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
              Campaigns going into the plan
            </p>
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
              {selectedRows.map((row) => (
                <li
                  key={row.rec.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium text-ink-900">
                      {row.rec.name}
                    </span>
                    <span className="text-xs text-ink-500">{CHANNEL_LABELS[row.rec.channel]}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-mono text-[13px] text-ink-900">
                      {row.paid ? formatCurrency(row.cents ?? 0) : 'No paid budget'}
                    </span>
                    <span className="text-xs text-ink-500">
                      ≈ {formatNumber(row.estimate)} registrations
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-lg bg-canvas/70 p-3.5">
            <div>
              <dt className="text-xs text-ink-500">Total allocated</dt>
              <dd className="mt-0.5 font-mono text-[15px] font-medium text-ink-950">
                {formatCurrency(summary.selectedBudgetCents)}
                <span className="ml-1 font-sans text-xs font-normal text-ink-500">
                  of {formatCurrency(campaign.brief.paidBudgetCents)}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Projected registrations</dt>
              <dd className="mt-0.5 font-mono text-[15px] font-medium text-ink-950">
                {formatNumber(summary.estimatedRegistrations)}
                <span className="ml-1 font-sans text-xs font-normal text-ink-500">
                  of {formatNumber(campaign.brief.registrationGoal)} goal
                </span>
              </dd>
            </div>
          </dl>

          {!summary.meetsGoal ? (
            <Notice tone="warning" title="Projected below your registration goal">
              This is a planning warning only — you can still approve the plan. Estimates are
              illustrative, not guarantees.
            </Notice>
          ) : (
            <Notice tone="success" title="Projected to meet the registration goal">
              You can still rebalance later only by editing the brief, which requires a new plan
              approval.
            </Notice>
          )}

          <p className="text-xs leading-5 text-ink-500">
            Next, EDMO 360 generates ad copy for each selected channel plus a landing page and a
            registration form. Every asset must pass validation and be approved before the simulated
            launch can run.
          </p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
