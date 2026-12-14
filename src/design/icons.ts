// Catàleg unificat d'iconografia funcional 2.0, separat de les il·lustracions col·leccionables.
import type { FieldIconName } from '../components/FieldIcon';
import { iconStrokeV2 } from './values';

export { iconSizesV2 } from './values';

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
  strokeWidth: typeof iconStrokeV2;
}

// Reutilitzem els pictogrames existents amb coherència semàntica fins al refinament vectorial final sense afegir llibreries.
export const iconCatalogV2: Record<IconNameV2, IconSpec> = {
  map: { domain: 'navigation', asset: 'map', strokeWidth: iconStrokeV2 },
  explore: { domain: 'navigation', asset: 'sun', strokeWidth: iconStrokeV2 },
  memories: { domain: 'memories', asset: 'journal', strokeWidth: iconStrokeV2 },
  passport: { domain: 'passport', asset: 'globe', strokeWidth: iconStrokeV2 },
  profile: { domain: 'navigation', asset: 'profile', strokeWidth: iconStrokeV2 },
  locate: { domain: 'location', asset: 'gps', strokeWidth: iconStrokeV2 },
  compass: { domain: 'exploration', asset: require('../../assets/brand/icons/compass.png'), strokeWidth: iconStrokeV2 },
  layers: { domain: 'exploration', asset: require('../../assets/brand/icons/layers.png'), strokeWidth: iconStrokeV2 },
  search: { domain: 'exploration', asset: require('../../assets/brand/icons/search.png'), strokeWidth: iconStrokeV2 },
  camera: { domain: 'camera', asset: require('../../assets/brand/icons/camera.png'), strokeWidth: iconStrokeV2 },
  photo: { domain: 'photos', asset: require('../../assets/brand/icons/photo.png'), strokeWidth: iconStrokeV2 },
  album: { domain: 'memories', asset: 'journal', strokeWidth: iconStrokeV2 },
  calendar: { domain: 'memories', asset: require('../../assets/brand/icons/calendar.png'), strokeWidth: iconStrokeV2 },
  trail: { domain: 'exploration', asset: 'trail', strokeWidth: iconStrokeV2 },
  pin: { domain: 'location', asset: 'pin', strokeWidth: iconStrokeV2 },
  territory: { domain: 'exploration', asset: 'territory', strokeWidth: iconStrokeV2 },
  globe: { domain: 'passport', asset: 'globe', strokeWidth: iconStrokeV2 },
  stamp: { domain: 'passport', asset: 'badge', strokeWidth: iconStrokeV2 },
  trophy: { domain: 'rewards', asset: 'badge', strokeWidth: iconStrokeV2 },
  stats: { domain: 'stats', asset: 'stats', strokeWidth: iconStrokeV2 },
  settings: { domain: 'settings', asset: require('../../assets/brand/icons/settings.png'), strokeWidth: iconStrokeV2 },
  shield: { domain: 'permissions', asset: 'shield', strokeWidth: iconStrokeV2 },
  lock: { domain: 'permissions', asset: 'lock', strokeWidth: iconStrokeV2 },
  check: { domain: 'states', asset: 'check', strokeWidth: iconStrokeV2 },
  close: { domain: 'states', asset: require('../../assets/brand/icons/close.png'), strokeWidth: iconStrokeV2 },
  back: { domain: 'navigation', asset: 'back', strokeWidth: iconStrokeV2 },
  chevron: { domain: 'navigation', asset: 'chevron', strokeWidth: iconStrokeV2 },
  plus: { domain: 'states', asset: require('../../assets/brand/icons/plus.png'), strokeWidth: iconStrokeV2 },
  minus: { domain: 'states', asset: require('../../assets/brand/icons/minus.png'), strokeWidth: iconStrokeV2 },
  offline: { domain: 'states', asset: require('../../assets/brand/icons/offline.png'), strokeWidth: iconStrokeV2 },
  warning: { domain: 'states', asset: require('../../assets/brand/icons/warning.png'), strokeWidth: iconStrokeV2 },
  empty: { domain: 'states', asset: 'empty', strokeWidth: iconStrokeV2 },
};
