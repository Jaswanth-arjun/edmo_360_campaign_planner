import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler';
import { getDashboardStats } from './dashboard.service';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const stats = await getDashboardStats();
    res.status(200).json({ data: stats });
  }),
);
