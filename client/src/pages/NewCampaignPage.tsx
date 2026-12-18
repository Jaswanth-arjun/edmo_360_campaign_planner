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
    title: 'Recommendations generate instantly',
    copy: 'From your brief, EDMO 360 proposes 4–6 contextual campaigns with a rationale and allocation for each — all within your paid budget.',
  },
  {
    icon: Wallet,
    title: 'You shape the plan',
    copy: 'Toggle campaigns on or off and fine-tune every budget. Totals, remaining budget and registration projections update live.',
  },
  {
    icon: ListChecks,
    title: 'Approve once, then review creative',
    copy: 'Approving the plan locks selections and generates channel ad copy, a landing page and a registration form.',
  },
  {
    icon: ShieldCheck,
    title: 'Validate before a simulated launch',
    copy: 'Every asset must pass policy validation and be approved individually before the launch simulation can run.',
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
        title="Plan a new campaign"
        description="Describe your admissions event in three short steps. We’ll turn the brief into a budgeted, channel-by-channel campaign plan."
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

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_312px]">
        <BriefForm
          mode="create"
          defaultValues={NEW_BRIEF_DEFAULTS}
          onSubmit={handleSubmit}
          submitLabel="Create campaign & get recommendations"
          submittingLabel="Creating campaign…"
          onCancel={() => navigate('/campaigns')}
        />

        <aside className="space-y-4 xl:sticky xl:top-[84px]">
          <Card className="p-5">
            <h2 className="text-[14px] font-semibold text-ink-950">What happens next</h2>
            <ol className="mt-4 space-y-4">
              {NEXT_STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="flex gap-3">
                    <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-800">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold leading-5 text-ink-900">
                        <span className="mr-1.5 font-mono text-[11px] font-medium text-ink-400">
                          0{index + 1}
                        </span>
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-ink-600">{step.copy}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          <Card className="border-copper-100 bg-copper-50/60 p-5">
            <h2 className="text-[13px] font-semibold text-ink-900">
              Planning assumptions, not promises
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-ink-600">
              Registration projections use documented cost-per-registration assumptions for paid
              channels and a non-paid reach model for organic social. They are illustrative figures
              for this simulated workspace — not guarantees of advertising performance.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
