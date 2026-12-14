// Adaptem les fonts i els contorns compartits a les convencions de React Native.
import { Platform, StyleSheet, type TextStyle } from 'react-native';
import { typeScale } from './values';

export * from './values';

export const fontFamilies = {
  editorial: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
  functional: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }),
};

export type TypographyScale = Record<keyof typeof typeScale, TextStyle>;

export const typographyV2 = Object.fromEntries(
  Object.entries(typeScale).map(([name, { family, ...style }]) => [
    name, { ...style, fontFamily: fontFamilies[family] },
  ]),
) as TypographyScale;

export const strokeV2 = {
  hairline: StyleSheet.hairlineWidth,
  thin: 1,
  medium: 1.5,
  strong: 2,
} as const;

export type DeviceBreakpoint = 'smallPhone' | 'standardPhone' | 'largePhone' | 'tablet';

export function breakpointForWidth(width: number): DeviceBreakpoint {
  if (width < 360) return 'smallPhone';
  if (width < 414) return 'standardPhone';
  if (width < 720) return 'largePhone';
  return 'tablet';
}
