import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import type { SessionDto, UserDto } from '../../../../shared/src';
import { SESSION_COOKIE_NAME } from '../../../../shared/src';
import { env } from '../../config/env';
import { AppError, unauthorized } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';

const BCRYPT_ROUNDS = 12;
// A valid bcrypt hash used to equalise timing when an email is unknown.
const DUMMY_HASH = bcrypt.hashSync('edmo-360-dummy-password', BCRYPT_ROUNDS);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function toUserDto(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
}): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserDto['role'],
    createdAt: user.createdAt.toISOString(),
  };
}

export interface AuthResult {
  token: string;
  expiresAt: Date;
}

export async function loginWithCredentials(
  email: string,
  password: string,
): Promise<{ user: UserDto; auth: AuthResult }> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'The email address or password is incorrect.');
  }

  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + env.sessionTtlDays * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { tokenHash: hashToken(token), userId: user.id, expiresAt },
  });

  return { user: toUserDto(user), auth: { token, expiresAt } };
}

export interface AuthenticatedSession {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt: Date;
  };
  session: { id: string; expiresAt: Date };
}

export async function authenticateSessionToken(
  token: string,
): Promise<AuthenticatedSession | null> {
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: { select: { id: true, name: true, email: true, role: true, createdAt: true } },
    },
  });
  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) return null;
  return {
    user: session.user,
    session: { id: session.id, expiresAt: session.expiresAt },
  };
}

export async function revokeSessionToken(token: string): Promise<void> {
  if (!token) return;
  await prisma.session.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

function cookieBaseOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
  } as const;
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE_NAME, token, { ...cookieBaseOptions(), expires: expiresAt });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, cookieBaseOptions());
}

export function toSessionDto(user: UserDto, expiresAt: Date): SessionDto {
  return { user, expiresAt: expiresAt.toISOString() };
}

export function sessionExpiredError(): AppError {
  return unauthorized('Your session has expired or is no longer valid. Sign in again.');
}
