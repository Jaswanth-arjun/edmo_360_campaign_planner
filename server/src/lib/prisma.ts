import { PrismaClient, type Prisma } from '@prisma/client';
import { env } from '../config/env';

const globalForPrisma = globalThis as unknown as { edmoPrisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.edmoPrisma ??
  new PrismaClient({
    log: env.isProduction ? ['error'] : ['error', 'warn'],
  });

if (!env.isProduction) {
  globalForPrisma.edmoPrisma = prisma;
}

export type Db = PrismaClient | Prisma.TransactionClient;
