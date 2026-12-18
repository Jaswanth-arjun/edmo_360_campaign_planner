import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { loginSchema, type LoginInput } from '../../../shared/src';
import { useAuth, useLogin } from '@/hooks/useAuth';
import { getErrorMessage } from '@/lib/api';
import { Button, Field, FullScreenLoader, Input, Notice, cx } from '@/components/ui';

const DEMO_ACCOUNTS = [
  {
    name: 'Maya Chen',
    role: 'Marketing',
    initials: 'MC',
    avatar: 'bg-brand-50 text-brand-800',
    email: 'maya.chen@example.edu',
    password: 'Marketing!2026',
  },
  {
    name: 'Daniel Reyes',
    role: 'Admissions advisor · read-only',
    initials: 'DR',
    avatar: 'bg-copper-50 text-copper-700',
    email: 'daniel.reyes@example.edu',
    password: 'Advisor!2026',
  },
] as const;

const STEPS = [
  {
    title: 'Write the brief',
    copy: 'Pick the program, audience, goal and paid budget in one place.',
  },
  {
    title: 'Shape the plan',
    copy: 'See channel suggestions and adjust the budget split.',
  },
  {
    title: 'Check the creative',
    copy: 'Draft the ads, landing page and form, then check them against policy.',
  },
  {
    title: 'Test the launch',
    copy: 'Run a full launch simulation. No live ad accounts are touched.',
  },
];

function Brand({ onDark = false }: { onDark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-copper-500">
        <span className="editorial text-[19px] font-semibold leading-none text-brand-950">E</span>
      </span>
      <span
        className={cx(
          'text-[15px] font-semibold tracking-[0.16em]',
          onDark ? 'text-white' : 'text-ink-950',
        )}
      >
        EDMO
      </span>
      <span
        className={cx(
          'rounded px-1.5 py-px text-[10px] font-bold leading-4 tracking-[0.04em]',
          onDark ? 'bg-white/10 text-brand-50' : 'bg-brand-800 text-brand-50',
        )}
      >
        360
      </span>
    </div>
  );
}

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

  const busy = login.isPending || demoPending !== null;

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
    if (busy) return;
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

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1fr)]">
      {/* Brand panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 text-brand-50 lg:flex">
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-brand-800/60 via-brand-900 to-brand-950"
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3.5 px-12 pt-10 xl:px-14">
          <Brand onDark />
          <span className="h-4 w-px bg-white/15" aria-hidden="true" />
          <span className="text-[13px] text-brand-100/70">Connected University</span>
        </div>

        <div className="relative max-w-[500px] px-12 py-12 xl:px-14">
          <p className="editorial text-[40px] font-medium leading-[1.1] tracking-[-0.01em] text-white xl:text-[46px]">
            From brief to launch,
            <span className="block text-[#EBC7A6]">all in one place.</span>
          </p>
          <p className="mt-5 max-w-[420px] text-[15px] leading-7 text-brand-50/70">
            EDMO 360 is where Connected University plans its campaigns. Write the brief, shape the
            plan, check the creative, then test the launch before anything goes live.
          </p>

          <ul className="mt-10 space-y-5">
            {STEPS.map((step) => (
              <li key={step.title} className="flex gap-3.5">
                <span
                  className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#D89A6C]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-brand-50">{step.title}</p>
                  <p className="mt-0.5 max-w-[380px] text-[13px] leading-[1.55] text-brand-50/55">
                    {step.copy}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative border-t border-white/[0.08] px-12 py-5 text-[13px] text-brand-50/50 xl:px-14">
          Simulated workspace. No live ad accounts are touched.
        </div>
      </section>

      {/* Sign-in panel */}
      <section className="flex min-h-screen flex-col bg-canvas px-5 py-7 sm:px-10 lg:px-14">
        <div className="lg:hidden">
          <Brand />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">
            <div className="mb-8">
              <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
                Welcome back
              </h1>
              <p className="mt-2 text-[14.5px] leading-6 text-ink-600">
                Sign in with your Connected University account.
              </p>
            </div>

            {formError ? (
              <Notice tone="error" className="mb-6">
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
              <span className="text-xs text-ink-500">or try a demo account</span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
              {DEMO_ACCOUNTS.map((account) => {
                const pending = demoPending === account.email;
                return (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => signInWithDemo(account)}
                    disabled={busy && !pending}
                    aria-busy={pending || undefined}
                    className={cx(
                      'group flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left transition-colors last:border-b-0',
                      'hover:bg-brand-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/40',
                      'disabled:cursor-not-allowed disabled:opacity-60',
                    )}
                  >
                    <span
                      className={cx(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        account.avatar,
                      )}
                      aria-hidden="true"
                    >
                      {account.initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink-900">
                        {pending ? 'Signing in…' : account.name}
                      </span>
                      <span className="block truncate text-xs text-ink-500">{account.role}</span>
                    </span>
                    {pending ? (
                      <Loader2
                        className="h-4 w-4 shrink-0 animate-spin text-brand-700"
                        aria-hidden="true"
                      />
                    ) : (
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-ink-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink-700"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <p className="mt-6 text-xs leading-5 text-ink-500">
              Demo accounts are for testing only. Connected University is a fictional institution,
              and all campaign figures are illustrative.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
