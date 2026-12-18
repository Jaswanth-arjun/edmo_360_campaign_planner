import { Router } from 'express';
import type { Role } from '../../../../shared/src';
import { updateAssetSchema } from '../../../../shared/src';
import { assetService } from '../../container';
import { asyncHandler } from '../../lib/async-handler';
import { badRequest } from '../../lib/http-error';

function actingUser(req: Express.Request) {
  return { id: req.user!.id, role: req.user!.role as Role };
}

export const assetRouter = Router();

assetRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const assets = await assetService.listStudioAssets(status);
    res.status(200).json({ data: assets });
  }),
);

assetRouter.get(
  '/:assetId',
  asyncHandler(async (req, res) => {
    const asset = await assetService.getAsset(req.params.assetId);
    res.status(200).json({ data: asset });
  }),
);

assetRouter.get(
  '/:assetId/versions',
  asyncHandler(async (req, res) => {
    const versions = await assetService.listAssetVersions(req.params.assetId);
    res.status(200).json({ data: versions });
  }),
);

assetRouter.put(
  '/:assetId',
  asyncHandler(async (req, res) => {
    const parsed = updateAssetSchema.safeParse(req.body);
    if (!parsed.success) {
      throw badRequest(
        'VALIDATION_ERROR',
        'The asset update is not valid.',
        parsed.error.issues.map((issue) => ({
          path: issue.path.join('.') || 'body',
          message: issue.message,
        })),
      );
    }
    const asset = await assetService.updateAsset(actingUser(req), req.params.assetId, parsed.data);
    res.status(200).json({ data: asset });
  }),
);

assetRouter.post(
  '/:assetId/regenerate',
  asyncHandler(async (req, res) => {
    const asset = await assetService.regenerateAsset(actingUser(req), req.params.assetId);
    res.status(200).json({ data: asset });
  }),
);

assetRouter.post(
  '/:assetId/validate',
  asyncHandler(async (req, res) => {
    const asset = await assetService.validateAsset(req.params.assetId);
    res.status(200).json({ data: asset });
  }),
);

assetRouter.post(
  '/:assetId/approve',
  asyncHandler(async (req, res) => {
    const asset = await assetService.approveAsset(actingUser(req), req.params.assetId);
    res.status(200).json({ data: asset });
  }),
);
