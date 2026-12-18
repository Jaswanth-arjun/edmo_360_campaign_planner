import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '@/lib/api';
import type { SessionDto } from '../../../shared/src';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;

/**
 * Returns the signed-in session or `null` when unauthenticated. The session is
 * DB-backed (an httpOnly cookie), so this is the single source of truth after a
 * refresh or restart.
 */
export function useAuth() {
  return useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async (): Promise<SessionDto | null> => {
      try {
        return await apiRequest<SessionDto>('/auth/me');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 15_000,
    retry: false,
    refetchOnWindowFocus: true,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      apiRequest<SessionDto>('/auth/login', { method: 'POST', body: input }),
    onSuccess: (session) => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_QUERY_KEY, session);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<{ success: boolean }>('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
    },
  });
}
