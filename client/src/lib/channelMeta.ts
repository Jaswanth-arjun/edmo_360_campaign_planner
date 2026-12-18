import {
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MousePointerClick,
  Search,
  type LucideIcon,
} from 'lucide-react';
import type { Channel } from '../../../shared/src';

export interface ChannelMeta {
  icon: LucideIcon;
  /** Icon tile classes (static strings so Tailwind keeps them). */
  tile: string;
  /** Short descriptor used on cards and previews. */
  placement: string;
  /** Fallback cost note if assumptions are unavailable. */
  cprNote: string;
}

export const CHANNEL_META: Record<Channel, ChannelMeta> = {
  META_ADS: {
    icon: Facebook,
    tile: 'bg-signal-blueSoft text-signal-blue',
    placement: 'Facebook & Instagram feed',
    cprNote: '$10 per registration assumption',
  },
  LINKEDIN_ADS: {
    icon: Linkedin,
    tile: 'bg-[#E6F0F7] text-[#0A4F8F]',
    placement: 'LinkedIn sponsored feed',
    cprNote: '$20 per registration assumption',
  },
  GOOGLE_SEARCH_ADS: {
    icon: Search,
    tile: 'bg-signal-greenSoft text-signal-green',
    placement: 'Google search results',
    cprNote: '$12.50 per registration assumption',
  },
  RETARGETING: {
    icon: MousePointerClick,
    tile: 'bg-copper-50 text-copper-600',
    placement: 'Display & social retargeting',
    cprNote: '$8 per registration assumption',
  },
  ORGANIC_SOCIAL: {
    icon: Instagram,
    tile: 'bg-[#F3EEF9] text-[#5B3E8C]',
    placement: 'Owned social channels',
    cprNote: 'No paid budget · organic reach model',
  },
  EMAIL_CAMPAIGN: {
    icon: Mail,
    tile: 'bg-signal-amberSoft text-signal-amber',
    placement: 'Email to opted-in prospects',
    cprNote: '$2 per registration assumption',
  },
};
