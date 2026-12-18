import type { Role } from '../../../shared/src';
import type { Session, User } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      /** Populated by requireAuth after validating the session cookie. */
      user?: Pick<User, 'id' | 'name' | 'email' | 'role' | 'createdAt'>;
      session?: Pick<Session, 'id' | 'expiresAt'>;
      role?: Role;
    }
  }
}

export {};
