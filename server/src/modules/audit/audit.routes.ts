import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler';
import { badRequest } from '../../lib/http-error';
import { queryAuditLogs } from './audit.service';

function parsePositiveInt(value: unknown, fallback: number, field: string, max?: number): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    throw badRequest('INVALID_QUERY', `${field} must be a positive whole number.`);
  }
  if (max && parsed > max) return max;
  return parsed;
}

export const auditRouter = Router();

auditRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = parsePositiveInt(req.query.page, 1, 'page');
    const pageSize = parsePositiveInt(req.query.pageSize, 25, 'pageSize', 100);
    const action =
      typeof req.query.action === 'string' && req.query.action ? req.query.action : undefined;
    const campaignId =
      typeof req.query.campaignId === 'string' && req.query.campaignId
        ? req.query.campaignId
        : undefined;
    const result = await queryAuditLogs({ action, campaignId, page, pageSize });
    res.status(200).json({ data: result });
  }),
);
