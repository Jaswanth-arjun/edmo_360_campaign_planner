import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Check, FileText, History, Palette, Rocket, Wallet } from 'lucide-react';
import { EVENT_TYPE_LABELS, PROGRAM_LABELS, type CampaignDto } from '../../../../shared/src';
import { Button, Card, LoadingBlock, Notice, StatusPill, cx } from '@/components/ui';
import { useCampaignQuery } from '@/hooks/useWorkspace';
import { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatEventDate, formatEventTime, formatNumber } from '@/lib/format';

export interface WorkspaceContext {
  campaign: CampaignDto;
}

/** Campaign DTO loaded by the workspace layout; always fresh for nested tabs. */
export function useWorkspaceCampaign(): CampaignDto {
  return useOutletContext<WorkspaceContext>().campaign;
}

interface StepDefinition {
  to: string;
  label: string;
  hint: string;
  icon: typeof FileText;
  done: boolean;
}

function buildSteps(campaign: CampaignDto): StepDefinition[] {
  const totalAssets = campaign.assets.length;
  const approvedAssets = campaign.assets.filter((asset) => asset.status === 'APPROVED').length;
  const planApproved = Boolean(campaign.plan);
  const launched = campaign.status === 'LAUNCHED';
  const allApproved = totalAssets > 0 && approvedAssets === totalAssets;

  return [
    {
      to: 'brief',
      label: 'Brief',
      hint: planApproved ? 'Event details locked' : 'Event details & goals',
      icon: FileText,
      done: planApproved,
    },
    {
      to: 'plan',
      label: 'Plan & budget',
      hint: planApproved
        ? `${campaign.selectedCount} channel${campaign.selectedCount === 1 ? '' : 's'} · ${formatCurrency(campaign.plan?.totalAllocatedCents ?? 0)}`
        : campaign.recommendations.length > 0
          ? 'Review channels & approve'
          : 'Generate recommendations',
      icon: Wallet,
      done: planApproved,
    },
    {
      to: 'creative',
      label: 'Creative assets',
      hint:
        totalAssets === 0
          ? planApproved
            ? 'Ready to generate'
            : 'After plan approval'
          : `${approvedAssets} of ${totalAssets} approved`,
      icon: Palette,
      done: allApproved,
    },
    {
      to: 'launch',
      label: 'Launch',
      hint: launched
        ? 'Launched (simulation)'
        : campaign.readiness.ready
          ? 'Ready to launch'
          : 'Gated by approvals',
      icon: Rocket,
      done: launched,
    },
  ];
}

export function CampaignWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const campaignQuery = useCampaignQuery(id);
  const campaign = campaignQuery.data;

  if (campaignQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-500">
            Campaign workspace
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.02em] text-ink-950">
            Loading campaign…
          </h1>
        </div>
        <Card>
          <LoadingBlock label="Loading the campaign workspace…" />
        </Card>
      </div>
    );
  }

  if (campaignQuery.isError || !campaign) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-500">
            Campaign workspace
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.02em] text-ink-950">
            Campaign unavailable
          </h1>
        </div>
        <Notice tone="error" title="We couldn’t open this campaign">
          <p>
            {getErrorMessage(
              campaignQuery.error,
              'The campaign may not exist or may have been removed.',
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void campaignQuery.refetch()}>
              Try again
            </Button>
            <Link to="/campaigns">
              <Button variant="ghost" size="sm">
                Back to campaigns
              </Button>
            </Link>
          </div>
        </Notice>
      </div>
    );
  }

  const steps = buildSteps(campaign);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-500 transition-colors hover:text-ink-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All campaigns
          </Link>
          <h1 className="mt-2 break-words text-[25px] font-semibold leading-tight tracking-[-0.022em] text-ink-950 sm:text-[28px]">
            {campaign.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-ink-600">
            <StatusPill status={campaign.status} />
            <span>{EVENT_TYPE_LABELS[campaign.brief.eventType]}</span>
            <span className="text-ink-300" aria-hidden="true">
              ·
            </span>
            <span>{PROGRAM_LABELS[campaign.brief.program]}</span>
            <span className="text-ink-300" aria-hidden="true">
              ·
            </span>
            <span>
              {formatEventDate(campaign.brief.eventDate, { weekday: false })} at{' '}
              {formatEventTime(campaign.brief.eventTime)}
            </span>
            <span className="text-ink-300" aria-hidden="true">
              ·
            </span>
            <span>
              Goal {formatNumber(campaign.brief.registrationGoal)} registrations ·{' '}
              {formatCurrency(campaign.brief.paidBudgetCents)} paid budget
            </span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link to={`/activity?campaignId=${campaign.id}`}>
            <Button
              variant="secondary"
              size="sm"
              icon={<History className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Campaign activity
            </Button>
          </Link>
        </div>
      </div>

      <Card className="p-2">
        <nav aria-label="Campaign stages" className="grid grid-cols-2 gap-1 lg:grid-cols-4">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <NavLink
                key={step.to}
                to={step.to}
                className={({ isActive }) =>
                  cx(
                    'group relative flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40',
                    isActive
                      ? 'border-brand-600/50 bg-brand-50/80'
                      : 'border-transparent hover:border-line hover:bg-canvas/70',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cx(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-[12px] font-semibold',
                        step.done
                          ? 'border-[#B7DCC7] bg-signal-greenSoft text-signal-green'
                          : isActive
                            ? 'border-brand-600 bg-brand-700 text-white'
                            : 'border-line bg-canvas text-ink-600',
                      )}
                      aria-hidden="true"
                    >
                      {step.done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cx(
                          'flex items-center gap-1.5 text-[13px] font-semibold',
                          isActive ? 'text-brand-900' : 'text-ink-900',
                        )}
                      >
                        <span className="font-mono text-[10.5px] font-medium text-ink-400">
                          0{index + 1}
                        </span>
                        <span className="truncate">{step.label}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-ink-500">
                        {step.hint}
                      </span>
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </Card>

      <Outlet context={{ campaign } satisfies WorkspaceContext} />
    </div>
  );
}
