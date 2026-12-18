import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { ArrowLeft, Compass, Home, ShieldAlert, TriangleAlert } from 'lucide-react';
import { Button, Card } from '@/components/ui';

/** Shown when a signed-in Admissions Advisor opens a Marketing-only route. */
export function AccessRestricted() {
  return (
    <div className="mx-auto max-w-2xl">
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start sm:p-8">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-copper-50 text-copper-600">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-copper-600">
              Access restricted
            </p>
            <h1 className="mt-1.5 text-[22px] font-semibold tracking-[-0.015em] text-ink-950">
              This workspace is limited to Marketing accounts
            </h1>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              Your Admissions Advisor account can review the Overview and manage Settings. Campaign
              planning, budgets, creative approvals, launch simulation and the activity log are
              restricted by the API to the Marketing role, so nothing on this page was loaded.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link to="/">
                <Button icon={<Home className="h-4 w-4" aria-hidden="true" />}>
                  Back to Overview
                </Button>
              </Link>
              <Link to="/settings">
                <Button variant="secondary">Open Settings</Button>
              </Link>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl py-6">
      <Card className="p-8 text-center sm:p-10">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas text-ink-600">
          <Compass className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-500">
          Error 404
        </p>
        <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-ink-950">
          We couldn’t find that page
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-600">
          The address may be mistyped, or the page may have moved. Head back to your workspace to
          pick up where you left off.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to="/">
            <Button icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}>
              Back to Overview
            </Button>
          </Link>
          <Link to="/campaigns">
            <Button variant="secondary">View campaigns</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'An unexpected error interrupted this page.';
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <Card className="w-full max-w-lg p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-signal-redSoft text-signal-red">
          <TriangleAlert className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-ink-950">Something went wrong</h1>
        <p className="mt-2 break-words text-sm leading-6 text-ink-600">{message}</p>
        <div className="mt-6">
          <Link to="/">
            <Button icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}>
              Reload workspace
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
