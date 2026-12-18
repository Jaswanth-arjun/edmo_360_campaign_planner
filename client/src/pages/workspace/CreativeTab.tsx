import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  History,
  Info,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import {
  ASSET_SOURCE_LABELS,
  ASSET_TYPE_LABELS,
  ASSET_VERSION_CHANGE_LABELS,
  CHANNEL_LABELS,
  type AssetDto,
  type AssetType,
  type AssetVersionChange,
  type AssetVersionDto,
  type CampaignDto,
  type ValidationIssue,
} from '../../../../shared/src';
import {
  AssetStatusPill,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingBlock,
  Notice,
  cx,
  useToast,
} from '@/components/ui';
import { AssetEditor } from '@/components/assets/AssetEditor';
import { AssetPreview } from '@/components/assets/AssetPreview';
import { campaignQueryKey, useInvalidateWorkspace } from '@/hooks/useWorkspace';
import { ApiError, apiRequest, getErrorMessage, type ApiErrorDetail } from '@/lib/api';
import { formatFieldPath, cloneContent } from '@/lib/assetContent';
import { CHANNEL_META } from '@/lib/channelMeta';
import { formatDateTime, relativeTime } from '@/lib/format';
import { useWorkspaceCampaign } from './CampaignWorkspacePage';

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

const TYPE_ORDER: Record<AssetType, number> = {
  AD_COPY: 0,
  LANDING_PAGE: 1,
  REGISTRATION_FORM: 2,
};

interface AssetVisual {
  Icon: LucideIcon;
  tile: string;
  kicker: string;
}

function assetVisual(asset: Pick<AssetDto, 'type' | 'channel'>): AssetVisual {
  if (asset.type === 'AD_COPY' && asset.channel) {
    const meta = CHANNEL_META[asset.channel];
    return {
      Icon: meta.icon,
      tile: meta.tile,
      kicker: `${ASSET_TYPE_LABELS.AD_COPY} · ${CHANNEL_LABELS[asset.channel]}`,
    };
  }
  if (asset.type === 'LANDING_PAGE') {
    return {
      Icon: FileText,
      tile: 'bg-copper-50 text-copper-700',
      kicker: 'Landing page',
    };
  }
  return {
    Icon: ClipboardList,
    tile: 'bg-signal-blueSoft text-signal-blue',
    kicker: 'Registration form',
  };
}

function AssetTile({
  asset,
  size = 'md',
}: {
  asset: Pick<AssetDto, 'type' | 'channel'>;
  size?: 'sm' | 'md';
}) {
  const visual = assetVisual(asset);
  const Icon = visual.Icon;
  return (
    <span
      className={cx(
        'flex shrink-0 items-center justify-center rounded-lg',
        visual.tile,
        size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
      )}
      aria-hidden="true"
    >
      <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
    </span>
  );
}

interface ActionErrorState {
  title: string;
  message: string;
  code: string;
  details: ApiErrorDetail[];
}

function toActionError(error: unknown, title: string, fallback: string): ActionErrorState {
  if (error instanceof ApiError) {
    const approvalBlocked = error.code === 'ASSET_VALIDATION_FAILED';
    return {
      title: approvalBlocked ? 'Approval blocked by validation' : title,
      message: error.message,
      code: error.code,
      details: error.details,
    };
  }
  return { title, message: getErrorMessage(error, fallback), code: 'REQUEST_FAILED', details: [] };
}

/** Replaces one asset in the cached campaign so the UI updates before the refetch resolves. */
function writeAssetToCampaign(queryClient: QueryClient, campaignId: string, asset: AssetDto): void {
  queryClient.setQueryData<CampaignDto>(campaignQueryKey(campaignId), (previous) =>
    previous
      ? {
          ...previous,
          assets: previous.assets.map((entry) => (entry.id === asset.id ? asset : entry)),
        }
      : previous,
  );
}

const VERSION_CHANGE_TONES: Record<AssetVersionChange, 'blue' | 'amber' | 'copper'> = {
  GENERATED: 'blue',
  EDITED: 'amber',
  REGENERATED: 'copper',
};

function IssueRow({ issue, tone }: { issue: ValidationIssue; tone: 'error' | 'warning' }) {
  return (
    <li
      className={cx(
        'rounded-lg border px-3 py-2',
        tone === 'error' ? 'border-[#F6D2CD] bg-white/70' : 'border-[#F3E2C4] bg-white/70',
      )}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px]">
        <span
          className={cx(
            'font-mono font-semibold',
            tone === 'error' ? 'text-signal-red' : 'text-signal-amber',
          )}
        >
          {issue.code}
        </span>
        <span className="text-ink-500">{formatFieldPath(issue.field)}</span>
      </p>
      <p className="mt-0.5 text-xs leading-5 text-ink-800">{issue.message}</p>
    </li>
  );
}

function ValidationPanel({ asset, dirty }: { asset: AssetDto; dirty: boolean }) {
  const validation = asset.validation;
  return (
    <div className="border-t border-line px-4 py-4 sm:px-5">
      {!validation ? (
        <p className="flex items-center gap-2 text-[13px] text-ink-600">
          <Info className="h-4 w-4 text-ink-400" aria-hidden="true" />
          This asset has not been validated yet. Save it to run policy checks.
        </p>
      ) : validation.passed ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-signal-green">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Validation passed
              <span className="font-normal text-ink-500">· v{asset.version}</span>
            </p>
            <span className="text-[11.5px] text-ink-500">
              Checked {formatDateTime(validation.checkedAt)}
            </span>
          </div>
          {dirty ? (
            <p className="mt-1.5 text-xs leading-5 text-ink-500">
              You have unsaved edits — checks will re-run automatically when you save.
            </p>
          ) : null}
          {validation.warnings.length > 0 ? (
            <div className="mt-3 rounded-lg border border-[#F3E2C4] bg-signal-amberSoft/60 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
                <AlertTriangle className="h-3.5 w-3.5 text-signal-amber" aria-hidden="true" />
                {validation.warnings.length} recommendation
                {validation.warnings.length === 1 ? '' : 's'} (not blocking)
              </p>
              <ul className="mt-2 space-y-1.5">
                {validation.warnings.map((issue, index) => (
                  <IssueRow
                    key={`${issue.code}-${issue.field}-${index}`}
                    issue={issue}
                    tone="warning"
                  />
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-signal-red">
              <XCircle className="h-4 w-4" aria-hidden="true" />
              {validation.errors.length} validation issue{validation.errors.length === 1 ? '' : 's'}{' '}
              {validation.errors.length === 1 ? 'blocks' : 'block'} approval
              <span className="font-normal text-ink-500">· v{asset.version}</span>
            </p>
            <span className="text-[11.5px] text-ink-500">
              Checked {formatDateTime(validation.checkedAt)}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-ink-600">
            {dirty
              ? 'These results are for the saved version. Save your edits to re-run validation.'
              : 'The server re-validates this asset when you approve, so approval stays blocked until every error below is fixed.'}
          </p>
          <div className="mt-3 rounded-lg border border-[#EDB9B2] bg-signal-redSoft/60 p-3">
            <ul className="space-y-1.5">
              {validation.errors.map((issue, index) => (
                <IssueRow
                  key={`${issue.code}-${issue.field}-${index}`}
                  issue={issue}
                  tone="error"
                />
              ))}
            </ul>
          </div>
          {validation.warnings.length > 0 ? (
            <div className="mt-3 rounded-lg border border-[#F3E2C4] bg-signal-amberSoft/60 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
                <AlertTriangle className="h-3.5 w-3.5 text-signal-amber" aria-hidden="true" />
                {validation.warnings.length} recommendation
                {validation.warnings.length === 1 ? '' : 's'} (not blocking)
              </p>
              <ul className="mt-2 space-y-1.5">
                {validation.warnings.map((issue, index) => (
                  <IssueRow
                    key={`${issue.code}-${issue.field}-${index}`}
                    issue={issue}
                    tone="warning"
                  />
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Creative tab                                                         */
/* ------------------------------------------------------------------ */

export function CreativeTab() {
  const campaign = useWorkspaceCampaign();
  const queryClient = useQueryClient();
  const invalidateWorkspace = useInvalidateWorkspace();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const launched = campaign.status === 'LAUNCHED';
  const visibleAssets = campaign.assets;

  const assets = useMemo(() => {
    const order = new Map(campaign.recommendations.map((rec) => [rec.id, rec.sortOrder]));
    return [...visibleAssets].sort((a, b) => {
      const typeDiff = TYPE_ORDER[a.type] - TYPE_ORDER[b.type];
      if (typeDiff !== 0) return typeDiff;
      const orderDiff =
        (a.recommendationId ? (order.get(a.recommendationId) ?? 100) : 100) -
        (b.recommendationId ? (order.get(b.recommendationId) ?? 100) : 100);
      if (orderDiff !== 0) return orderDiff;
      return a.title.localeCompare(b.title);
    });
  }, [visibleAssets, campaign.recommendations]);

  const requestedAssetId = searchParams.get('asset');
  const selectedAsset = assets.find((asset) => asset.id === requestedAssetId) ?? assets[0];
  const selectedAssetId = selectedAsset?.id;

  /* ----------------------------- state ----------------------------- */

  const [draft, setDraft] = useState<{ assetId: string; version: number; content: unknown } | null>(
    null,
  );
  const [changeNote, setChangeNote] = useState('');
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<ActionErrorState | null>(null);
  const [approving, setApproving] = useState(false);
  const [actionError, setActionError] = useState<ActionErrorState | null>(null);
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [pendingAssetId, setPendingAssetId] = useState<string | null>(null);
  const [pendingVersion, setPendingVersion] = useState<AssetVersionDto | null>(null);

  // Switching assets always starts from the saved version with a clean editor.
  useEffect(() => {
    setDraft(null);
    setChangeNote('');
    setSaveError(null);
    setActionError(null);
    setRegenerateOpen(false);
    setView('edit');
  }, [selectedAssetId]);

  const versionsQuery = useQuery({
    queryKey: ['asset-versions', selectedAssetId],
    queryFn: () => apiRequest<AssetVersionDto[]>(`/assets/${selectedAssetId}/versions`),
    enabled: Boolean(selectedAssetId),
  });

  const versions = versionsQuery.data ?? selectedAsset?.versions ?? [];

  /* --------------------------- derived ----------------------------- */

  const draftMatches = Boolean(
    selectedAsset &&
    draft &&
    draft.assetId === selectedAsset.id &&
    draft.version === selectedAsset.version,
  );
  const editorContent = selectedAsset
    ? draftMatches && draft
      ? draft.content
      : selectedAsset.content
    : null;
  const dirty = Boolean(
    selectedAsset &&
    draftMatches &&
    draft &&
    JSON.stringify(draft.content) !== JSON.stringify(selectedAsset.content),
  );

  /* --------------------------- actions ----------------------------- */

  const selectAsset = (assetId: string) => {
    if (assetId === selectedAsset?.id) return;
    setDraft(null);
    setChangeNote('');
    setSaveError(null);
    setActionError(null);
    setRegenerateOpen(false);
    setView('edit');
    setSearchParams({ asset: assetId }, { replace: true });
  };

  const handleSelectAsset = (assetId: string) => {
    if (assetId === selectedAsset?.id) return;
    if (dirty) {
      setPendingAssetId(assetId);
      return;
    }
    selectAsset(assetId);
  };

  const handleEditorChange = (next: unknown) => {
    if (!selectedAsset) return;
    setDraft({ assetId: selectedAsset.id, version: selectedAsset.version, content: next });
    setSaveError(null);
  };

  const reloadVersions = async (assetId: string) => {
    await queryClient.invalidateQueries({ queryKey: ['asset-versions', assetId] });
  };

  const generateAssets = async () => {
    if (generating) return;
    setGenerating(true);
    setGenerateError(null);
    try {
      const generated = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}/assets/generate`, {
        method: 'POST',
      });
      queryClient.setQueryData(campaignQueryKey(campaign.id), generated);
      await invalidateWorkspace(campaign.id);
      toast.success(
        'Creative assets generated',
        'Ad copy for each selected channel, a landing page and a registration form are ready for review.',
      );
    } catch (error) {
      const message = getErrorMessage(error, 'Creative assets could not be generated.');
      setGenerateError(message);
      toast.error('Generation failed', message);
      void invalidateWorkspace(campaign.id);
    } finally {
      setGenerating(false);
    }
  };

  const saveChanges = async () => {
    if (!selectedAsset || !dirty || saving || launched) return;
    setSaving(true);
    setSaveError(null);
    setActionError(null);
    const wasApproved = selectedAsset.status === 'APPROVED';
    const currentAsset = selectedAsset;
    try {
      const saved = await apiRequest<AssetDto>(`/assets/${currentAsset.id}`, {
        method: 'PUT',
        body: {
          content: editorContent,
          changeNote: changeNote.trim() ? changeNote.trim() : undefined,
        },
      });
      writeAssetToCampaign(queryClient, campaign.id, saved);
      setDraft({ assetId: saved.id, version: saved.version, content: cloneContent(saved.content) });
      setChangeNote('');
      await Promise.all([invalidateWorkspace(campaign.id), reloadVersions(saved.id)]);
      const validationNote = saved.validation?.passed
        ? 'Validation passed. Approve it when you are ready.'
        : 'Validation still flags issues — fix them before approval.';
      toast.success(
        `Saved as draft · v${saved.version}`,
        wasApproved
          ? `Your edits cleared the previous approval. ${validationNote}`
          : `A new version was recorded. ${validationNote}`,
      );
    } catch (error) {
      const state = toActionError(
        error,
        'Could not save changes',
        'The asset changes could not be saved.',
      );
      setSaveError(state);
      toast.error(state.title, state.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmRegenerate = async () => {
    if (!selectedAsset || regenerating) return;
    setRegenerating(true);
    setActionError(null);
    const currentAsset = selectedAsset;
    try {
      const regenerated = await apiRequest<AssetDto>(`/assets/${currentAsset.id}/regenerate`, {
        method: 'POST',
      });
      writeAssetToCampaign(queryClient, campaign.id, regenerated);
      setDraft({
        assetId: regenerated.id,
        version: regenerated.version,
        content: cloneContent(regenerated.content),
      });
      setChangeNote('');
      setRegenerateOpen(false);
      await Promise.all([invalidateWorkspace(campaign.id), reloadVersions(regenerated.id)]);
      toast.success(
        `Regenerated as draft · v${regenerated.version}`,
        'The new version is not approved automatically. Review it, fix any validation issues and approve it again.',
      );
    } catch (error) {
      const state = toActionError(
        error,
        'Regeneration failed',
        'A fresh version could not be generated.',
      );
      setActionError(state);
      setRegenerateOpen(false);
      toast.error(state.title, state.message);
      void invalidateWorkspace(campaign.id);
    } finally {
      setRegenerating(false);
    }
  };

  const approveAsset = async () => {
    if (!selectedAsset || approving || dirty || launched) return;
    setApproving(true);
    setActionError(null);
    const currentAsset = selectedAsset;
    try {
      const approved = await apiRequest<AssetDto>(`/assets/${currentAsset.id}/approve`, {
        method: 'POST',
      });
      writeAssetToCampaign(queryClient, campaign.id, approved);
      await Promise.all([invalidateWorkspace(campaign.id), reloadVersions(approved.id)]);
      toast.success(
        `Approved · ${approved.title}`,
        `v${approved.version} passed server validation. Approved assets are locked until you edit or regenerate them.`,
      );
    } catch (error) {
      const state = toActionError(error, 'Approval failed', 'The asset could not be approved.');
      setActionError(state);
      toast.error(state.title, state.message);
      // A blocked approval is persisted with a fresh validation result and audit entry.
      void invalidateWorkspace(campaign.id);
    } finally {
      setApproving(false);
    }
  };

  const restoreVersion = (version: AssetVersionDto) => {
    if (!selectedAsset || version.content === undefined || version.content === null || launched)
      return;
    setDraft({
      assetId: selectedAsset.id,
      version: selectedAsset.version,
      content: cloneContent(version.content),
    });
    setChangeNote('');
    setSaveError(null);
    setActionError(null);
    setView('edit');
    toast.info(
      `Version ${version.version} loaded in the editor`,
      'Save changes to create a new version. Approval is never carried over automatically.',
    );
  };

  const handleLoadVersion = (version: AssetVersionDto) => {
    if (version.content === undefined || version.content === null) return;
    if (dirty) {
      setPendingVersion(version);
      return;
    }
    restoreVersion(version);
  };

  /* ------------------------- empty state --------------------------- */

  if (assets.length === 0 || !selectedAsset) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
            Creative assets
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-600">
            Generate channel-specific ad copy, one landing page and a registration form from the
            approved plan and brief, then edit, validate and approve each asset.
          </p>
        </div>

        {launched ? (
          <Notice tone="neutral" title="Launched in simulation — creative is locked">
            This campaign has already been launched in simulation. Its approved creative assets are
            read-only and kept as the launch record.
          </Notice>
        ) : null}

        <Card>
          <EmptyState
            icon={<Palette className="h-5 w-5" aria-hidden="true" />}
            title={
              campaign.plan
                ? 'No creative assets yet'
                : 'Approve the plan before generating creative'
            }
            description={
              campaign.plan
                ? 'Generate the creative set from your approved plan: ad copy for every selected channel, a landing page and a registration form. Everything starts as a draft and needs review and approval.'
                : 'Creative is generated only after the plan is approved. Review the recommended channels and budgets in Plan & budget first.'
            }
            action={
              campaign.plan && !launched ? (
                <Button
                  onClick={() => void generateAssets()}
                  loading={generating}
                  icon={
                    !generating ? <Sparkles className="h-4 w-4" aria-hidden="true" /> : undefined
                  }
                >
                  {generating ? 'Generating creative…' : 'Generate creative assets'}
                </Button>
              ) : (
                <Link to={`/campaigns/${campaign.id}/plan`}>
                  <Button variant="secondary">Go to Plan &amp; budget</Button>
                </Link>
              )
            }
          />
          {generateError ? (
            <div className="px-5 pb-5 sm:px-6">
              <Notice tone="error" title="Creative assets could not be generated">
                {generateError}
              </Notice>
            </div>
          ) : null}
        </Card>
      </div>
    );
  }

  /* --------------------------- main UI ----------------------------- */

  const visual = assetVisual(selectedAsset);
  const validation = selectedAsset.validation;
  const validationPassed = validation?.passed === true;
  const approvedCount = visibleAssets.filter((asset) => asset.status === 'APPROVED').length;
  const isApproved = selectedAsset.status === 'APPROVED';
  const busy = saving || approving || regenerating;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
            Creative assets
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-600">
            Edit each asset against channel limits and policy checks, keep a full version history,
            then approve. Approval is always re-validated on the server.
          </p>
        </div>
        <span className="shrink-0 text-xs text-ink-500">
          {approvedCount} of {assets.length} asset{assets.length === 1 ? '' : 's'} approved
        </span>
      </div>

      {launched ? (
        <Notice tone="neutral" title="Launched in simulation — creative is locked">
          This campaign has already been launched in simulation. Its approved assets are kept as the
          launch record and can no longer be edited, regenerated or re-approved; the registration
          form still works as a simulated live form in Preview.
        </Notice>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[266px_minmax(0,1fr)]">
        {/* Asset list */}
        <aside className="space-y-4 xl:sticky xl:top-[84px]">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <h3 className="text-[13px] font-semibold text-ink-900">Asset set</h3>
              <span className="font-mono text-[11px] text-ink-500">
                {approvedCount}/{assets.length} approved
              </span>
            </div>
            <ul className="divide-y divide-line">
              {assets.map((asset) => {
                const active = asset.id === selectedAsset.id;
                const tile = assetVisual(asset);
                return (
                  <li key={asset.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectAsset(asset.id)}
                      aria-current={active ? 'true' : undefined}
                      className={cx(
                        'relative flex w-full items-start gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/40',
                        active ? 'bg-brand-50/70' : 'hover:bg-canvas/70',
                      )}
                    >
                      {active ? (
                        <span
                          className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-brand-700"
                          aria-hidden="true"
                        />
                      ) : null}
                      <AssetTile asset={asset} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cx(
                            'block truncate text-[13px] font-semibold',
                            active ? 'text-brand-900' : 'text-ink-900',
                          )}
                        >
                          {asset.title}
                        </span>
                        <span className="mt-0.5 block text-[11.5px] leading-4 text-ink-500">
                          {tile.kicker}
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-1.5">
                          <AssetStatusPill status={asset.status} />
                          <span className="font-mono text-[10.5px] text-ink-400">
                            v{asset.version}
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <div className="rounded-xl border border-line bg-canvas/70 px-4 py-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-800">
              <ShieldAlert className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
              How approvals work
            </p>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-5 text-ink-600">
              <li>
                • Saving edits always creates a new draft version and clears any previous approval.
              </li>
              <li>
                • Regenerating never auto-approves — the fresh version must be reviewed and
                approved.
              </li>
              <li>
                • Every save, regenerate and approval re-runs the same server validation engine.
              </li>
            </ul>
          </div>
        </aside>

        {/* Selected asset */}
        <div className="min-w-0 space-y-4">
          <Card className="overflow-hidden">
            <div className="px-4 py-4 sm:px-5 sm:py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <AssetTile asset={selectedAsset} />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
                      {visual.kicker}
                    </p>
                    <h3 className="mt-0.5 break-words text-[16px] font-semibold leading-6 tracking-[-0.01em] text-ink-950">
                      {selectedAsset.title}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-500">
                      <span className="font-mono">v{selectedAsset.version}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {selectedAsset.status === 'APPROVED'
                          ? 'Approved'
                          : 'Draft — needs approval'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span title={formatDateTime(selectedAsset.updatedAt)}>
                        {relativeTime(selectedAsset.updatedAt)}
                      </span>
                    </p>
                  </div>
                </div>
                <AssetStatusPill status={selectedAsset.status} />
              </div>

              {isApproved && selectedAsset.approvedBy ? (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-500">
                  <CheckCircle2 className="h-3.5 w-3.5 text-signal-green" aria-hidden="true" />
                  Approved by {selectedAsset.approvedBy.name} on{' '}
                  {formatDateTime(selectedAsset.approvedAt)}.
                </p>
              ) : null}

              <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div
                  className="inline-flex w-fit items-center rounded-lg border border-line bg-canvas p-0.5"
                  role="group"
                  aria-label="Asset view"
                >
                  <button
                    type="button"
                    aria-pressed={view === 'edit'}
                    onClick={() => setView('edit')}
                    className={cx(
                      'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                      view === 'edit'
                        ? 'bg-surface text-ink-950 shadow-card'
                        : 'text-ink-600 hover:text-ink-900',
                    )}
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Editor
                  </button>
                  <button
                    type="button"
                    aria-pressed={view === 'preview'}
                    onClick={() => setView('preview')}
                    className={cx(
                      'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                      view === 'preview'
                        ? 'bg-surface text-ink-950 shadow-card'
                        : 'text-ink-600 hover:text-ink-900',
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setActionError(null);
                      setRegenerateOpen(true);
                    }}
                    disabled={launched || busy}
                    icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Regenerate
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void approveAsset()}
                    loading={approving}
                    disabled={launched || dirty || busy || isApproved}
                    title={
                      dirty
                        ? 'Save or discard your unsaved edits before approving.'
                        : isApproved
                          ? 'This asset is approved. Editing or regenerating it clears the approval.'
                          : undefined
                    }
                    icon={
                      !approving && (isApproved || validationPassed) ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : undefined
                    }
                  >
                    {approving ? 'Approving…' : isApproved ? 'Approved' : 'Approve asset'}
                  </Button>
                </div>
              </div>
            </div>

            {dirty ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E2C4] bg-signal-amberSoft/60 px-4 py-2.5 text-xs leading-5 text-ink-700 sm:px-5">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0 text-signal-amber"
                    aria-hidden="true"
                  />
                  Unsaved edits. Save to create a new draft version and re-run validation. Approval
                  is disabled until saved.
                </span>
                {view === 'preview' ? (
                  <button
                    type="button"
                    onClick={() => setView('edit')}
                    className="font-semibold text-brand-800 underline-offset-2 hover:underline"
                  >
                    Back to editor
                  </button>
                ) : null}
              </div>
            ) : null}

            {actionError ? (
              <div className="border-t border-line px-4 py-4 sm:px-5">
                <Notice tone="error" title={actionError.title}>
                  <p>{actionError.message}</p>
                  {actionError.details.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {actionError.details.map((detail, index) => (
                        <li key={`${detail.path}-${index}`} className="text-xs leading-5">
                          <span className="font-mono font-semibold text-signal-red">
                            {detail.path}
                          </span>
                          <span className="text-ink-500"> · {formatFieldPath(detail.path)}</span>
                          <span className="block text-ink-800">{detail.message}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </Notice>
              </div>
            ) : null}

            <ValidationPanel asset={selectedAsset} dirty={dirty} />
          </Card>

          {/* Editor or preview */}
          <Card className="overflow-hidden">
            {view === 'edit' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/40 px-4 py-3 sm:px-5">
                  <p className="text-[13px] font-semibold text-ink-900">
                    Edit {ASSET_TYPE_LABELS[selectedAsset.type].toLowerCase()}
                  </p>
                  <span className="font-mono text-[11px] text-ink-500">
                    Editing from saved v{selectedAsset.version}
                  </span>
                </div>
                <div className="px-4 py-5 sm:px-5">
                  {launched ? (
                    <Notice tone="neutral" className="mb-5" title="Read-only">
                      Launched campaigns keep their approved creative locked.
                    </Notice>
                  ) : null}
                  <AssetEditor
                    asset={selectedAsset}
                    content={editorContent}
                    onChange={handleEditorChange}
                    disabled={launched || saving}
                  />
                </div>

                {!launched ? (
                  <div className="border-t border-line bg-canvas/40 px-4 py-4 sm:px-5">
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                      <div className="min-w-0">
                        <label
                          htmlFor="asset-change-note"
                          className="block text-[13px] font-medium text-ink-800"
                        >
                          Change note{' '}
                          <span className="ml-1 text-xs font-normal text-ink-500">Optional</span>
                        </label>
                        <Input
                          id="asset-change-note"
                          value={changeNote}
                          onChange={(event) => setChangeNote(event.target.value.slice(0, 300))}
                          placeholder="e.g. Shortened headline 2 to fit Google's 30-character limit"
                          disabled={saving}
                          maxLength={300}
                          className="mt-1.5"
                        />
                        <p className="mt-1 text-[11.5px] leading-5 text-ink-500">
                          Stored with the new version so reviewers can see what changed.
                        </p>
                      </div>
                      <Button
                        onClick={() => void saveChanges()}
                        disabled={!dirty || saving || launched}
                        loading={saving}
                        icon={!saving ? <Save className="h-4 w-4" aria-hidden="true" /> : undefined}
                        className="sm:mb-[22px]"
                      >
                        {saving
                          ? 'Saving…'
                          : dirty
                            ? 'Save changes as draft'
                            : 'No unsaved changes'}
                      </Button>
                    </div>

                    {saveError ? (
                      <Notice tone="error" className="mt-4" title={saveError.title}>
                        <p>{saveError.message}</p>
                        {saveError.details.length > 0 ? (
                          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs leading-5">
                            {saveError.details.map((detail, index) => (
                              <li key={`${detail.path}-${index}`}>
                                <span className="font-mono">{detail.path}</span>: {detail.message}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <p className="mt-1.5 text-xs leading-5 text-ink-600">
                          Your edits are still in the editor. Fix the highlighted fields and save
                          again.
                        </p>
                      </Notice>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas/40 px-4 py-3 sm:px-5">
                  <p className="text-[13px] font-semibold text-ink-900">Placement preview</p>
                  <span className="text-[11.5px] text-ink-500">
                    {dirty ? 'Previewing unsaved edits' : `Saved version v${selectedAsset.version}`}
                  </span>
                </div>
                <div className="px-4 py-5 sm:px-5">
                  <AssetPreview
                    asset={selectedAsset}
                    content={editorContent}
                    dirty={dirty}
                    launched={launched}
                  />
                </div>
              </>
            )}
          </Card>

          {/* Version history */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
              <div>
                <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink-950">
                  <History className="h-4 w-4 text-ink-500" aria-hidden="true" />
                  Version history
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-ink-600">
                  Every save and regeneration creates a new version; nothing is overwritten. Loading
                  an older version fills the editor with its content — saving creates a new draft
                  version and approval is never restored automatically.
                </p>
              </div>
              <Badge>
                {versions.length} version{versions.length === 1 ? '' : 's'}
              </Badge>
            </div>

            {versionsQuery.isLoading && versions.length === 0 ? (
              <LoadingBlock label="Loading version history…" className="py-8" />
            ) : versionsQuery.isError && versions.length === 0 ? (
              <div className="px-4 py-4 sm:px-5">
                <Notice tone="error" title="Version history could not be loaded">
                  <p>{getErrorMessage(versionsQuery.error)}</p>
                  <div className="mt-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void versionsQuery.refetch()}
                    >
                      Try again
                    </Button>
                  </div>
                </Notice>
              </div>
            ) : versions.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-ink-500 sm:px-5">
                No versions recorded yet.
              </p>
            ) : (
              <ol className="divide-y divide-line">
                {versions.map((version) => {
                  const isCurrent = version.version === selectedAsset.version;
                  const hasContent = version.content !== undefined && version.content !== null;
                  return (
                    <li
                      key={version.id}
                      className={cx('px-4 py-4 sm:px-5', isCurrent && 'bg-canvas/50')}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                            <span className="font-mono text-[13px] font-semibold text-ink-950">
                              v{version.version}
                            </span>
                            <Badge tone={VERSION_CHANGE_TONES[version.changeType]}>
                              {ASSET_VERSION_CHANGE_LABELS[version.changeType]}
                            </Badge>
                            {isCurrent ? <Badge tone="brand">Current saved version</Badge> : null}
                            {version.validationPassed === true ? (
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-signal-green">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Validation passed
                              </span>
                            ) : version.validationPassed === false ? (
                              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-signal-red">
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Validation failed
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3 w-3" aria-hidden="true" />
                              {formatDateTime(version.createdAt)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{version.createdBy?.name ?? 'System'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{ASSET_SOURCE_LABELS[version.source]}</span>
                          </p>
                          {version.changeNote ? (
                            <p className="mt-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs leading-5 text-ink-700">
                              <span className="font-medium text-ink-500">Note:</span>{' '}
                              {version.changeNote}
                            </p>
                          ) : null}
                        </div>

                        <div className="shrink-0 sm:pl-3">
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-500">
                              <Check className="h-3.5 w-3.5 text-signal-green" aria-hidden="true" />
                              In editor
                            </span>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleLoadVersion(version)}
                              disabled={!hasContent || versionsQuery.isLoading || launched}
                              title={
                                launched
                                  ? 'Launched campaigns keep their approved creative locked.'
                                  : !hasContent
                                    ? 'Version content is still loading.'
                                    : 'Load this version into the editor as an unsaved draft'
                              }
                              icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                            >
                              Load in editor
                            </Button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      </div>

      {/* Regenerate confirmation */}
      <ConfirmDialog
        open={regenerateOpen}
        onClose={() => {
          if (!regenerating) setRegenerateOpen(false);
        }}
        onConfirm={() => void confirmRegenerate()}
        title="Regenerate this asset as a new draft?"
        description="A fresh version is generated from the saved campaign brief using the configured generation provider."
        confirmLabel={regenerating ? 'Regenerating…' : 'Regenerate as draft'}
        cancelLabel="Keep current version"
        loading={regenerating}
      >
        <div className="space-y-3 text-[13px] leading-6 text-ink-700">
          <p>
            This creates{' '}
            <span className="font-semibold text-ink-950">v{selectedAsset.version + 1}</span> and
            keeps v{selectedAsset.version} in the version history. Any unsaved edits in the editor
            are discarded.
          </p>
          {dirty ? (
            <Notice tone="warning" title="Unsaved edits will be discarded">
              Save your edits first if you want to keep them as a version.
            </Notice>
          ) : null}
          <Notice tone="warning" title="Regeneration never auto-approves">
            The new version always starts as a draft, even if this asset is currently approved or
            the generated copy passes validation.{' '}
            {isApproved ? 'The current approval will be cleared. ' : ''}You must review and approve
            it again before launch.
          </Notice>
        </div>
      </ConfirmDialog>

      {/* Unsaved changes before switching assets */}
      <ConfirmDialog
        open={pendingAssetId !== null}
        onClose={() => setPendingAssetId(null)}
        onConfirm={() => {
          const nextId = pendingAssetId;
          setPendingAssetId(null);
          if (nextId) selectAsset(nextId);
        }}
        title="Discard unsaved changes?"
        description="Your edits in the current asset have not been saved as a version."
        confirmLabel="Discard & switch asset"
        cancelLabel="Keep editing"
        tone="danger"
      >
        <p className="text-[13px] leading-6 text-ink-700">
          Switching assets starts the editor from the last saved version. Unsaved edits to this
          asset will be lost.
        </p>
      </ConfirmDialog>

      {/* Unsaved changes before loading a version */}
      <ConfirmDialog
        open={pendingVersion !== null}
        onClose={() => setPendingVersion(null)}
        onConfirm={() => {
          const version = pendingVersion;
          setPendingVersion(null);
          if (version) restoreVersion(version);
        }}
        title="Replace your unsaved edits with this version?"
        description="The selected historical version will be loaded into the editor as an unsaved draft."
        confirmLabel="Discard edits & load version"
        cancelLabel="Keep editing"
        tone="danger"
      >
        <p className="text-[13px] leading-6 text-ink-700">
          Your current unsaved edits will be replaced by v{pendingVersion?.version ?? ''}. Saving
          after loading creates a new version — it does not change or re-approve history.
        </p>
      </ConfirmDialog>
    </div>
  );
}
