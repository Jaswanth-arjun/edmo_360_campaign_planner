import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { loginSchema, type LoginInput } from '../../../shared/src';
import { useAuth, useLogin } from '@/hooks/useAuth';
import { getErrorMessage } from '@/lib/api';
import { Button, Field, FullScreenLoader, Input, Notice, cx } from '@/components/ui';

const DEMO_ACCOUNTS = [
  {
    name: 'Maya Chen',
    role: 'Marketing',
    email: 'maya.chen@example.edu',
    password: 'Marketing!2026',
    description: 'Plans campaigns, edits creative and approves the simulated launch.',
    tone: 'bg-brand-50 text-brand-800 border-brand-100',
  },
  {
    name: 'Daniel Reyes',
    role: 'Admissions Advisor',
    email: 'daniel.reyes@example.edu',
    password: 'Advisor!2026',
    description: 'Read-only access to Overview and Settings — marketing tools are restricted.',
    tone: 'bg-copper-50 text-copper-700 border-copper-100',
  },
] as const;

const STEPS = [
  {
    n: '01',
    title: 'Shape the brief',
    copy: 'Event type, program, audience, goal and paid budget in one structured brief.',
  },
  {
    n: '02',
    title: 'Review the plan',
    copy: 'Contextual channel recommendations with transparent, editable budget allocations.',
  },
  {
    n: '03',
    title: 'Approve the creative',
    copy: 'Channel-specific ad copy, a landing page and a registration form checked against policy gates.',
  },
  {
    n: '04',
    title: 'Simulate the launch',
    copy: 'A confirmed, fully audited launch simulation — no real ad platforms are contacted.',
  },
];

export function LoginPage() {
  const { data: session, isLoading } = useAuth();
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [demoPending, setDemoPending] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (!isLoading && session) navigate(from, { replace: true });
  }, [isLoading, session, from, navigate]);

  if (isLoading) return <FullScreenLoader label="Checking your session…" />;
  if (session) return null;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login.mutateAsync(values);
      navigate(from, { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error, 'Sign-in failed. Check your details and try again.'));
    }
  });

  const signInWithDemo = async (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setFormError(null);
    setDemoPending(account.email);
    try {
      await login.mutateAsync({ email: account.email, password: account.password });
      navigate(from, { replace: true });
    } catch (error) {
      setFormError(
        getErrorMessage(error, 'The demo account could not sign in. Is the server running?'),
      );
    } finally {
      setDemoPending(null);
    }
  };

  const busy = login.isPending || demoPending !== null;

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* Editorial panel */}
      <section className="relative hidden overflow-hidden bg-brand-900 text-brand-50 lg:flex lg:flex-col lg:justify-between">
        <div
          className="dot-grid pointer-events-none absolute inset-0 opacity-70"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-40 -top-40 h-[540px] w-[540px] rounded-full bg-[radial-gradient(circle_at_center,rgba(184,106,52,0.34),transparent_62%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-52 -left-24 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle_at_center,rgba(53,119,93,0.5),transparent_65%)]"
          aria-hidden="true"
        />

        <div className="relative px-12 pt-11 xl:px-16">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#E0A06C] to-[#B86A34] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]">
              <span className="editorial text-xl font-semibold leading-none text-brand-950">E</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-[0.18em] text-white">EDMO</span>
              <span className="rounded-md bg-copper-500 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em] text-white">
                360
              </span>
            </div>
            <span className="ml-2 h-4 w-px bg-white/15" aria-hidden="true" />
            <span className="text-xs font-medium tracking-wide text-brand-100/70">
              Connected University
            </span>
          </div>
        </div>

        <div className="relative px-12 py-10 xl:px-16">
          <p className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E7B48A]">
            <span className="h-px w-7 bg-[#E7B48A]/70" aria-hidden="true" />
            Campaign Planner
          </p>
          <h1 className="editorial max-w-[540px] text-[42px] font-medium leading-[1.08] tracking-[-0.015em] text-white xl:text-[50px]">
            Plan campaigns with intent.
            <span className="block text-[#EBC7A6]">Launch with confidence.</span>
          </h1>
          <p className="mt-5 max-w-[480px] text-[15px] leading-7 text-brand-50/70">
            One focused workspace for turning an event brief into a budgeted campaign plan,
            policy-checked creative and a fully audited simulated launch.
          </p>

          <ul className="mt-9 max-w-[520px] space-y-4">
            {STEPS.map((step) => (
              <li key={step.n} className="flex gap-4">
                <span className="mt-0.5 font-mono text-[11px] font-medium tracking-wider text-[#E7B48A]">
                  {step.n}
                </span>
                <div className="min-w-0 border-l border-white/10 pl-4">
                  <p className="text-[13.5px] font-semibold text-brand-50">{step.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-5 text-brand-50/55">{step.copy}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 border-t border-white/[0.08] px-12 py-5 text-xs text-brand-50/50 xl:px-16">
          <ShieldCheck className="h-3.5 w-3.5 text-[#E7B48A]" aria-hidden="true" />
          Simulated workspace · No real advertising platforms are connected
        </div>
      </section>

      {/* Sign-in panel */}
      <section className="flex min-h-screen flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#E0A06C] to-[#B86A34]">
              <span className="editorial text-[19px] font-semibold leading-none text-brand-950">
                E
              </span>
            </div>
            <span className="text-[15px] font-semibold tracking-[0.16em] text-ink-950">EDMO</span>
            <span className="rounded-[4px] bg-copper-500 px-1.5 py-[1px] text-[10px] font-bold text-white">
              360
            </span>
          </div>

          <div className="mb-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-copper-600">
              Welcome back
            </p>
            <h2 className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
              Sign in to your workspace
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              Use your Connected University account. Sessions are stored securely and persist across
              refreshes.
            </p>
          </div>

          {formError ? (
            <Notice tone="error" className="mb-5" title="Could not sign in">
              {formError}
            </Notice>
          ) : null}

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <Field label="Email address" htmlFor="login-email" error={errors.email?.message}>
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="you@example.edu"
                invalid={Boolean(errors.email)}
                {...register('email')}
              />
            </Field>

            <Field label="Password" htmlFor="login-password" error={errors.password?.message}>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  invalid={Boolean(errors.password)}
                  className="pr-11"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-ink-500 transition-colors hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </Field>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={login.isPending && demoPending === null}
              disabled={busy}
            >
              Sign in
              {!(login.isPending && demoPending === null) ? (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              ) : null}
            </Button>
          </form>

          <div className="my-7 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-500">
              Demo accounts
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <div className="space-y-2.5">
            {DEMO_ACCOUNTS.map((account) => {
              const pending = demoPending === account.email;
              return (
                <div
                  key={account.email}
                  className="rounded-xl border border-line bg-surface p-3.5 shadow-card transition-colors hover:border-line-strong"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink-900">{account.name}</span>
                        <span
                          className={cx(
                            'rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold',
                            account.tone,
                          )}
                        >
                          {account.role}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-500">{account.email}</p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => signInWithDemo(account)}
                      loading={pending}
                      disabled={busy && !pending}
                      icon={
                        !pending ? (
                          <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : undefined
                      }
                    >
                      {pending ? 'Signing in…' : 'Sign in'}
                    </Button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-ink-500">{account.description}</p>
                </div>
              );
            })}
          </div>

          <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-ink-500">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-copper-500" aria-hidden="true" />
            Demo accounts use fictional credentials seeded into the local SQLite database. Passwords
            are hashed with bcrypt.
          </p>
          <p className="mt-2 flex items-start gap-2 text-xs leading-5 text-ink-500">
            <Workflow className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
            Connected University is a fictional institution. All campaign estimates are illustrative
            planning assumptions.
          </p>
        </div>
      </section>
    </div>
  );
}
