import avatarCobaltKnight from '../assets/images/avatar_cobalt_knight_1797808680511.jpg';
import avatarEmeraldHero from '../assets/images/avatar_emerald_hero_1797808680637.jpg';
import avatarViceDriver from '../assets/images/avatar_vice_driver_1797808681425.jpg';
import bannerCobaltCosmos from '../assets/images/banner_cobalt_cosmos_1797808682137.jpg';
import bannerTempleDawn from '../assets/images/banner_temple_dawn_1797808681152.jpg';
import bannerViceHorizon from '../assets/images/banner_vice_horizon_1797808681763.jpg';
import {
  type ProfilePresetItem,
  SAGA_AVATAR_META,
  SAGA_BANNER_META,
} from './profileGallery';

const AVATAR_ASSET_MAP: Record<string, string> = {
  'saga-cobalt-knight': avatarCobaltKnight,
  'saga-emerald-hero': avatarEmeraldHero,
  'saga-vice-driver': avatarViceDriver,
};

const BANNER_ASSET_MAP: Record<string, string> = {
  'saga-cobalt-cosmos': bannerCobaltCosmos,
  'saga-temple-dawn': bannerTempleDawn,
  'saga-vice-horizon': bannerViceHorizon,
};

export const SAGA_AVATAR_PRESETS: readonly ProfilePresetItem[] = SAGA_AVATAR_META.map(
  (meta) => ({
    id: meta.id,
    label: meta.label,
    saga: meta.saga,
    kind: 'avatar',
    source: 'saga',
    url: AVATAR_ASSET_MAP[meta.id] || '',
  }),
);

export const SAGA_BANNER_PRESETS: readonly ProfilePresetItem[] = SAGA_BANNER_META.map(
  (meta) => ({
    id: meta.id,
    label: meta.label,
    saga: meta.saga,
    kind: 'banner',
    source: 'saga',
    url: BANNER_ASSET_MAP[meta.id] || '',
  }),
);
