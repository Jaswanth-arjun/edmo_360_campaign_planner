import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import type { AssetStatus, CampaignStatus } from '../../../shared/src';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-700 text-white shadow-card hover:bg-brand-800 active:bg-brand-900 border border-transparent',
  secondary:
    'bg-surface text-ink-800 border border-line-strong shadow-card hover:bg-canvas hover:border-ink-300 active:bg-ink-100',
  ghost: 'bg-transparent text-ink-700 hover:bg-ink-100/70 hover:text-ink-900',
  danger: 'bg-signal-red text-white border border-[#8F1B12] hover:bg-[#9B1E14] shadow-card',
  subtle: 'bg-brand-50 text-brand-800 border border-brand-100 hover:bg-brand-100',
  dark: 'bg-ink-900 text-white hover:bg-ink-800 border border-ink-900 shadow-card',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-9 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-[15px] gap-2 rounded-lg',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    icon,
    className,
    children,
    disabled,
    type,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        'disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_SIZES[size],
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
});

/* ------------------------------------------------------------------ */
/* Surfaces                                                            */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'aside';
}) {
  return (
    <Tag className={cx('rounded-xl border border-line bg-surface shadow-card', className)}>
      {children}
    </Tag>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'brand' | 'green' | 'amber' | 'red' | 'blue' | 'copper' | 'ink';
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-ink-100 text-ink-700 border-ink-200',
    brand: 'bg-brand-50 text-brand-800 border-brand-100',
    green: 'bg-signal-greenSoft text-signal-green border-[#C6E6D3]',
    amber: 'bg-signal-amberSoft text-signal-amber border-[#F3E2C4]',
    red: 'bg-signal-redSoft text-signal-red border-[#F6D2CD]',
    blue: 'bg-signal-blueSoft text-signal-blue border-[#CFE0F3]',
    copper: 'bg-copper-50 text-copper-700 border-copper-100',
    ink: 'bg-ink-800 text-ink-100 border-ink-700',
  };
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const CAMPAIGN_STATUS_STYLES: Record<CampaignStatus, { pill: string; dot: string }> = {
  DRAFT: { pill: 'bg-ink-100 text-ink-700 border-ink-200', dot: 'bg-ink-400' },
  PLAN_APPROVED: {
    pill: 'bg-signal-blueSoft text-signal-blue border-[#CFE0F3]',
    dot: 'bg-signal-blue',
  },
  IN_REVIEW: {
    pill: 'bg-signal-amberSoft text-signal-amber border-[#F3E2C4]',
    dot: 'bg-signal-amber',
  },
  READY_TO_LAUNCH: {
    pill: 'bg-signal-greenSoft text-signal-green border-[#C6E6D3]',
    dot: 'bg-signal-green',
  },
  LAUNCHED: { pill: 'bg-brand-800 text-brand-50 border-brand-700', dot: 'bg-[#8FD4AE]' },
};

export function StatusPill({ status, className }: { status: CampaignStatus; className?: string }) {
  const labels: Record<CampaignStatus, string> = {
    DRAFT: 'Draft',
    PLAN_APPROVED: 'Plan approved',
    IN_REVIEW: 'In review',
    READY_TO_LAUNCH: 'Ready to launch',
    LAUNCHED: 'Launched (simulated)',
  };
  const style = CAMPAIGN_STATUS_STYLES[status];
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
        style.pill,
        className,
      )}
    >
      <span className={cx('h-1.5 w-1.5 rounded-full', style.dot)} aria-hidden="true" />
      {labels[status]}
    </span>
  );
}

export function AssetStatusPill({ status }: { status: AssetStatus }) {
  return (
    <Badge tone={status === 'APPROVED' ? 'green' : 'amber'}>
      {status === 'APPROVED' ? (
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-signal-amber" aria-hidden="true" />
      )}
      {status === 'APPROVED' ? 'Approved' : 'Needs approval'}
    </Badge>
  );
}

/* ------------------------------------------------------------------ */
/* Loading / empty states                                              */
/* ------------------------------------------------------------------ */

export function Spinner({ className }: { className?: string }) {
  return (
    <Loader2 className={cx('h-4 w-4 animate-spin text-ink-500', className)} aria-hidden="true" />
  );
}

export function LoadingBlock({
  label = 'Loading…',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex items-center justify-center gap-2.5 py-14 text-sm text-ink-600',
        className,
      )}
      role="status"
    >
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cx('animate-pulse rounded-md bg-ink-100', className)} aria-hidden="true" />
  );
}

export function FullScreenLoader({ label = 'Loading your workspace…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <div className="flex flex-col items-center gap-3 text-ink-600">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-800 text-brand-50 shadow-raised">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        </div>
        <p className="text-sm">{label}</p>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col items-center px-6 py-12 text-center', className)}>
      {icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-canvas text-ink-600">
          {icon}
        </div>
      ) : null}
      <h3 className="text-[15px] font-semibold text-ink-900">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-6 text-ink-600">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const redundantEyebrow =
    typeof eyebrow === 'string' && typeof title === 'string'
      ? eyebrow.trim().toLowerCase() === title.trim().toLowerCase()
      : false;
  return (
    <div
      className={cx('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}
    >
      <div className="min-w-0">
        {eyebrow && !redundantEyebrow ? (
          <div className="mb-1 text-[12.5px] font-medium text-copper-600">{eyebrow}</div>
        ) : null}
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.022em] text-ink-950 sm:text-[27px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ink-600">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function ProgressBar({
  value,
  tone = 'brand',
  className,
  label,
}: {
  /** Percentage; values above 100 are clamped visually. */
  value: number;
  tone?: 'brand' | 'green' | 'amber' | 'red' | 'copper';
  className?: string;
  label?: string;
}) {
  const tones: Record<string, string> = {
    brand: 'bg-brand-600',
    green: 'bg-signal-green',
    amber: 'bg-signal-amber',
    red: 'bg-signal-red',
    copper: 'bg-copper-500',
  };
  const width = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      className={cx('h-2 w-full overflow-hidden rounded-full bg-ink-100', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      aria-label={label ?? 'Progress'}
    >
      <div
        className={cx(
          'h-full rounded-full transition-[width] duration-500 ease-out-quint',
          tones[tone],
        )}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

const controlBase =
  'w-full min-w-0 rounded-[10px] border bg-surface text-sm text-ink-900 placeholder:text-ink-400 shadow-card transition-colors ' +
  'focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-ink-100/50 disabled:text-ink-500';

function controlBorder(invalid?: boolean): string {
  return invalid
    ? 'border-signal-red/70 focus:border-signal-red focus:ring-signal-red/20'
    : 'border-line-strong hover:border-ink-300 focus:border-brand-500 focus:ring-brand-500/20';
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  invalid?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid, prefix, suffix, className, ...rest },
  ref,
) {
  if (prefix !== undefined || suffix !== undefined) {
    return (
      <div className="relative">
        {prefix !== undefined ? (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex w-8 items-center justify-center text-sm text-ink-500">
            {prefix}
          </span>
        ) : null}
        <input
          ref={ref}
          aria-invalid={invalid || undefined}
          className={cx(
            controlBase,
            controlBorder(invalid),
            'h-10 px-3',
            prefix !== undefined && 'pl-7',
            suffix !== undefined && 'pr-12',
            className,
          )}
          {...rest}
        />
        {suffix !== undefined ? (
          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-xs text-ink-500">
            {suffix}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cx(controlBase, controlBorder(invalid), 'h-10 px-3', className)}
      {...rest}
    />
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ invalid, className, rows = 4, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cx(
        controlBase,
        controlBorder(invalid),
        'resize-y px-3 py-2.5 leading-6',
        className,
      )}
      {...rest}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }
>(function Select({ invalid, className, children, ...rest }, ref) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cx(
        controlBase,
        controlBorder(invalid),
        'h-10 appearance-none px-3 pr-9',
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23777267' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 0.7rem center',
      }}
      {...rest}
    >
      {children}
    </select>
  );
});

export function Field({
  label,
  htmlFor,
  error,
  hint,
  optional,
  children,
  className,
  action,
}: {
  label: ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div className={cx('min-w-0', className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink-800">
          {label}
          {optional ? (
            <span className="ml-1.5 text-xs font-normal text-ink-500">Optional</span>
          ) : null}
        </label>
        {action}
      </div>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs leading-5 text-signal-red" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs leading-5 text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  label,
  description,
  className,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label?: ReactNode;
  description?: ReactNode;
}) {
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-2.5 text-sm text-ink-800',
        rest.disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-line-strong accent-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-1"
        {...rest}
      />
      {label !== undefined || description !== undefined ? (
        <span className="min-w-0 leading-5">
          {label !== undefined ? <span className="font-medium text-ink-800">{label}</span> : null}
          {description !== undefined ? (
            <span className="mt-0.5 block text-xs leading-5 text-ink-500">{description}</span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  dismissible = true,
  icon,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  dismissible?: boolean;
  icon?: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timer);
    };
  }, [open, dismissible, onClose]);

  if (!open) return null;

  const sizes: Record<string, string> = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center sm:p-6">
      <div
        className="fixed inset-0 bg-ink-950/45 backdrop-blur-[2px] animate-fade-in"
        aria-hidden="true"
        onClick={dismissible ? onClose : undefined}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cx(
          'relative z-10 my-auto w-full rounded-2xl border border-line bg-surface shadow-overlay outline-none animate-scale-in',
          sizes[size],
        )}
      >
        <div className="flex items-start gap-3.5 border-b border-line px-5 py-4 sm:px-6 sm:py-5">
          {icon ? <div className="mt-0.5 shrink-0">{icon}</div> : null}
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink-950"
            >
              {title}
            </h2>
            {description ? (
              <div className="mt-1 text-sm leading-6 text-ink-600">{description}</div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!dismissible}
            aria-label="Close dialog"
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-800 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children ? (
          <div className="max-h-[65vh] overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        ) : null}
        {footer ? (
          <div className="flex flex-col-reverse gap-2 border-t border-line bg-canvas/60 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
  confirmDisabled = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'dark';
  loading?: boolean;
  confirmDisabled?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      dismissible={!loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
}

interface ToastApi {
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (tone: ToastTone, title: string, message?: string) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-3), { id, tone, title, message }]);
      const timer = window.setTimeout(() => dismiss(id), tone === 'error' ? 8000 : 5500);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const timer of map.values()) window.clearTimeout(timer);
      map.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, message) => push('success', title, message),
      error: (title, message) => push('error', title, message),
      info: (title, message) => push('info', title, message),
    }),
    [push],
  );

  const styles: Record<ToastTone, { icon: ReactNode; bar: string }> = {
    success: {
      icon: <CheckCircle2 className="h-4 w-4 text-signal-green" aria-hidden="true" />,
      bar: 'bg-signal-green',
    },
    error: {
      icon: <XCircle className="h-4 w-4 text-signal-red" aria-hidden="true" />,
      bar: 'bg-signal-red',
    },
    info: {
      icon: <Info className="h-4 w-4 text-signal-blue" aria-hidden="true" />,
      bar: 'bg-signal-blue',
    },
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-xl border border-line bg-surface p-3.5 pr-9 shadow-overlay animate-fade-up"
          >
            <span
              className={cx('absolute inset-y-0 left-0 w-1', styles[toast.tone].bar)}
              aria-hidden="true"
            />
            <span className="mt-0.5 shrink-0">{styles[toast.tone].icon}</span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-5 text-ink-900">{toast.title}</p>
              {toast.message ? (
                <p className="mt-0.5 break-words text-[13px] leading-5 text-ink-600">
                  {toast.message}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="absolute right-2 top-2.5 flex h-6 w-6 items-center justify-center rounded-md text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>.');
  return context;
}

/* ------------------------------------------------------------------ */
/* Inline notices                                                      */
/* ------------------------------------------------------------------ */

export function Notice({
  tone = 'info',
  title,
  children,
  icon,
  className,
  action,
}: {
  tone?: 'info' | 'warning' | 'error' | 'success' | 'neutral';
  title?: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const tones = {
    info: 'border-[#D5E2F1] bg-[#F3F7FB] text-signal-blue',
    warning: 'border-[#EEDFC2] bg-[#FCF7EC] text-signal-amber',
    error: 'border-[#F0D2CD] bg-[#FCF1EF] text-signal-red',
    success: 'border-[#CBE3D4] bg-[#F2F8F4] text-signal-green',
    neutral: 'border-line bg-canvas/70 text-ink-600',
  } as const;
  const defaultIcons = {
    info: <Info className="h-4 w-4" aria-hidden="true" />,
    warning: <AlertTriangle className="h-4 w-4" aria-hidden="true" />,
    error: <XCircle className="h-4 w-4" aria-hidden="true" />,
    success: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
    neutral: <Info className="h-4 w-4" aria-hidden="true" />,
  } as const;
  return (
    <div
      className={cx(
        'flex items-start gap-3 rounded-xl border px-4 py-3 text-[13px] leading-5',
        tones[tone],
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">{icon ?? defaultIcons[tone]}</span>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold text-ink-900">{title}</p> : null}
        {children ? (
          <div className={cx(title ? 'mt-0.5' : null, 'text-ink-700')}>{children}</div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
