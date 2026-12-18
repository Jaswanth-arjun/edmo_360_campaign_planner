import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, RefreshCw } from 'lucide-react';
import type { CampaignDto, EventBriefInput } from '../../../shared/src';
import { BriefForm, briefToDefaults } from '@/components/BriefForm';
import {
  Button,
  Card,
  LoadingBlock,
  Notice,
  PageHeader,
  StatusPill,
  useToast,
} from '@/components/ui';
import { applyCampaignUpdate, campaignQueryKey, useCampaignQuery } from '@/hooks/useWorkspace';
import { apiRequest, getErrorMessage } from '@/lib/api';

export function EditBriefPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const campaignQuery = useCampaignQuery(id);
  const campaign = campaignQuery.data;

  if (campaignQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Campaign brief" title="Edit brief" />
        <Card>
          <LoadingBlock label="Loading the campaign brief…" />
        </Card>
      </div>
    );
  }

  if (campaignQuery.isError || !campaign) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Campaign brief" title="Edit brief" />
        <Notice tone="error" title="This campaign could not be loaded">
          <p>{getErrorMessage(campaignQuery.error, 'The campaign may no longer exist.')}</p>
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

  const backLink = (
    <Link
      to={`/campaigns/${campaign.id}/brief`}
      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-600 transition-colors hover:text-ink-900"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      Back to brief
    </Link>
  );

  if (campaign.status !== 'DRAFT') {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Campaign brief" title="Edit brief" actions={backLink} />
        <Card className="p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-semibold text-ink-950">This brief is locked</h2>
                <StatusPill status={campaign.status} />
              </div>
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-600">
                Briefs can only be edited while the campaign is a draft. Once the plan is approved,
                selections, budgets and creative are tied to this brief and can no longer change.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to={`/campaigns/${campaign.id}/brief`}>
                  <Button variant="secondary">View brief</Button>
                </Link>
                <Link to={`/campaigns/${campaign.id}/plan`}>
                  <Button>Open plan &amp; budget</Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const handleSubmit = async (values: EventBriefInput) => {
    // Saving clears existing recommendations (handled server-side) and resets allocations.
    const updated = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}`, {
      method: 'PUT',
      body: values,
    });
    applyCampaignUpdate(queryClient, updated);

    if (updated.recommendations.length > 0) {
      // Defensive: the server always clears recommendations on brief edits, but if
      // they are still present we go straight back to the plan.
      toast.success('Brief updated');
      navigate(`/campaigns/${campaign.id}/plan`);
      return;
    }

    try {
      const refreshed = await apiRequest<CampaignDto>(`/campaigns/${campaign.id}/recommendations`, {
        method: 'POST',
      });
      applyCampaignUpdate(queryClient, refreshed);
      toast.success(
        'Brief updated & recommendations refreshed',
        'Review the new channel mix and budgets.',
      );
      navigate(`/campaigns/${campaign.id}/plan`);
    } catch (error) {
      void queryClient.invalidateQueries({ queryKey: campaignQueryKey(campaign.id) });
      toast.error(
        'Brief updated, but recommendations could not be generated',
        getErrorMessage(error),
      );
      navigate(`/campaigns/${campaign.id}/plan`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campaign brief"
        title="Edit brief"
        description={`Update the brief for “${campaign.title}”. The campaign title follows the event title.`}
        actions={backLink}
      />
      <BriefForm
        mode="edit"
        defaultValues={briefToDefaults(campaign)}
        onSubmit={handleSubmit}
        submitLabel="Save brief & refresh recommendations"
        submittingLabel="Saving brief…"
        onCancel={() => navigate(`/campaigns/${campaign.id}/brief`)}
        notice={
          <Notice tone="warning" title="Saving replaces your current plan inputs">
            <p className="flex items-start gap-2">
              <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Any existing recommendations, channel selections and budget allocations for this
                draft are cleared and freshly generated from the updated brief. You’ll review them
                before anything is approved.
              </span>
            </p>
          </Notice>
        }
      />
    </div>
  );
}
