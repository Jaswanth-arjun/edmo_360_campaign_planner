const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const usdCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats integer cents. Whole-dollar amounts drop the `.00` unless `alwaysCents`. */
export function formatCurrency(cents: number, alwaysCents = false): string {
  if (!Number.isFinite(cents)) return '—';
  const formatter = alwaysCents || cents % 100 !== 0 ? usdCents : usdWhole;
  return formatter.format(cents / 100);
}

/** Compact currency for large headline numbers, e.g. `$4,000` or `$1.2M`. */
export function formatCompactCurrency(cents: number): string {
  const dollars = cents / 100;
  if (Math.abs(dollars) >= 1_000_000) {
    return `$${(dollars / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 1 })}M`;
  }
  return formatCurrency(cents);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

/** Parses a dollar input ("1250.50") into integer cents; returns null when invalid. */
export function parseDollarInput(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, '');
  if (cleaned === '' || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100);
}

/** Cents to a plain dollar string suitable for a controlled input. */
export function centsToDollarInput(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
}

function dateFromIsoDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** "2027-02-18" -> "Thu, Feb 18, 2027" (timezone-free, formatted in UTC). */
export function formatEventDate(date: string, opts: { weekday?: boolean } = {}): string {
  const parsed = dateFromIsoDate(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-US', {
    weekday: opts.weekday === false ? undefined : 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function formatEventDateLong(date: string): string {
  const parsed = dateFromIsoDate(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

/** "18:00" -> "6:00 PM" */
export function formatEventTime(time: string): string {
  const [hourText, minuteText] = time.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time;
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`;
}

/** ISO timestamp -> "Dec 18, 2026, 2:41 PM" */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

/** ISO timestamp -> "Dec 18, 2026" */
export function formatDateOnly(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

/** ISO timestamp -> "just now", "4m ago", "3h ago", "2d ago", or a short date. */
export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso).getTime();
  if (Number.isNaN(parsed)) return '—';
  const diffSeconds = Math.round((Date.now() - parsed) / 1000);
  if (diffSeconds < 45) return 'just now';
  if (diffSeconds < 3600) return `${Math.max(1, Math.round(diffSeconds / 60))}m ago`;
  if (diffSeconds < 86_400) return `${Math.round(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 7 * 86_400) return `${Math.round(diffSeconds / 86_400)}d ago`;
  return formatDateOnly(iso);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Timestamp for "last updated" strings, e.g. "Updated 4m ago". */
export function updatedLabel(iso: string | null | undefined): string {
  if (!iso) return '';
  return `Updated ${relativeTime(iso)}`;
}

/** Today's date as YYYY-MM-DD in UTC (matches server-side brief validation). */
export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Adds days to today's UTC date and returns YYYY-MM-DD. */
export function isoDateFromNow(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/** True when a `YYYY-MM-DD` string is a real calendar date. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** Truncates long strings for table previews. */
export function truncate(value: string, max = 120): string {
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
