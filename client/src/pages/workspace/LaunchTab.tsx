import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock3,
  FileText,
  History,
  Lock,
  Megaphone,
  Palette,
  Rocket,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ASSET_TYPE_LABELS,
  CHANNEL_LABELS,
  isPaidChannel,
  type AssetDto,
  type CampaignDto,
  type Channel,
  type PendingAssetRef,
} from '../../../../shared/src';
import {
  AssetStatusPill,
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  Notice,
  cx,
  useToast,
} from '@/components/ui';
import { applyCampaignUpdate, useInvalidateWorkspace } from '@/hooks/useWorkspace';
import { apiRequest, getErrorMessage } from '@/lib/api';
import { CHANNEL_META } from '@/lib/channelMeta';
import {
  formatCurrency,
  formatDateTime,
  formatEventDate,
  formatEventTime,
  formatNumber,
} from '@/lib/format';
import { useWorkspaceCampaign } from './CampaignWorkspacePage';

/* ------------------------------------------------------------------ */
/* Presentational helpers                                               */
/* ------------------------------------------------------------------ */

function ChannelTile({ channel, size = 'md' }: { channel: Channel; size?: 'sm' | 'md' }) {
  const meta = CHANNEL_META[channel];
  const Icon = meta.icon;
  return (
    <span
      className={cx(
        'flex shrink-0 items-center justify-center rounded-lg',
        meta.tile,
        size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
      )}
      aria-hidden="true"
    >
      <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
    </span>
  );
}

function AssetMiniTile({ asset }: { asset: Pick<AssetDto, 'type' | 'channel'> }) {
  if (asset.type === 'AD_COPY' && asset.channel) {
    const meta = CHANNEL_META[asset.channel];
    const Icon = meta.icon;
    return (
      <span
        className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', meta.tile)}
        aria-hidden="true"
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
    );
  }
  const Icon = asset.type === 'LANDING_PAGE' ? FileText : ClipboardList;
  return (
    <span
      className={cx(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
        asset.type === 'LANDING_PAGE'
          ? 'bg-copper-50 text-copper-700'
          : 'bg-signal-blueSoft text-signal-blue',
      )}
      aria-hidden="true"
    >
      <Icon className="h-3.5 w-3.5" />
    </span>
  );
}

function assetRefLabel(asset: PendingAssetRef): string {
  if (asset.type === 'AD_COPY') {
    return `${CHANNEL_LABELS[asset.channel as Channel] ?? 'Ad'} ad copy`;
  }
  return ASSET_TYPE_LABELS[asset.type];
}

function ReadinessItem({
  done,
  title,
  detail,
  action,
  children,
}: {
  done: boolean;
  title: string;
  detail: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 px-4 py-4 sm:px-5">
      <span
        className={cx(
          'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
          done ? 'bg-signal-greenSoft text-signal-green' : 'bg-canvas text-ink-400',
        )}
        aria-hidden="true"
      >
        {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <p
              className={cx(
                'text-[13.5px] font-semibold leading-5',
                done ? 'text-ink-950' : 'text-ink-800',
              )}
            >
              {title}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-ink-600">{detail}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Badge tone={done ? 'green' : 'amber'}>{done ? 'Complete' : 'Action needed'}</Badge>
            {action}
          </div>
        </div>
        {children}
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Success screen                                                       */
/* ------------------------------------------------------------------ */

function LaunchSuccess({ campaign }: { campaign: CampaignDto }) {
  const launch = campaign.launch!;
  const registrationForm = campaign.assets.find((asset) => asset.type === 'REGISTRATION_FORM');
  const approvedAssets = campaign.assets.filter((asset) => asset.status === 'APPROVED');

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <div className="relative overflow-hidden bg-brand-900 px-6 py-8 text-white sm:px-9 sm:py-10">
          <div
            className="dot-grid pointer-events-none absolute inset-0 opacity-70"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-24 -top-28 h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle_at_center,rgba(184,106,52,0.4),transparent_62%)]"
            aria-hidden="true"
          />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E7B48A]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Simulated launch complete
            </span>
            <h2 className="editorial mt-4 max-w-2xl text-[32px] font-medium leading-[1.1] tracking-[-0.012em] sm:text-[40px]">
              Your campaign is live in simulation.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-brand-50/75">
              EDMO 360 recorded the launch, locked the approved creative and wrote the audit trail.
              This is a simulation only —{' '}
              <span className="font-medium text-brand-50">
                no real advertising platforms were contacted
              </span>
              , no ads are running and no messages were sent.
            </p>
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-brand-50/50">
                  Launched
                </dt>
                <dd className="mt-0.5 font-medium text-white">
                  {formatDateTime(launch.launchedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-brand-50/50">
                  Launched by
                </dt>
                <dd className="mt-0.5 font-medium text-white">
                  {launch.launchedBy?.name ?? 'Marketing user'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-[0.1em] text-brand-50/50">
                  Campaign
                </dt>
                <dd className="mt-0.5 max-w-md break-words font-medium text-white">
                  {campaign.title}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <dl className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-6 py-5 sm:px-7">
            <dt className="text-xs font-medium text-ink-500">Campaigns launched</dt>
            <dd className="mt-1 font-mono text-[28px] font-medium leading-none tracking-[-0.02em] text-ink-950">
              {formatNumber(launch.channels.length)}
            </dd>
            <p className="mt-2 text-xs leading-5 text-ink-500">
              Exactly the selected channels below
            </p>
          </div>
          <div className="px-6 py-5 sm:px-7">
            <dt className="text-xs font-medium text-ink-500">Total allocated budget</dt>
            <dd className="mt-1 font-mono text-[28px] font-medium leading-none tracking-[-0.02em] text-ink-950">
              {formatCurrency(launch.totalAllocatedCents)}
            </dd>
            <p className="mt-2 text-xs leading-5 text-ink-500">
              Planning allocation of the {formatCurrency(campaign.brief.paidBudgetCents)} paid
              budget
            </p>
          </div>
          <div className="px-6 py-5 sm:px-7">
            <dt className="text-xs font-medium text-ink-500">Estimated registrations</dt>
            <dd className="mt-1 font-mono text-[28px] font-medium leading-none tracking-[-0.02em] text-ink-950">
              {formatNumber(launch.estimatedRegistrations)}
            </dd>
            <p className="mt-2 text-xs leading-5 text-ink-500">
              Illustrative estimate against a goal of{' '}
              {formatNumber(campaign.brief.registrationGoal)}
            </p>
          </div>
        </dl>
      </Card>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
            <div>
              <h3 className="text-[15px] font-semibold text-ink-950">What went live</h3>
              <p className="mt-0.5 text-xs leading-5 text-ink-600">
                This is the exact channel snapshot recorded at launch. No other campaigns were
                launched.
              </p>
            </div>
            <Badge tone="brand">
              {launch.channels.length} campaign{launch.channels.length === 1 ? '' : 's'}
            </Badge>
          </div>

          {launch.channels.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-ink-500">
              No campaigns were selected in the approved plan, so nothing was launched.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {launch.channels.map((entry) => (
                <li key={entry.recommendationId} className="px-4 py-4 sm:px-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <ChannelTile channel={entry.channel} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="break-words text-[14px] font-semibold leading-5 text-ink-950">
                            {entry.name}
                          </p>
                          <Badge tone="green">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Live in simulation
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {CHANNEL_LABELS[entry.channel]} · {CHANNEL_META[entry.channel].placement}
                        </p>
                      </div>
                    </div>
                    <Link
                      to={`/campaigns/${campaign.id}/creative?asset=${entry.adCopyAssetId}`}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900"
                    >
                      Ad copy v{entry.adCopyVersion}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-line bg-canvas/60 p-3 text-xs sm:ml-[52px] sm:grid-cols-2">
                    <div>
                      <dt className="font-medium uppercase tracking-[0.08em] text-ink-500">
                        Allocated budget
                      </dt>
                      <dd className="mt-1 font-mono text-[13px] font-medium text-ink-950">
                        {isPaidChannel(entry.channel)
                          ? formatCurrency(entry.allocatedBudgetCents)
                          : 'No paid budget'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium uppercase tracking-[0.08em] text-ink-500">
                        Est. registrations
                      </dt>
                      <dd className="mt-1 font-mono text-[13px] font-medium text-ink-950">
                        {formatNumber(entry.estimatedRegistrations)}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <aside className="space-y-4 xl:sticky xl:top-[84px]">
          <Card className="p-5">
            <h3 className="text-[14px] font-semibold text-ink-950">Launch record</h3>
            <dl className="mt-3 space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Status</dt>
                <dd className="font-medium text-ink-900">Launched (simulated)</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Approved assets</dt>
                <dd className="font-mono text-ink-900">{approvedAssets.length}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Registration goal</dt>
                <dd className="font-mono text-ink-900">
                  {formatNumber(campaign.brief.registrationGoal)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5">
                <dt className="text-ink-600">Event</dt>
                <dd className="text-right text-xs text-ink-800">
                  {formatEventDate(campaign.brief.eventDate, { weekday: false })} ·{' '}
                  {formatEventTime(campaign.brief.eventTime)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 rounded-lg border border-[#F3E2C4] bg-signal-amberSoft/60 px-3 py-2.5 text-xs leading-5 text-ink-700">
              <p className="flex items-start gap-2">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                <span>
                  <span className="font-semibold text-ink-900">Launch is final.</span> Duplicate
                  launches are blocked by the API, and the approved creative, budget and channel
                  selections are now locked.
                </span>
              </p>
            </div>

            <div className="mt-4 grid gap-2">
              <Link to={`/campaigns/${campaign.id}/creative?asset=${registrationForm?.id ?? ''}`}>
                <Button
                  className="w-full"
                  icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
                >
                  Open registration form
                </Button>
              </Link>
              <Link to={`/campaigns/${campaign.id}/creative`}>
                <Button
                  variant="secondary"
                  className="w-full"
                  icon={<Palette className="h-4 w-4" aria-hidden="true" />}
                >
                  Review launched creative
                </Button>
              </Link>
              <Link to={`/activity?campaignId=${campaign.id}`}>
                <Button
                  variant="ghost"
                  className="w-full"
                  icon={<History className="h-4 w-4" aria-hidden="true" />}
                >
                  View launch audit trail
                </Button>
              </Link>
            </div>
          </Card>

          <p className="px-1 text-[11.5px] leading-5 text-ink-500">
            Registered for a simulated launch? Open the registration form in Preview to submit a
            test registration. No real advertising platforms, CRM or email systems were contacted by
            this launch.
          </p>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Launch tab                                                           */
/* ------------------------------------------------------------------ */

export function LaunchTab() {
  const campaign = useWorkspaceCampaign();
  const queryClient = useQueryClient();
  const invalidateWorkspace = useInvalidateWorkspace();
  const toast = useToast();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const selectedRecs = useMemo(
    () => campaign.recommendations.filter((rec) => rec.isSelected),
    [campaign.recommendations],
  );
  const approvedAssets = useMemo(
    () => campaign.assets.filter((asset) => asset.status === 'APPROVED'),
    [campaign.assets],
  );

  if (campaign.status === 'LAUNCHED' && campaign.launch) {
    return <LaunchSuccess campaign={campaign} />;
  }

  const readiness = campaign.readiness;
  const requiredCount = readiness.requiredAssetCount || selectedRecs.length + 2;
  const approvalComplete = readiness.assetsGenerated && readiness.pendingAssets.length === 0;
  const validationComplete = readiness.assetsGenerated && readiness.failedValidation.length === 0;
  const plan = campaign.plan;
  const selectedBudgetCents = selectedRecs.reduce((sum, rec) => sum + rec.allocatedBudgetCents, 0);
  const selectedEstimate = selectedRecs.reduce((sum, rec) => sum + rec.estimatedRegistrations, 0);

  const openDialog = () => {
    setAcknowledged(false);
    setLaunchError(null);
    setConfirmOpen(true);
  };

  const closeDialog = () => {
    if (launching) return;
    setConfirmOpen(false);
  };

  const launchCampaign = async () => {
    if (launching || !acknowledged) return;
    setLaunching(true);
    setLaunchError(null);
    try {
      const launched = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}/launch`, {
        method: 'POST',
      });
      applyCampaignUpdate(queryClient, launched);
      setConfirmOpen(false);
      setAcknowledged(false);
      toast.success(
        'Launch simulated',
        `${launched.launch?.channels.length ?? selectedRecs.length} campaign${
          (launched.launch?.channels.length ?? selectedRecs.length) === 1 ? '' : 's'
        } marked live in simulation. No real ad platforms were contacted.`,
      );
      void invalidateWorkspace(campaign.id);
    } catch (error) {
      const message = getErrorMessage(error, 'The simulated launch could not be completed.');
      setLaunchError(message);
      toast.error('Launch was not completed', message);
      // The campaign may have launched in another tab, finished launching, or lost readiness.
      await invalidateWorkspace(campaign.id);
    } finally {
      setLaunching(false);
    }
  };

  const checklistDetail = (() => {
    if (!plan) {
      return 'Approve the campaign plan to lock selected channels and budgets.';
    }
    return `Approved${plan.approvedBy ? ` by ${plan.approvedBy.name}` : ''} on ${formatDateTime(plan.approvedAt)} · ${formatCurrency(plan.totalAllocatedCents)} allocated · ~${formatNumber(plan.estimatedRegistrations)} est. registrations.`;
  })();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
            Launch simulation
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-600">
            Launch runs only after the plan is approved, every required asset is approved and all
            validation checks pass. You will confirm an explicit summary before anything is marked
            live.
          </p>
        </div>
        <Badge tone="amber" className="w-fit shrink-0">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          Simulation only
        </Badge>
      </div>

      <Notice tone="info" title="What a simulated launch means">
        EDMO 360 never connects to Meta, LinkedIn, Google, email or any advertising platform.
        Confirming a launch records the launch, channel snapshot and audit entries in this workspace
        only. No ads run, no budgets are spent and no messages are sent.
      </Notice>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          {/* Readiness checklist */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
              <div>
                <h3 className="text-[15px] font-semibold text-ink-950">Launch readiness</h3>
                <p className="mt-0.5 text-xs leading-5 text-ink-600">
                  Every gate below is re-checked by the API immediately before launch.
                </p>
              </div>
              <Badge tone={readiness.ready ? 'green' : 'amber'}>
                {readiness.ready
                  ? 'All gates passed'
                  : `${readiness.blockers.length} blocker${readiness.blockers.length === 1 ? '' : 's'}`}
              </Badge>
            </div>

            <ul className="divide-y divide-line">
              <ReadinessItem
                done={readiness.planApproved}
                title="1. Plan approved"
                detail={checklistDetail}
                action={
                  <Link
                    to={`/campaigns/${campaign.id}/plan`}
                    className="text-xs font-semibold text-brand-700 hover:text-brand-900"
                  >
                    View plan
                  </Link>
                }
              />

              <ReadinessItem
                done={readiness.assetsGenerated}
                title="2. Creative generated for every selected campaign"
                detail={
                  readiness.assetsGenerated
                    ? `All ${requiredCount} required assets exist: ad copy for each selected channel, one landing page and one registration form.`
                    : `Generate creative assets after plan approval. ${requiredCount} required asset${requiredCount === 1 ? '' : 's'} will be created.`
                }
                action={
                  <Link
                    to={`/campaigns/${campaign.id}/creative`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900"
                  >
                    Open creative
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              />

              <ReadinessItem
                done={approvalComplete}
                title="3. Every required asset approved"
                detail={
                  approvalComplete
                    ? `${readiness.approvedAssetCount} of ${readiness.requiredAssetCount || requiredCount} required assets are approved.`
                    : `${readiness.approvedAssetCount} of ${readiness.requiredAssetCount || requiredCount} required assets approved. ${readiness.pendingAssets.length} still awaiting approval.`
                }
              >
                {readiness.pendingAssets.length > 0 ? (
                  <ul className="mt-3 space-y-1.5">
                    {readiness.pendingAssets.map((pending) => (
                      <li key={pending.id}>
                        <Link
                          to={`/campaigns/${campaign.id}/creative?asset=${pending.id}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas/60 px-3 py-2 text-xs transition-colors hover:border-line-strong hover:bg-canvas"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink-900">
                              {pending.title}
                            </span>
                            <span className="text-ink-500">{assetRefLabel(pending)}</span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-700">
                            Review &amp; approve
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </ReadinessItem>

              <ReadinessItem
                done={validationComplete}
                title="4. All validation checks passing"
                detail={
                  validationComplete
                    ? 'No blocking validation errors on any required asset. The API re-validates every asset again at launch.'
                    : readiness.failedValidation.length > 0
                      ? `${readiness.failedValidation.length} asset${readiness.failedValidation.length === 1 ? '' : 's'} have blocking validation errors (Google character limits, prohibited promises or missing email consent).`
                      : 'Validation is checked once every required asset has been generated.'
                }
              >
                {readiness.failedValidation.length > 0 ? (
                  <ul className="mt-3 space-y-1.5">
                    {readiness.failedValidation.map((failed) => (
                      <li key={failed.id}>
                        <Link
                          to={`/campaigns/${campaign.id}/creative?asset=${failed.id}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-[#F6D2CD] bg-signal-redSoft/50 px-3 py-2 text-xs transition-colors hover:border-[#EDB9B2]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-ink-900">
                              {failed.title}
                            </span>
                            <span className="text-ink-500">
                              {assetRefLabel(failed)} · validation failing
                            </span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-signal-red">
                            Fix issues
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </ReadinessItem>
            </ul>

            {readiness.blockers.length > 0 ? (
              <div className="border-t border-line px-4 py-4 sm:px-5">
                <Notice
                  tone={readiness.ready ? 'info' : 'warning'}
                  title={readiness.ready ? 'Ready' : 'Launch is blocked until these are resolved'}
                >
                  <ul className="list-disc space-y-0.5 pl-4 text-xs leading-5">
                    {readiness.blockers.map((blocker) => (
                      <li key={blocker}>{blocker}</li>
                    ))}
                  </ul>
                </Notice>
              </div>
            ) : null}
          </Card>

          {/* Campaigns going live */}
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
              <div>
                <h3 className="text-[15px] font-semibold text-ink-950">Campaigns in this launch</h3>
                <p className="mt-0.5 text-xs leading-5 text-ink-600">
                  Exactly these selected campaigns would go live. Selections are locked from the
                  approved plan.
                </p>
              </div>
              <Badge tone="brand">{selectedRecs.length} selected</Badge>
            </div>

            {selectedRecs.length === 0 ? (
              <div className="px-4 py-6 sm:px-5">
                <Notice tone="warning" title="No campaigns selected">
                  The plan has no selected campaigns. Edit the brief to return to planning and
                  select at least one campaign, then approve the plan again.
                </Notice>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {selectedRecs.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <ChannelTile channel={rec.channel} />
                      <div className="min-w-0">
                        <p className="break-words text-[13.5px] font-semibold leading-5 text-ink-950">
                          {rec.name}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-500">
                          {CHANNEL_LABELS[rec.channel]} · {CHANNEL_META[rec.channel].placement}
                        </p>
                      </div>
                    </div>
                    <dl className="flex shrink-0 gap-5 text-xs sm:pl-4">
                      <div>
                        <dt className="font-medium uppercase tracking-[0.08em] text-ink-500">
                          Budget
                        </dt>
                        <dd className="mt-0.5 font-mono text-[13px] font-medium text-ink-950">
                          {isPaidChannel(rec.channel)
                            ? formatCurrency(rec.allocatedBudgetCents)
                            : 'No paid budget'}
                        </dd>
                      </div>
                      <div className="text-right">
                        <dt className="font-medium uppercase tracking-[0.08em] text-ink-500">
                          Est. regs
                        </dt>
                        <dd className="mt-0.5 font-mono text-[13px] font-medium text-ink-950">
                          {formatNumber(rec.estimatedRegistrations)}
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            )}

            {selectedRecs.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/50 px-4 py-3 text-xs text-ink-600 sm:px-5">
                <span>
                  {selectedRecs.length} selected campaign{selectedRecs.length === 1 ? '' : 's'} ·{' '}
                  {formatCurrency(selectedBudgetCents)} allocated
                </span>
                <span className="font-mono text-[12.5px] text-ink-800">
                  ≈ {formatNumber(selectedEstimate)} estimated registrations
                </span>
              </div>
            ) : null}
          </Card>

          {/* Asset approval summary */}
          {campaign.assets.length > 0 ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
                <div>
                  <h3 className="text-[15px] font-semibold text-ink-950">
                    Creative assets in this launch
                  </h3>
                  <p className="mt-0.5 text-xs leading-5 text-ink-600">
                    Every required asset must be approved and pass validation before the launch
                    button unlocks.
                  </p>
                </div>
                <Badge tone={approvalComplete && validationComplete ? 'green' : 'amber'}>
                  {readiness.approvedAssetCount}/{readiness.requiredAssetCount || requiredCount}{' '}
                  approved
                </Badge>
              </div>
              <ul className="divide-y divide-line">
                {campaign.assets.map((asset) => {
                  const failing = asset.validation ? !asset.validation.passed : true;
                  return (
                    <li
                      key={asset.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <AssetMiniTile asset={asset} />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-ink-900">
                            {asset.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-500">
                            <span>{assetRefLabel(asset)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">v{asset.version}</span>
                            {asset.status === 'APPROVED' && failing ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-signal-red">
                                  Validation failing
                                </span>
                              </>
                            ) : null}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <AssetStatusPill status={asset.status} />
                        <Link
                          to={`/campaigns/${campaign.id}/creative?asset=${asset.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-900"
                          aria-label={`Open ${asset.title} in Creative assets`}
                        >
                          Open
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}
        </div>

        {/* Launch sidebar */}
        <aside className="space-y-4 xl:sticky xl:top-[84px]">
          <Card className="overflow-hidden">
            <div
              className={cx(
                'px-5 pb-4 pt-5',
                readiness.ready ? 'bg-signal-greenSoft/50' : 'bg-canvas/60',
              )}
            >
              <span
                className={cx(
                  'flex h-10 w-10 items-center justify-center rounded-xl',
                  readiness.ready
                    ? 'bg-white text-brand-700 shadow-card'
                    : 'bg-surface text-ink-500',
                )}
                aria-hidden="true"
              >
                {readiness.ready ? (
                  <Rocket className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </span>
              <h3 className="mt-3 text-[16px] font-semibold tracking-[-0.01em] text-ink-950">
                {readiness.ready ? 'Ready for simulated launch' : 'Not ready to launch yet'}
              </h3>
              <p className="mt-1 text-xs leading-5 text-ink-600">
                {readiness.ready
                  ? 'The plan is approved, every required asset is approved and all validation checks pass.'
                  : 'Complete the checklist items on this page to unlock the launch confirmation.'}
              </p>
            </div>

            <dl className="space-y-2.5 border-t border-line px-5 py-4 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Selected campaigns</dt>
                <dd className="font-mono text-ink-900">{formatNumber(selectedRecs.length)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Allocated budget</dt>
                <dd className="font-mono text-ink-900">{formatCurrency(selectedBudgetCents)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Estimated registrations</dt>
                <dd className="font-mono text-ink-900">{formatNumber(selectedEstimate)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-600">Assets approved</dt>
                <dd className="font-mono text-ink-900">
                  {readiness.approvedAssetCount} / {readiness.requiredAssetCount || requiredCount}
                </dd>
              </div>
            </dl>

            <div className="border-t border-line px-5 py-4">
              <Button
                className="w-full"
                size="lg"
                onClick={openDialog}
                disabled={!readiness.ready || selectedRecs.length === 0}
                icon={<Rocket className="h-4 w-4" aria-hidden="true" />}
              >
                Launch simulation…
              </Button>
              {!readiness.ready ? (
                <p className="mt-2 text-[11.5px] leading-5 text-ink-500">
                  The button unlocks when every launch gate has passed. Nothing can be launched
                  while it is blocked.
                </p>
              ) : (
                <p className="mt-2 text-[11.5px] leading-5 text-ink-500">
                  You will review a summary and confirm explicitly before the launch is recorded.
                </p>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-ink-950">
              <Clock3 className="h-4 w-4 text-ink-500" aria-hidden="true" />
              What happens when you launch
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs leading-5 text-ink-600">
              <li className="flex gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                The campaign is marked{' '}
                <span className="font-medium text-ink-800">Launched (simulated)</span> with a
                timestamp and the confirming user.
              </li>
              <li className="flex gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                Only the selected campaigns are recorded as live, with their allocated budgets,
                estimates and approved ad copy version.
              </li>
              <li className="flex gap-2">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                  aria-hidden="true"
                />
                <span>
                  Audit entries are appended for the launch and each action that led to it. Approved
                  creative and budgets are locked afterwards.
                </span>
              </li>
            </ul>
            <p className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-canvas/70 px-3 py-2.5 text-[11.5px] leading-5 text-ink-600">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
              Launch is one-way and duplicate launches are rejected by the API.
            </p>
          </Card>

          {campaign.assets.length === 0 ? (
            <p className="px-1 text-[11.5px] leading-5 text-ink-500">
              <Megaphone className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Creative assets have not been generated yet. Once the plan is approved, generate them
              from Creative assets and approve every one.
            </p>
          ) : null}
        </aside>
      </div>

      {/* Explicit confirmation dialog */}
      <Dialog
        open={confirmOpen}
        onClose={closeDialog}
        title="Confirm simulated launch"
        description="Review exactly what will be marked live. This action is recorded as a simulation only."
        size="lg"
        dismissible={!launching}
        icon={
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-800"
            aria-hidden="true"
          >
            <Rocket className="h-5 w-5" />
          </span>
        }
        footer={
          <>
            <Button variant="secondary" onClick={closeDialog} disabled={launching}>
              Cancel
            </Button>
            <Button
              onClick={() => void launchCampaign()}
              loading={launching}
              disabled={!acknowledged || launching || !readiness.ready}
              icon={!launching ? <Rocket className="h-4 w-4" aria-hidden="true" /> : undefined}
            >
              {launching ? 'Recording simulated launch…' : 'Launch simulation'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Notice tone="warning" title="Simulation only — no real campaigns will run">
            <p>
              EDMO 360 will record this launch in its own database and audit log only. It will{' '}
              <span className="font-semibold text-ink-900">not</span> contact Meta, LinkedIn,
              Google, any email provider or any advertising platform. No ads will be published, no
              budget will be spent and no messages will be sent.
            </p>
            <p className="mt-1.5">
              The launch is final, cannot be undone, and cannot be launched a second time.
            </p>
          </Notice>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
              Campaigns going live ({selectedRecs.length})
            </p>
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
              {selectedRecs.map((rec) => (
                <li key={rec.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <ChannelTile channel={rec.channel} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-ink-950">
                        {rec.name}
                      </span>
                      <span className="block text-xs text-ink-500">
                        {CHANNEL_LABELS[rec.channel]}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-mono text-[13px] font-medium text-ink-950">
                      {isPaidChannel(rec.channel)
                        ? formatCurrency(rec.allocatedBudgetCents)
                        : 'No paid budget'}
                    </span>
                    <span className="block text-[11.5px] text-ink-500">
                      ≈ {formatNumber(rec.estimatedRegistrations)} registrations
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-canvas/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
                Budget &amp; projection
              </p>
              <dl className="mt-2 space-y-1.5 text-[13px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Total allocated</dt>
                  <dd className="font-mono font-medium text-ink-950">
                    {formatCurrency(selectedBudgetCents)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Paid budget</dt>
                  <dd className="font-mono text-ink-800">
                    {formatCurrency(campaign.brief.paidBudgetCents)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Est. registrations</dt>
                  <dd className="font-mono font-medium text-ink-950">
                    {formatNumber(selectedEstimate)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-ink-600">Registration goal</dt>
                  <dd className="font-mono text-ink-800">
                    {formatNumber(campaign.brief.registrationGoal)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-lg border border-line bg-canvas/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-500">
                Assets approved ({approvedAssets.length} of {requiredCount})
              </p>
              <ul className="mt-2 space-y-1.5">
                {approvedAssets.map((asset) => (
                  <li
                    key={asset.id}
                    className="flex items-center gap-2 text-xs leading-5 text-ink-700"
                  >
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-signal-green"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate">{asset.title}</span>
                    <span className="shrink-0 font-mono text-[10.5px] text-ink-400">
                      v{asset.version}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11.5px] leading-5 text-ink-500">
                All assets passed validation and are locked after launch.
              </p>
            </div>
          </div>

          {launchError ? (
            <Notice tone="error" title="Launch was not completed">
              {launchError}
            </Notice>
          ) : null}

          <div className="rounded-lg border border-[#F3E2C4] bg-signal-amberSoft/50 p-3.5">
            <Checkbox
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
              disabled={launching}
              label="I understand this is a simulated launch"
              description="No real advertising platforms will be contacted, no ads will run, the launch is recorded only in EDMO 360, and it cannot be undone or launched again."
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}
