import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  History,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Palette,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  AUDIT_ACTION_LABELS,
  ROLE_LABELS,
  type AuditLogDto,
  type CampaignSummaryDto,
  type Paginated,
} from '../../../shared/src';
import { useAuth, useLogout } from '@/hooks/useAuth';
import { apiRequest } from '@/lib/api';
import { initials, relativeTime } from '@/lib/format';
import { cx, Spinner, StatusPill } from '@/components/ui';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  marketingOnly?: boolean;
}

const WORKSPACE_NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/planner', label: 'Campaign Planner', icon: Sparkles, marketingOnly: true },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone, marketingOnly: true },
  { to: '/studio', label: 'Creative Studio', icon: Palette, marketingOnly: true },
];

const OPERATIONS_NAV: NavItem[] = [
  { to: '/activity', label: 'Activity Log', icon: History, marketingOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#E0A06C] to-[#B86A34] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
        <span className="editorial text-[19px] font-semibold leading-none text-brand-950">E</span>
        <span
          className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-brand-900 bg-[#F5E3D2]"
          aria-hidden="true"
        />
      </div>
      {!compact ? (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-[15px] font-semibold tracking-[0.16em] text-white">EDMO</span>
            <span className="rounded-[4px] bg-copper-500 px-1.5 py-[1px] text-[10px] font-bold tracking-[0.08em] text-white">
              360
            </span>
          </div>
          <div className="mt-0.5 text-[11px] font-medium tracking-wide text-brand-100/65">
            Campaign Planner
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SidebarContent({
  isMarketing,
  onNavigate,
}: {
  isMarketing: boolean;
  onNavigate?: () => void;
}) {
  const sectionTitle =
    'px-3 pb-1.5 pt-4 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand-100/45';
  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          cx(
            'group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors duration-150',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-500/70',
            isActive
              ? 'bg-white/[0.11] text-white'
              : 'text-brand-50/70 hover:bg-white/[0.06] hover:text-white',
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive ? (
              <span
                className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-copper-500"
                aria-hidden="true"
              />
            ) : null}
            <Icon
              className={cx(
                'h-[17px] w-[17px] shrink-0',
                isActive ? 'text-[#E7B48A]' : 'text-brand-100/55 group-hover:text-brand-100',
              )}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </>
        )}
      </NavLink>
    );
  };

  const workspaceItems = WORKSPACE_NAV.filter((item) => isMarketing || !item.marketingOnly);
  const operationsItems = OPERATIONS_NAV.filter((item) => isMarketing || !item.marketingOnly);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-5 pb-4 pt-5">
        <BrandMark />
      </div>

      <div className="mx-4 mb-1 flex items-center gap-2.5 rounded-lg border border-white/[0.08] bg-white/[0.045] px-3 py-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/10 text-[11px] font-semibold tracking-wide text-[#F0D3BA]">
          CU
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[12.5px] font-medium text-white">Connected University</p>
          <p className="truncate text-[11px] text-brand-100/55">
            {isMarketing ? 'Marketing workspace' : 'Admissions workspace'}
          </p>
        </div>
      </div>

      <nav className="scrollbar-slim flex-1 overflow-y-auto px-3 pb-4" aria-label="Primary">
        <div className={sectionTitle}>Workspace</div>
        <div className="space-y-0.5">{workspaceItems.map(renderItem)}</div>
        {operationsItems.length > 0 ? (
          <>
            <div className={sectionTitle}>Operations</div>
            <div className="space-y-0.5">{operationsItems.map(renderItem)}</div>
          </>
        ) : null}

        {!isMarketing ? (
          <div className="mt-5 rounded-lg border border-copper-500/25 bg-copper-500/[0.08] p-3">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#F0C7A3]">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Advisor access
            </div>
            <p className="mt-1 text-[11.5px] leading-[1.55] text-brand-50/60">
              Campaign planning, creative approvals and launch are limited to Marketing accounts.
            </p>
          </div>
        ) : null}
      </nav>

      {isMarketing ? (
        <div className="mx-4 mb-4 rounded-lg border border-white/[0.08] bg-white/[0.035] px-3 py-3">
          <div className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-[#E7B48A]">
            <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-[#E7B48A] opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#E7B48A]" />
            </span>
            Simulation mode
          </div>
          <p className="mt-1.5 text-[11.5px] leading-[1.55] text-brand-50/55">
            Launches are simulated and no real ad platforms are contacted. Estimates are planning
            assumptions.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function useBreadcrumb(): string[] {
  const { pathname } = useLocation();
  return useMemo(() => {
    if (pathname === '/') return ['Overview'];
    if (pathname === '/planner') return ['Campaign Planner'];
    if (pathname === '/campaigns') return ['Campaigns'];
    if (pathname === '/campaigns/new') return ['Campaigns', 'New campaign'];
    if (pathname.startsWith('/campaigns/')) {
      const rest = pathname.replace(/^\/campaigns\/[^/]+/, '').replace(/^\//, '');
      const tab = rest.split('/')[0];
      const labels: Record<string, string> = {
        '': 'Campaign workspace',
        brief: 'Brief',
        plan: 'Plan & budget',
        creative: 'Creative assets',
        launch: 'Launch',
      };
      if (tab === 'brief' && rest === 'brief/edit') return ['Campaigns', 'Brief', 'Edit'];
      return ['Campaigns', labels[tab] ?? 'Campaign workspace'];
    }
    if (pathname === '/studio') return ['Creative Studio'];
    if (pathname === '/activity') return ['Activity Log'];
    if (pathname === '/settings') return ['Settings'];
    return ['Workspace'];
  }, [pathname]);
}

export function AppShell() {
  const { data: session } = useAuth();
  const user = session?.user;
  const isMarketing = user?.role === 'MARKETING';
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useLogout();
  const { pathname } = location;
  const crumbs = useBreadcrumb();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menu, setMenu] = useState<'search' | 'activity' | 'user' | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const actionsRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenu(null);
  }, [pathname, location.search]);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (actionsRef.current && !actionsRef.current.contains(event.target as Node)) setMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menu]);

  useEffect(() => {
    if (menu === 'search') {
      const timer = window.setTimeout(() => searchInputRef.current?.focus(), 30);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [menu]);

  // "/" or Ctrl/Cmd+K opens campaign search, matching the hint shown in the topbar.
  useEffect(() => {
    if (!isMarketing) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      const slash =
        event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;
      const commandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (slash || commandK) {
        event.preventDefault();
        setMenu('search');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMarketing]);

  const campaignsQuery = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiRequest<CampaignSummaryDto[]>('/campaigns'),
    enabled: isMarketing && menu === 'search',
  });

  const activityQuery = useQuery({
    queryKey: ['audit', { scope: 'topbar-recent' }],
    queryFn: () => apiRequest<Paginated<AuditLogDto>>('/audit-logs?pageSize=6'),
    enabled: isMarketing && menu === 'activity',
  });

  const searchResults = useMemo(() => {
    const list = campaignsQuery.data ?? [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return list.slice(0, 6);
    return list
      .filter(
        (campaign) =>
          campaign.title.toLowerCase().includes(term) ||
          campaign.brief.program.toLowerCase().includes(term) ||
          campaign.brief.eventType.toLowerCase().includes(term),
      )
      .slice(0, 8);
  }, [campaignsQuery.data, searchTerm]);

  const handleLogout = () => {
    setMenu(null);
    logout.mutate(undefined, {
      onSettled: () => navigate('/login', { replace: true }),
    });
  };

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-brand-800 focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col bg-brand-900 lg:flex">
        <SidebarContent isMarketing={isMarketing} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div
            className="absolute inset-0 bg-ink-950/50 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col bg-brand-900 shadow-overlay animate-fade-in">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-brand-50/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent isMarketing={isMarketing} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col lg:pl-[252px]">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur-md">
          <div className="flex h-[60px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-700 shadow-card lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="min-w-0 flex-1">
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-1.5 text-[13px]"
              >
                <span className="hidden text-ink-500 sm:inline">Workspace</span>
                {crumbs.map((crumb, index) => {
                  const last = index === crumbs.length - 1;
                  return (
                    <span key={`${crumb}-${index}`} className="flex min-w-0 items-center gap-1.5">
                      {index > 0 || crumbs.length > 0 ? (
                        <ChevronRight
                          className={cx(
                            'h-3.5 w-3.5 shrink-0 text-ink-300',
                            index === 0 && 'hidden sm:block',
                          )}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={cx(
                          'truncate',
                          last ? 'font-medium text-ink-900' : 'text-ink-500',
                        )}
                        aria-current={last ? 'page' : undefined}
                      >
                        {crumb}
                      </span>
                    </span>
                  );
                })}
              </nav>
            </div>

            <div ref={actionsRef} className="relative flex items-center gap-1.5 sm:gap-2">
              {isMarketing ? (
                <>
                  {/* Quick campaign search */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenu(menu === 'search' ? null : 'search')}
                      aria-haspopup="dialog"
                      aria-expanded={menu === 'search'}
                      className="hidden h-9 w-[220px] items-center gap-2 rounded-lg border border-line bg-surface/80 px-3 text-left text-[13px] text-ink-500 shadow-card transition-colors hover:border-line-strong hover:text-ink-700 md:flex xl:w-[280px]"
                    >
                      <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="flex-1 truncate">Search campaigns…</span>
                      <kbd className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-500">
                        /
                      </kbd>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMenu(menu === 'search' ? null : 'search')}
                      aria-label="Search campaigns"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-600 hover:bg-ink-100 md:hidden"
                    >
                      <Search className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {menu === 'search' ? (
                      <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(92vw,380px)] overflow-hidden rounded-xl border border-line bg-surface shadow-overlay animate-scale-in">
                        <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
                          <Search className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
                          <input
                            ref={searchInputRef}
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            placeholder="Search by title, program or event type"
                            aria-label="Search campaigns"
                            className="h-7 w-full bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
                          />
                          {searchTerm ? (
                            <button
                              type="button"
                              onClick={() => setSearchTerm('')}
                              className="text-xs text-ink-500 hover:text-ink-800"
                            >
                              Clear
                            </button>
                          ) : null}
                        </div>
                        <div className="scrollbar-slim max-h-[320px] overflow-y-auto p-1.5">
                          {campaignsQuery.isLoading ? (
                            <div className="flex items-center gap-2 px-3 py-6 text-sm text-ink-500">
                              <Spinner /> Loading campaigns…
                            </div>
                          ) : searchResults.length === 0 ? (
                            <p className="px-3 py-6 text-center text-sm text-ink-500">
                              {campaignsQuery.data && campaignsQuery.data.length === 0
                                ? 'No campaigns yet. Create your first from Campaign Planner.'
                                : 'No campaigns match that search.'}
                            </p>
                          ) : (
                            searchResults.map((campaign) => (
                              <button
                                key={campaign.id}
                                type="button"
                                onClick={() => navigate(`/campaigns/${campaign.id}`)}
                                className="flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-canvas"
                              >
                                <span className="min-w-0">
                                  <span className="block truncate text-[13.5px] font-medium text-ink-900">
                                    {campaign.title}
                                  </span>
                                  <span className="mt-0.5 block truncate text-xs text-ink-500">
                                    {campaign.brief.targetAudience}
                                  </span>
                                </span>
                                <StatusPill status={campaign.status} className="mt-0.5 shrink-0" />
                              </button>
                            ))
                          )}
                        </div>
                        <div className="flex items-center justify-between border-t border-line bg-canvas/60 px-3.5 py-2 text-xs text-ink-500">
                          <span>Open a campaign to jump to its workspace</span>
                          <button
                            type="button"
                            onClick={() => navigate('/campaigns')}
                            className="font-medium text-brand-700 hover:text-brand-900"
                          >
                            View all
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Recent activity */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenu(menu === 'activity' ? null : 'activity')}
                      aria-label="Recent activity"
                      aria-haspopup="dialog"
                      aria-expanded={menu === 'activity'}
                      className="relative flex h-9 w-9 items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900"
                    >
                      <Bell className="h-[17px] w-[17px]" aria-hidden="true" />
                      <span
                        className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-copper-500 ring-2 ring-canvas"
                        aria-hidden="true"
                      />
                    </button>
                    {menu === 'activity' ? (
                      <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[min(92vw,360px)] overflow-hidden rounded-xl border border-line bg-surface shadow-overlay animate-scale-in">
                        <div className="flex items-center justify-between border-b border-line px-4 py-3">
                          <div>
                            <p className="text-sm font-semibold text-ink-900">Recent activity</p>
                            <p className="text-xs text-ink-500">Latest workspace events</p>
                          </div>
                          <History className="h-4 w-4 text-ink-400" aria-hidden="true" />
                        </div>
                        <div className="scrollbar-slim max-h-[330px] overflow-y-auto">
                          {activityQuery.isLoading ? (
                            <div className="flex items-center gap-2 px-4 py-6 text-sm text-ink-500">
                              <Spinner /> Loading activity…
                            </div>
                          ) : activityQuery.isError ? (
                            <p className="px-4 py-6 text-sm text-ink-500">
                              Activity could not be loaded right now.
                            </p>
                          ) : (activityQuery.data?.items.length ?? 0) === 0 ? (
                            <p className="px-4 py-6 text-sm text-ink-500">
                              No activity has been recorded yet.
                            </p>
                          ) : (
                            <ul className="divide-y divide-line">
                              {activityQuery.data?.items.map((item) => (
                                <li key={item.id}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate(
                                        item.campaign
                                          ? `/campaigns/${item.campaign.id}`
                                          : '/activity',
                                      )
                                    }
                                    className="block w-full px-4 py-2.5 text-left transition-colors hover:bg-canvas/70"
                                  >
                                    <div className="flex items-baseline justify-between gap-3">
                                      <span className="text-[13px] font-medium text-ink-900">
                                        {AUDIT_ACTION_LABELS[item.action] ?? item.action}
                                      </span>
                                      <span className="shrink-0 text-[11px] text-ink-500">
                                        {relativeTime(item.createdAt)}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-ink-600">
                                      {item.details}
                                    </p>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div className="border-t border-line bg-canvas/60 px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => navigate('/activity')}
                            className="text-xs font-medium text-brand-700 hover:text-brand-900"
                          >
                            Open Activity Log →
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}

              {/* User menu */}
              {user ? (
                <div className="relative ml-0.5">
                  <button
                    type="button"
                    onClick={() => setMenu(menu === 'user' ? null : 'user')}
                    aria-haspopup="menu"
                    aria-expanded={menu === 'user'}
                    className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-1.5 transition-colors hover:bg-ink-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 sm:pl-1.5 sm:pr-2"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-800 text-xs font-semibold text-brand-50">
                      {initials(user.name)}
                    </span>
                    <span className="hidden min-w-0 text-left leading-tight sm:block">
                      <span className="block max-w-[120px] truncate text-[13px] font-medium text-ink-900">
                        {user.name}
                      </span>
                      <span className="block text-[11px] text-ink-500">
                        {ROLE_LABELS[user.role]}
                      </span>
                    </span>
                    <ChevronDown
                      className={cx(
                        'h-3.5 w-3.5 text-ink-500 transition-transform',
                        menu === 'user' && 'rotate-180',
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {menu === 'user' ? (
                    <div
                      role="menu"
                      className="absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-overlay animate-scale-in"
                    >
                      <div className="border-b border-line px-4 py-3">
                        <p className="truncate text-sm font-semibold text-ink-900">{user.name}</p>
                        <p className="truncate text-xs text-ink-500">{user.email}</p>
                        <span className="mt-2 inline-flex items-center rounded-md border border-brand-100 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-800">
                          {ROLE_LABELS[user.role]} account
                        </span>
                      </div>
                      <div className="p-1.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => navigate('/settings')}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-700 transition-colors hover:bg-canvas hover:text-ink-900"
                        >
                          <Settings className="h-4 w-4 text-ink-500" aria-hidden="true" />
                          Settings
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          disabled={logout.isPending}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink-700 transition-colors hover:bg-canvas hover:text-ink-900 disabled:opacity-60"
                        >
                          {logout.isPending ? (
                            <Spinner className="h-4 w-4" />
                          ) : (
                            <LogOut className="h-4 w-4 text-ink-500" aria-hidden="true" />
                          )}
                          Sign out
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main id="main-content" className="flex-1">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
