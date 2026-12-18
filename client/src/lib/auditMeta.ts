import type { AuditAction } from '../../../shared/src';

export function auditTone(action: AuditAction): { dot: string; tile: string } {
  switch (action) {
    case 'CAMPAIGN_LAUNCHED':
    case 'LAUNCH_INITIATED':
      return { dot: 'bg-brand-600', tile: 'bg-brand-50 text-brand-800' };
    case 'ASSET_APPROVAL_BLOCKED':
      return { dot: 'bg-signal-red', tile: 'bg-signal-redSoft text-signal-red' };
    case 'PLAN_APPROVED':
      return { dot: 'bg-signal-blue', tile: 'bg-signal-blueSoft text-signal-blue' };
    case 'ASSET_APPROVED':
      return { dot: 'bg-signal-green', tile: 'bg-signal-greenSoft text-signal-green' };
    case 'ASSET_EDITED':
    case 'ASSET_REGENERATED':
    case 'ASSET_GENERATED':
      return { dot: 'bg-copper-500', tile: 'bg-copper-50 text-copper-700' };
    case 'BRIEF_UPDATED':
    case 'CAMPAIGN_SELECTED':
    case 'CAMPAIGN_DESELECTED':
    case 'BUDGET_UPDATED':
    case 'RECOMMENDATIONS_GENERATED':
      return { dot: 'bg-signal-amber', tile: 'bg-signal-amberSoft text-signal-amber' };
    default:
      return { dot: 'bg-ink-400', tile: 'bg-ink-100 text-ink-700' };
  }
}
