// Catàleg unificat d'iconografia funcional 2.0, separat de les il·lustracions col·leccionables.
import type { FieldIconName } from '../components/FieldIcon';

export type IconDomain =
  | 'navigation'
  | 'location'
  | 'exploration'
  | 'camera'
  | 'photos'
  | 'memories'
  | 'passport'
  | 'stats'
  | 'settings'
  | 'permissions'
  | 'rewards'
  | 'states';

export type IconNameV2 =
  | 'map'
  | 'explore'
  | 'memories'
  | 'passport'
  | 'profile'
  | 'locate'
  | 'compass'
  | 'layers'
  | 'search'
  | 'camera'
  | 'photo'
  | 'album'
  | 'calendar'
  | 'trail'
  | 'pin'
  | 'territory'
  | 'globe'
  | 'stamp'
  | 'trophy'
  | 'stats'
  | 'settings'
  | 'shield'
  | 'lock'
  | 'check'
  | 'close'
  | 'back'
  | 'chevron'
  | 'plus'
  | 'minus'
  | 'offline'
  | 'warning'
  | 'empty';

export interface IconSpec {
  domain: IconDomain;
  asset: FieldIconName | number;
  strokeWidth: 1.75;
}

// Reutilitzem els pictogrames existents amb coherència semàntica fins al refinament vectorial final sense afegir llibreries.
export const iconCatalogV2: Record<IconNameV2, IconSpec> = {
  map: { domain: 'navigation', asset: 'map', strokeWidth: 1.75 },
  explore: { domain: 'navigation', asset: 'sun', strokeWidth: 1.75 },
  memories: { domain: 'memories', asset: 'journal', strokeWidth: 1.75 },
  passport: { domain: 'passport', asset: 'globe', strokeWidth: 1.75 },
  profile: { domain: 'navigation', asset: 'profile', strokeWidth: 1.75 },
  locate: { domain: 'location', asset: 'gps', strokeWidth: 1.75 },
  compass: { domain: 'exploration', asset: require('../../assets/brand/icons/compass.png'), strokeWidth: 1.75 },
  layers: { domain: 'exploration', asset: require('../../assets/brand/icons/layers.png'), strokeWidth: 1.75 },
  search: { domain: 'exploration', asset: require('../../assets/brand/icons/search.png'), strokeWidth: 1.75 },
  camera: { domain: 'camera', asset: require('../../assets/brand/icons/camera.png'), strokeWidth: 1.75 },
  photo: { domain: 'photos', asset: require('../../assets/brand/icons/photo.png'), strokeWidth: 1.75 },
  album: { domain: 'memories', asset: 'journal', strokeWidth: 1.75 },
  calendar: { domain: 'memories', asset: require('../../assets/brand/icons/calendar.png'), strokeWidth: 1.75 },
  trail: { domain: 'exploration', asset: 'trail', strokeWidth: 1.75 },
  pin: { domain: 'location', asset: 'pin', strokeWidth: 1.75 },
  territory: { domain: 'exploration', asset: 'territory', strokeWidth: 1.75 },
  globe: { domain: 'passport', asset: 'globe', strokeWidth: 1.75 },
  stamp: { domain: 'passport', asset: 'badge', strokeWidth: 1.75 },
  trophy: { domain: 'rewards', asset: 'badge', strokeWidth: 1.75 },
  stats: { domain: 'stats', asset: 'stats', strokeWidth: 1.75 },
  settings: { domain: 'settings', asset: require('../../assets/brand/icons/settings.png'), strokeWidth: 1.75 },
  shield: { domain: 'permissions', asset: 'shield', strokeWidth: 1.75 },
  lock: { domain: 'permissions', asset: 'lock', strokeWidth: 1.75 },
  check: { domain: 'states', asset: 'check', strokeWidth: 1.75 },
  close: { domain: 'states', asset: require('../../assets/brand/icons/close.png'), strokeWidth: 1.75 },
  back: { domain: 'navigation', asset: 'back', strokeWidth: 1.75 },
  chevron: { domain: 'navigation', asset: 'chevron', strokeWidth: 1.75 },
  plus: { domain: 'states', asset: require('../../assets/brand/icons/plus.png'), strokeWidth: 1.75 },
  minus: { domain: 'states', asset: require('../../assets/brand/icons/minus.png'), strokeWidth: 1.75 },
  offline: { domain: 'states', asset: require('../../assets/brand/icons/offline.png'), strokeWidth: 1.75 },
  warning: { domain: 'states', asset: require('../../assets/brand/icons/warning.png'), strokeWidth: 1.75 },
  empty: { domain: 'states', asset: 'empty', strokeWidth: 1.75 },
};

export const iconSizesV2 = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
} as const;
