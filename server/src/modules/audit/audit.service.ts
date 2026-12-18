import type { Prisma } from '@prisma/client';
import type { AuditAction, AuditLogDto, Paginated, Role } from '../../../../shared/src';
import { AUDIT_ACTIONS } from '../../../../shared/src';
import { badRequest } from '../../lib/http-error';
import { parseJsonColumn } from '../../lib/json';
import type { Db } from '../../lib/prisma';
import { prisma } from '../../lib/prisma';

export interface AuditInput {
  userId: string;
  userRole: Role;
  action: AuditAction;
  campaignId?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  details: string;
  metadata?: Record<string, unknown>;
}

/**
 * Appends an audit record. Audit rows are only ever inserted — there is no
 * update or delete API for them. Callers inside a transaction pass their
 * transaction client so the audit entry commits (or rolls back) with the change.
 */
export async function logAudit(db: Db, input: AuditInput): Promise<void> {
  await db.auditLog.create({
    data: {
      userId: input.userId,
      userRole: input.userRole,
      action: input.action,
      campaignId: input.campaignId ?? null,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      details: input.details,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
    },
  });
}

export const auditInclude = {
  user: { select: { id: true, name: true, role: true } },
  campaign: { select: { id: true, title: true } },
} satisfies Prisma.AuditLogInclude;

type AuditRecord = Prisma.AuditLogGetPayload<{ include: typeof auditInclude }>;

export function toAuditLogDto(log: AuditRecord): AuditLogDto {
  return {
    id: log.id,
    action: log.action as AuditAction,
    user: log.user ? { id: log.user.id, name: log.user.name, role: log.user.role as Role } : null,
    userRole: (log.userRole as Role | null) ?? null,
    campaign: log.campaign ? { id: log.campaign.id, title: log.campaign.title } : null,
    entityType: log.entityType,
    entityId: log.entityId,
    details: log.details,
    metadata: parseJsonColumn<Record<string, unknown> | null>(log.metadataJson, null),
    createdAt: log.createdAt.toISOString(),
  };
}

export interface AuditQueryParams {
  action?: string;
  campaignId?: string;
  page: number;
  pageSize: number;
}

export async function queryAuditLogs(params: AuditQueryParams): Promise<Paginated<AuditLogDto>> {
  if (params.action && !(AUDIT_ACTIONS as readonly string[]).includes(params.action)) {
    throw badRequest('INVALID_ACTION', `Unknown audit action "${params.action}".`);
  }
  const where: Prisma.AuditLogWhereInput = {
    ...(params.action ? { action: params.action } : {}),
    ...(params.campaignId ? { campaignId: params.campaignId } : {}),
  };
  const skip = (params.page - 1) * params.pageSize;
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: auditInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: params.pageSize,
    }),
  ]);
  return {
    items: rows.map(toAuditLogDto),
    total,
    page: params.page,
    pageSize: params.pageSize,
    hasMore: skip + rows.length < total,
  };
}
