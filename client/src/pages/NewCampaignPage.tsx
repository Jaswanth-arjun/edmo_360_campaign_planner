import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ListChecks, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import type { CampaignDto, EventBriefInput } from '../../../shared/src';
import { BriefForm, NEW_BRIEF_DEFAULTS } from '@/components/BriefForm';
import { Card, PageHeader, useToast } from '@/components/ui';
import { applyCampaignUpdate } from '@/hooks/useWorkspace';
import { apiRequest, getErrorMessage } from '@/lib/api';

const NEXT_STEPS = [
  {
    icon: Sparkles,
    title: 'We suggest channels',
    copy: 'You get 4–6 channel ideas with a budget split inside your paid budget.',
  },
  {
    icon: Wallet,
    title: 'You adjust the plan',
    copy: 'Switch channels on or off and change any budget. Totals update as you type.',
  },
  {
    icon: ListChecks,
    title: 'Approve once',
    copy: 'Approval locks the plan and writes the ad copy, landing page and form.',
  },
  {
    icon: ShieldCheck,
    title: 'Review, then launch',
    copy: 'Each asset needs approval before the simulated launch can run.',
  },
];

export function NewCampaignPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const handleSubmit = async (values: EventBriefInput) => {
    // Step 1: persist the brief. Failures bubble to BriefForm, which maps field errors.
    const created = await apiRequest<CampaignDto>('/campaigns', { method: 'POST', body: values });
    applyCampaignUpdate(queryClient, created);

    // Step 2: generate recommendations. If this fails, the campaign still exists and
    // the plan tab offers a retry, so we route there with a clear message.
    try {
      const withRecommendations = await apiRequest<CampaignDto>(
        `/campaigns/${created.id}/recommendations`,
        {
          method: 'POST',
        },
      );
      applyCampaignUpdate(queryClient, withRecommendations);
      toast.success(
        'Recommendations ready',
        'Review the suggested campaigns and budgets, then approve the plan.',
      );
      navigate(`/campaigns/${created.id}/plan`);
    } catch (error) {
      void queryClient.invalidateQueries({ queryKey: ['campaign', created.id] });
      toast.error(
        'Campaign saved, but recommendations could not be generated',
        getErrorMessage(error),
      );
      navigate(`/campaigns/${created.id}/plan`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campaign Planner"
        title="New campaign"
        description="Tell us about the event. We’ll turn it into a channel plan and budget."
        actions={
          <Link
            to="/campaigns"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-600 transition-colors hover:text-ink-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to campaigns
          </Link>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_304px]">
        <BriefForm
          mode="create"
          defaultValues={NEW_BRIEF_DEFAULTS}
          onSubmit={handleSubmit}
          submitLabel="Create campaign & get recommendations"
          submittingLabel="Creating campaign…"
          onCancel={() => navigate('/campaigns')}
        />

        <aside className="min-w-0 space-y-4 xl:sticky xl:top-[72px]">
          <Card className="p-5">
            <h2 className="text-[14px] font-semibold text-ink-950">How it works</h2>
            <ol className="mt-4 space-y-4">
              {NEXT_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="flex gap-3">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"
                      aria-hidden="true"
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold leading-5 text-ink-900">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-ink-600">{step.copy}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          <p className="px-1 text-xs leading-5 text-ink-500">
            Registration estimates are planning assumptions, not guarantees. You can review them in{' '}
            <Link to="/settings" className="font-medium text-brand-700 hover:text-brand-900">
              Settings
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
