import { Router } from 'express';
import { contentGeneratorService } from '../../container';
import { planningAssumptions } from '../../config/planning';

export const planningRouter = Router();

/**
 * Exposes the planning assumptions currently configured on the server so the
 * UI can show accurate cost-per-registration figures and the disclaimer.
 * Planning assumptions are illustrative, configurable via environment
 * variables, and never represented as actual advertising performance.
 */
planningRouter.get('/assumptions', (_req, res) => {
  res.status(200).json({
    data: {
      assumptions: planningAssumptions,
      generation: contentGeneratorService.providerInfo,
    },
  });
});
