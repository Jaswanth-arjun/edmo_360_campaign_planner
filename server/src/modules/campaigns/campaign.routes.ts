import { Router } from 'express';
import { eventBriefSchema } from '../../../../shared/src';
import { asyncHandler } from '../../lib/async-handler';
import { badRequest } from '../../lib/http-error';
import type { Role } from '../../../../shared/src';
import {
  createCampaign,
  getCampaign,
  listCampaigns,
  updateCampaignBrief,
} from './campaign.service';
import {
  approvePlan,
  generateRecommendations,
  updateRecommendations,
} from '../recommendations/recommendation.service';
import { assetService } from '../../container';
import { launchCampaign } from '../launch/launch.service';
import { submitRegistration } from '../registrations/registration.service';

function actingUser(req: Express.Request) {
  return { id: req.user!.id, role: req.user!.role as Role };
}

function parseBriefBody(body: unknown) {
  const parsed = eventBriefSchema.safeParse(body);
  if (!parsed.success) {
    throw badRequest(
      'VALIDATION_ERROR',
      'Please check the highlighted fields and try again.',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'body',
        message: issue.message,
      })),
    );
  }
  return parsed.data;
}

export const campaignRouter = Router();

campaignRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const campaigns = await listCampaigns();
    res.status(200).json({ data: campaigns });
  }),
);

campaignRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = parseBriefBody(req.body);
    const campaign = await createCampaign(actingUser(req), input);
    res.status(201).json({ data: campaign });
  }),
);

campaignRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const campaign = await getCampaign(req.params.id);
    res.status(200).json({ data: campaign });
  }),
);

campaignRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const input = parseBriefBody(req.body);
    const campaign = await updateCampaignBrief(actingUser(req), req.params.id, input);
    res.status(200).json({ data: campaign });
  }),
);

campaignRouter.post(
  '/:id/recommendations',
  asyncHandler(async (req, res) => {
    const campaign = await generateRecommendations(actingUser(req), req.params.id);
    res.status(201).json({ data: campaign });
  }),
);

campaignRouter.put(
  '/:id/recommendations',
  asyncHandler(async (req, res) => {
    const campaign = await updateRecommendations(actingUser(req), req.params.id, req.body);
    res.status(200).json({ data: campaign });
  }),
);

campaignRouter.post(
  '/:id/approve-plan',
  asyncHandler(async (req, res) => {
    const campaign = await approvePlan(actingUser(req), req.params.id);
    res.status(200).json({ data: campaign });
  }),
);

campaignRouter.get(
  '/:id/assets',
  asyncHandler(async (req, res) => {
    const assets = await assetService.listCampaignAssets(req.params.id);
    res.status(200).json({ data: assets });
  }),
);

campaignRouter.post(
  '/:id/assets/generate',
  asyncHandler(async (req, res) => {
    const campaign = await assetService.generateAssets(actingUser(req), req.params.id);
    res.status(201).json({ data: campaign });
  }),
);

campaignRouter.post(
  '/:id/launch',
  asyncHandler(async (req, res) => {
    const campaign = await launchCampaign(actingUser(req), req.params.id);
    res.status(200).json({ data: campaign });
  }),
);

campaignRouter.post(
  '/:id/registrations',
  asyncHandler(async (req, res) => {
    const result = await submitRegistration(req.params.id, req.body);
    res.status(201).json({ data: result });
  }),
);
