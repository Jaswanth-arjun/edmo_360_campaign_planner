import type { RequestHandler } from 'express';
import { SESSION_COOKIE_NAME, type Role } from '../../../shared/src';
import { asyncHandler } from '../lib/async-handler';
import { forbidden, unauthorized } from '../lib/http-error';
import { authenticateSessionToken } from '../modules/auth/auth.service';

/**
 * Validates the opaque session cookie against the database on every request.
 * The session record is the source of truth, so logout and expiry take effect
 * immediately and roles are always read fresh from the user record.
 */
export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof token !== 'string' || token.length === 0) {
    throw unauthorized('Sign in to continue.');
  }
  const authenticated = await authenticateSessionToken(token);
  if (!authenticated) {
    throw unauthorized('Your session has expired or is no longer valid. Sign in again.');
  }
  req.user = authenticated.user;
  req.session = authenticated.session;
  req.role = authenticated.user.role as Role;
  next();
});

/** Backend-enforced role gate. Hiding UI is never sufficient on its own. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user || !req.session) {
      next(unauthorized('Sign in to continue.'));
      return;
    }
    const role = req.user.role as Role;
    if (!roles.includes(role)) {
      next(
        forbidden(
          'This area is restricted to Marketing accounts. Admissions Advisors cannot access campaign planning, creative assets, launch, or audit data.',
          'ROLE_FORBIDDEN',
        ),
      );
      return;
    }
    next();
  };
}

export const requireMarketing = requireRole('MARKETING');
