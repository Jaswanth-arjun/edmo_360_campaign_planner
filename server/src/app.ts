import './config/env';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { asyncHandler } from './lib/async-handler';
import { apiNotFoundHandler, errorHandler } from './middleware/error';
import { requireAuth, requireMarketing } from './middleware/auth';
import { authRouter } from './modules/auth/auth.routes';
import { campaignRouter } from './modules/campaigns/campaign.routes';
import { assetRouter } from './modules/assets/asset.routes';
import { auditRouter } from './modules/audit/audit.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { planningRouter } from './modules/planning/planning.routes';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Required for correct client IPs and secure cookies behind a reverse proxy.
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // When Express serves the built SPA, keep the default CSP. The API-only
      // deployment returns JSON, so CSP is unnecessary there.
      contentSecurityPolicy: env.serveClient ? undefined : false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        // Reject without CORS headers; the browser blocks the cross-origin read.
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '250kb' }));
  app.use(cookieParser());

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        data: {
          status: 'ok',
          database: 'ok',
          uptimeSeconds: Math.round(process.uptime()),
          timestamp: new Date().toISOString(),
        },
      });
    }),
  );

  app.use('/api/auth', authRouter);

  // Every business endpoint is protected by both authentication and the
  // Marketing role. Admissions Advisors receive 403 from the API itself.
  app.use('/api/dashboard', requireAuth, requireMarketing, dashboardRouter);
  app.use('/api/campaigns', requireAuth, requireMarketing, campaignRouter);
  app.use('/api/assets', requireAuth, requireMarketing, assetRouter);
  app.use('/api/audit-logs', requireAuth, requireMarketing, auditRouter);
  app.use('/api/planning', requireAuth, requireMarketing, planningRouter);

  app.use('/api', apiNotFoundHandler);

  if (env.serveClient) {
    const clientDist = env.clientDistPath;
    const indexHtml = path.join(clientDist, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(clientDist, { index: false }));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) {
          next();
          return;
        }
        res.sendFile(indexHtml);
      });
    } else if (!env.isTest) {
      console.warn(
        `[api] SERVE_CLIENT is enabled but ${indexHtml} does not exist. Build the client first.`,
      );
    }
  }

  app.get('/', (_req, res) => {
    if (env.serveClient) return;
    res.status(200).json({
      data: {
        service: 'EDMO 360 — Campaign Planner API',
        health: '/api/health',
        webApp:
          'Run the client dev server (npm run dev) or enable SERVE_CLIENT for single-origin hosting.',
      },
    });
  });

  app.use(errorHandler);
  return app;
}
