import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock3, Lock, PencilLine, Target, Users, Wallet } from 'lucide-react';
import { EVENT_TYPE_LABELS, PROGRAM_LABELS, type CampaignDto } from '../../../../shared/src';
import { Button, Card, Notice } from '@/components/ui';
import {
  formatCurrency,
  formatDateTime,
  formatEventDateLong,
  formatEventTime,
  formatNumber,
} from '@/lib/format';
import { useWorkspaceCampaign } from './CampaignWorkspacePage';

function DetailItem({
  icon: Icon,
  label,
  children,
  className,
}: {
  icon: typeof Users;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-500">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-1.5 text-sm leading-6 text-ink-900">{children}</dd>
    </div>
  );
}

function nextStepFor(campaign: CampaignDto): { to: string; label: string } {
  if (campaign.status === 'LAUNCHED') return { to: '../launch', label: 'View launch summary' };
  if (campaign.status === 'DRAFT') return { to: '../plan', label: 'Open plan & budget' };
  if (campaign.assets.length === 0) return { to: '../plan', label: 'Open plan & budget' };
  const allApproved = campaign.assets.every((asset) => asset.status === 'APPROVED');
  if (!allApproved) return { to: '../creative', label: 'Review creative assets' };
  return { to: '../launch', label: 'Go to launch' };
}

export function BriefTab() {
  const campaign = useWorkspaceCampaign();
  const { brief } = campaign;
  const isDraft = campaign.status === 'DRAFT';
  const next = nextStepFor(campaign);

  return (
    <div className="space-y-5">
      {isDraft ? (
        <Notice
          tone="info"
          title="This brief is editable while the campaign is a draft"
          action={
            <Link to="edit">
              <Button size="sm" icon={<PencilLine className="h-3.5 w-3.5" aria-hidden="true" />}>
                Edit brief
              </Button>
            </Link>
          }
        >
          <p>
            Saving changes to the brief replaces the campaign title and regenerates the
            recommendations and budget allocations from scratch
            {campaign.recommendations.length > 0
              ? ' — your current selections would be cleared.'
              : '.'}
          </p>
        </Notice>
      ) : (
        <Notice tone="neutral" title="Brief locked after plan approval">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              The brief can no longer be edited because the plan has been approved.
            </span>
            <Link to={next.to} className="font-medium text-brand-700 hover:text-brand-900">
              {next.label} →
            </Link>
          </p>
        </Notice>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <h2 className="text-[15px] font-semibold text-ink-950">Event brief</h2>
            <p className="mt-0.5 text-xs text-ink-500">
              The inputs that drive recommendations, budgets and creative.
            </p>
          </div>
          <dl className="grid gap-x-8 gap-y-6 px-5 py-6 sm:grid-cols-2 sm:px-6">
            <DetailItem icon={Target} label="Event title" className="sm:col-span-2">
              <span className="text-[16px] font-semibold tracking-[-0.01em] text-ink-950">
                {brief.eventTitle}
              </span>
            </DetailItem>
            <DetailItem icon={CalendarDays} label="Event type">
              {EVENT_TYPE_LABELS[brief.eventType]}
            </DetailItem>
            <DetailItem icon={Target} label="Academic program">
              {PROGRAM_LABELS[brief.program]}
            </DetailItem>
            <DetailItem icon={CalendarDays} label="Event date">
              {formatEventDateLong(brief.eventDate)}
            </DetailItem>
            <DetailItem icon={Clock3} label="Event time">
              {formatEventTime(brief.eventTime)}
              <span className="ml-1.5 text-xs text-ink-500">({brief.eventTime} local time)</span>
            </DetailItem>
            <DetailItem icon={Users} label="Target audience" className="sm:col-span-2">
              <span className="text-pretty">{brief.targetAudience}</span>
            </DetailItem>
          </dl>
        </Card>

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-[15px] font-semibold text-ink-950">Goals &amp; budget</h2>
              <p className="mt-0.5 text-xs text-ink-500">What this campaign is planned against.</p>
            </div>
            <dl className="divide-y divide-line">
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <dt className="flex items-center gap-2 text-[13px] text-ink-600">
                  <Target className="h-4 w-4 text-ink-400" aria-hidden="true" />
                  Registration goal
                </dt>
                <dd className="font-mono text-[15px] font-medium text-ink-950">
                  {formatNumber(brief.registrationGoal)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <dt className="flex items-center gap-2 text-[13px] text-ink-600">
                  <Wallet className="h-4 w-4 text-ink-400" aria-hidden="true" />
                  Paid marketing budget
                </dt>
                <dd className="font-mono text-[15px] font-medium text-ink-950">
                  {formatCurrency(brief.paidBudgetCents)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <dt className="text-[13px] text-ink-600">Budget allocated so far</dt>
                <dd className="font-mono text-[13px] text-ink-800">
                  {formatCurrency(campaign.planningSummary.selectedBudgetCents)}
                  <span className="ml-1 font-sans text-[11.5px] text-ink-500">
                    ({formatCurrency(campaign.planningSummary.remainingBudgetCents)} remaining)
                  </span>
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="text-[13.5px] font-semibold text-ink-950">Record</h2>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">Created by</dt>
                <dd className="text-right font-medium text-ink-800">
                  {campaign.createdBy?.name ?? '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">Created</dt>
                <dd className="text-right text-ink-700">{formatDateTime(campaign.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">Last updated</dt>
                <dd className="text-right text-ink-700">{formatDateTime(campaign.updatedAt)}</dd>
              </div>
              {campaign.plan ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-500">Plan approved</dt>
                  <dd className="text-right text-ink-700">
                    {formatDateTime(campaign.plan.approvedAt)}
                    {campaign.plan.approvedBy ? ` · ${campaign.plan.approvedBy.name}` : ''}
                  </dd>
                </div>
              ) : null}
              {campaign.launch ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-500">Simulated launch</dt>
                  <dd className="text-right text-ink-700">
                    {formatDateTime(campaign.launch.launchedAt)}
                  </dd>
                </div>
              ) : null}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
