const RAW_BASE: string | undefined = import.meta.env.VITE_API_URL;
export const API_BASE = (RAW_BASE && RAW_BASE.trim() ? RAW_BASE.trim() : '/api').replace(
  /\/+$/,
  '',
);

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** Field errors keyed by simple field name (first detail per field). */
  fieldErrors(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const detail of this.details) {
      if (!(detail.path in map)) map[detail.path] = detail.message;
    }
    return map;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export function emitUnauthorized(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('edmo:unauthorized'));
}

/**
 * Single fetch wrapper for the EDMO 360 API. Cookies are sent on every request,
 * the `{ data }` / `{ error }` envelope is unwrapped, and failures throw ApiError.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      cache: 'no-store',
      signal: options.signal,
      headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach the EDMO 360 server. Check your connection and try again.',
    );
  }

  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const body = payload as {
      error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
    } | null;
    const error = new ApiError(
      response.status,
      body?.error?.code ?? 'REQUEST_FAILED',
      body?.error?.message ?? `The request failed (HTTP ${response.status}).`,
      body?.error?.details ?? [],
    );
    if (
      response.status === 401 &&
      !path.startsWith('/auth/login') &&
      !path.startsWith('/auth/me')
    ) {
      emitUnauthorized();
    }
    throw error;
  }

  const body = payload as { data?: T } | null;
  if (body === null || typeof body !== 'object' || !('data' in body)) {
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'The server returned an unexpected response.',
    );
  }
  return body.data as T;
}

export function errorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function getErrorMessage(error: unknown, fallback?: string): string {
  return errorMessage(error, fallback);
}
