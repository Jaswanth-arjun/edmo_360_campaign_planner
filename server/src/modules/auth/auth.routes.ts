import { Router } from 'express';
import { SESSION_COOKIE_NAME } from '../../../../shared/src';
import { loginSchema } from '../../../../shared/src';
import { env } from '../../config/env';
import { asyncHandler } from '../../lib/async-handler';
import { AppError, badRequest } from '../../lib/http-error';
import { requireAuth } from '../../middleware/auth';
import {
  clearSessionCookie,
  loginWithCredentials,
  revokeSessionToken,
  setSessionCookie,
  toSessionDto,
  toUserDto,
} from './auth.service';

interface AttemptRecord {
  count: number;
  resetAt: number;
}

// Small in-memory brute-force guard. Keyed by IP + email so one account's
// failures do not lock out other users on shared networks.
const loginAttempts = new Map<string, AttemptRecord>();

function pruneAttempts(now: number): void {
  if (loginAttempts.size < 500) return;
  for (const [key, record] of loginAttempts) {
    if (record.resetAt <= now) loginAttempts.delete(key);
  }
}

function assertNotRateLimited(key: string): void {
  const now = Date.now();
  pruneAttempts(now);
  const record = loginAttempts.get(key);
  if (record && record.resetAt > now && record.count >= env.loginRateLimit.maxAttempts) {
    throw new AppError(
      429,
      'TOO_MANY_ATTEMPTS',
      'Too many sign-in attempts. Please wait a few minutes and try again.',
    );
  }
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const existing = loginAttempts.get(key);
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + env.loginRateLimit.windowMs });
    return;
  }
  existing.count += 1;
}

export const authRouter = Router();

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const emailForKey =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rateKey = `${req.ip ?? 'unknown'}|${emailForKey}`;
    assertNotRateLimited(rateKey);

    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw badRequest(
        'VALIDATION_ERROR',
        'Check your email address and password.',
        parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      );
    }

    try {
      const { user, auth } = await loginWithCredentials(parsed.data.email, parsed.data.password);
      loginAttempts.delete(rateKey);
      setSessionCookie(res, auth.token, auth.expiresAt);
      res.status(200).json({ data: toSessionDto(user, auth.expiresAt) });
    } catch (error) {
      if (error instanceof AppError && error.code === 'INVALID_CREDENTIALS') {
        recordFailedAttempt(rateKey);
      }
      throw error;
    }
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof token === 'string' && token.length > 0) {
      await revokeSessionToken(token);
    }
    clearSessionCookie(res);
    res.status(200).json({ data: { success: true } });
  }),
);

authRouter.get('/me', requireAuth, (req, res) => {
  res.status(200).json({
    data: {
      user: toUserDto(req.user!),
      expiresAt: req.session!.expiresAt.toISOString(),
    },
  });
});
