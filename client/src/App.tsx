import { useEffect, type ReactNode } from 'react';
import { Navigate, Outlet, createBrowserRouter, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AUTH_QUERY_KEY, useAuth } from '@/hooks/useAuth';
import { AppShell } from '@/components/AppShell';
import { FullScreenLoader } from '@/components/ui';
import { LoginPage } from '@/pages/LoginPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { NewCampaignPage } from '@/pages/NewCampaignPage';
import { EditBriefPage } from '@/pages/EditBriefPage';
import { CampaignsPage } from '@/pages/CampaignsPage';
import { CampaignWorkspacePage } from '@/pages/workspace/CampaignWorkspacePage';
import { BriefTab } from '@/pages/workspace/BriefTab';
import { PlanTab } from '@/pages/workspace/PlanTab';
import { CreativeTab } from '@/pages/workspace/CreativeTab';
import { LaunchTab } from '@/pages/workspace/LaunchTab';
import { StudioPage } from '@/pages/StudioPage';
import { ActivityPage } from '@/pages/ActivityPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { AccessRestricted, NotFoundPage, RouteErrorPage } from '@/pages/NotFoundPage';

/**
 * Session gate for every workspace route. The session itself lives in a
 * DB-backed httpOnly cookie, so a page reload or server restart simply re-runs
 * `/auth/me`. A 401 from any background request clears the cached session and
 * sends the user to sign in, returning them to the page they were viewing.
 */
function RequireAuth() {
  const { data: session, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();

  useEffect(() => {
    const onUnauthorized = () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
    };
    window.addEventListener('edmo:unauthorized', onUnauthorized);
    return () => window.removeEventListener('edmo:unauthorized', onUnauthorized);
  }, [queryClient]);

  if (isLoading) return <FullScreenLoader label="Checking your session…" />;

  if (!session) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from: from === '/' ? '/' : from }} />;
  }

  return <Outlet />;
}

/** Renders children only for Marketing accounts; Advisors see a restricted notice with zero API calls. */
function MarketingOnly({ children }: { children: ReactNode }) {
  const { data: session } = useAuth();
  if (!session) return null;
  if (session.user.role !== 'MARKETING') return <AccessRestricted />;
  return <>{children}</>;
}

function WorkspaceLayout() {
  return <AppShell />;
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <RouteErrorPage />,
  },
  {
    element: <RequireAuth />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <WorkspaceLayout />,
        children: [
          { index: true, element: <OverviewPage /> },
          {
            path: 'planner',
            element: (
              <MarketingOnly>
                <NewCampaignPage />
              </MarketingOnly>
            ),
          },
          {
            path: 'campaigns',
            element: (
              <MarketingOnly>
                <CampaignsPage />
              </MarketingOnly>
            ),
          },
          {
            path: 'campaigns/:id',
            element: (
              <MarketingOnly>
                <CampaignWorkspacePage />
              </MarketingOnly>
            ),
            children: [
              { index: true, element: <Navigate to="brief" replace /> },
              { path: 'brief', element: <BriefTab /> },
              { path: 'plan', element: <PlanTab /> },
              { path: 'creative', element: <CreativeTab /> },
              { path: 'launch', element: <LaunchTab /> },
            ],
          },
          {
            path: 'campaigns/:id/brief/edit',
            element: (
              <MarketingOnly>
                <EditBriefPage />
              </MarketingOnly>
            ),
          },
          {
            path: 'studio',
            element: (
              <MarketingOnly>
                <StudioPage />
              </MarketingOnly>
            ),
          },
          {
            path: 'activity',
            element: (
              <MarketingOnly>
                <ActivityPage />
              </MarketingOnly>
            ),
          },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
