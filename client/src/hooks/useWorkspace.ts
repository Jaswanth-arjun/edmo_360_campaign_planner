import { useCallback } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { CampaignDto, PlanningAssumptions } from '../../../shared/src';
import { apiRequest } from '@/lib/api';

export interface GenerationInfo {
  configuredProvider: 'template' | 'llm';
  llmReady: boolean;
  model: string | null;
  fallbackToTemplate: boolean;
}

export interface AssumptionsResponse {
  assumptions: PlanningAssumptions;
  generation: GenerationInfo;
}

export function campaignQueryKey(id: string | undefined) {
  return ['campaign', id] as const;
}

export function useCampaignQuery(id: string | undefined) {
  return useQuery({
    queryKey: campaignQueryKey(id),
    queryFn: () => apiRequest<CampaignDto>(`/campaigns/${id}`),
    enabled: Boolean(id),
  });
}

export function useAssumptionsQuery() {
  return useQuery({
    queryKey: ['assumptions'],
    queryFn: () => apiRequest<AssumptionsResponse>('/planning/assumptions'),
    staleTime: 5 * 60_000,
  });
}

/** Writes a fresh CampaignDto into the detail cache and invalidates derived lists. */
export function applyCampaignUpdate(queryClient: QueryClient, campaign: CampaignDto): void {
  queryClient.setQueryData(campaignQueryKey(campaign.id), campaign);
  void queryClient.invalidateQueries({ queryKey: ['campaigns'] });
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  void queryClient.invalidateQueries({ queryKey: ['assets'] });
  void queryClient.invalidateQueries({ queryKey: ['audit'] });
}

/** Refreshes every cache that a campaign mutation can affect. Resolves once active queries refetched. */
export function useInvalidateWorkspace() {
  const queryClient = useQueryClient();
  return useCallback(
    async (campaignId?: string) => {
      await Promise.all([
        ...(campaignId
          ? [queryClient.invalidateQueries({ queryKey: campaignQueryKey(campaignId) })]
          : []),
        queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
        queryClient.invalidateQueries({ queryKey: ['assets'] }),
        queryClient.invalidateQueries({ queryKey: ['audit'] }),
      ]);
    },
    [queryClient],
  );
}
