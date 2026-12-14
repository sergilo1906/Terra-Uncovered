// Dibuixos originals de traç fi, reutilitzats amb la tinta de cada superfície.
import { type ColorValue, Image } from 'react-native';
import { palette } from './theme';

const drawings = {
  map: require('../../assets/field-icons/map.png'), journal: require('../../assets/field-icons/journal.png'),
  stats: require('../../assets/field-icons/stats.png'), badge: require('../../assets/field-icons/badge.png'),
  profile: require('../../assets/field-icons/profile.png'), chevron: require('../../assets/field-icons/chevron.png'),
  back: require('../../assets/field-icons/back.png'), gps: require('../../assets/field-icons/gps.png'),
  trail: require('../../assets/field-icons/trail.png'), globe: require('../../assets/field-icons/globe.png'),
  sun: require('../../assets/field-icons/sun.png'), territory: require('../../assets/field-icons/territory.png'),
  shield: require('../../assets/field-icons/shield.png'), empty: require('../../assets/field-icons/empty.png'),
  lock: require('../../assets/field-icons/lock.png'), check: require('../../assets/field-icons/check.png'),
  pin: require('../../assets/field-icons/pin.png'),
};

export type FieldIconName = keyof typeof drawings;

export function FieldIcon({ name, color = palette.ink, size = 21, flip = false, rotation = flip ? 180 : 0 }: {
  name: FieldIconName; color?: ColorValue; size?: number; flip?: boolean; rotation?: number;
}) {
  return <Image source={drawings[name]} accessible={false} resizeMode="contain"
    style={{ width: size, height: size, tintColor: color, transform: [{ rotate: `${rotation}deg` }] }} />;
}
