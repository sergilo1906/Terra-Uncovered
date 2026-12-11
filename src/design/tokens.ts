// Tokens oficials del Sistema de Disseny 2.0: cromatisme, tipografia dual, espaiats i moviment.
import { Platform, StyleSheet, type TextStyle } from 'react-native';

export const brandPalette = {
  charcoal: '#211C17',
  leather: '#342B22',
  parchment: '#EDE2CB',
  ivory: '#F8F3E9',
  oldGold: '#B89A61',
  olive: '#66765C',
  ocean: '#78939B',
  terracotta: '#963F32',
} as const;

export interface SemanticColors {
  mode: 'light' | 'dark';
  bgPrimary: string;
  bgSecondary: string;
  surfaceElevated: string;
  surfaceEditorial: string;
  surfacePressed: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textDisabled: string;
  textOnAccent: string;
  border: string;
  controlBorder: string;
  divider: string;
  accent: string;
  accentEditorial: string;
  actionPrimary: string;
  actionPrimaryPressed: string;
  actionPrimaryText: string;
  actionSecondary: string;
  actionSecondaryPressed: string;
  actionSecondaryText: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  error: string;
  errorBg: string;
  info: string;
  infoBg: string;
  selection: string;
  selectionText: string;
  interactive: string;
  disabledBg: string;
  progressTrack: string;
  scrim: string;
  privacyScrim: string;
  tabBarBg: string;
  tabBarBorder: string;
}

export const lightColors: SemanticColors = {
  mode: 'light',
  bgPrimary: brandPalette.ivory,
  bgSecondary: brandPalette.parchment,
  surfaceElevated: '#FFFDF8',
  surfaceEditorial: brandPalette.parchment,
  surfacePressed: '#E3D5B7',
  textPrimary: brandPalette.charcoal,
  textSecondary: '#594A3B',
  textMuted: '#665646',
  textDisabled: '#6C5E4F',
  textOnAccent: brandPalette.ivory,
  border: '#D5C6A9',
  controlBorder: '#8A7254',
  divider: '#E2D6BE',
  accent: brandPalette.terracotta,
  // Sobre fons clar usem una versió enfosquida de l'or antic per garantir >= 4,5:1 en text.
  accentEditorial: '#785B26',
  actionPrimary: brandPalette.terracotta,
  actionPrimaryPressed: '#7A3126',
  actionPrimaryText: brandPalette.ivory,
  actionSecondary: brandPalette.parchment,
  actionSecondaryPressed: '#DFCFAF',
  actionSecondaryText: brandPalette.charcoal,
  // Derivat accessible d'oliva (#455C43 -> 6,63:1 sobre marfil).
  success: '#455C43',
  successBg: '#E6ECE2',
  warning: '#704917',
  warningBg: '#F5EBD7',
  error: '#85251D',
  errorBg: '#F7E3DF',
  // Derivat accessible d'oceà (#2F5054 -> 7,32:1 sobre fons informatiu).
  info: '#2F5054',
  infoBg: '#E4ECEE',
  selection: brandPalette.charcoal,
  selectionText: brandPalette.ivory,
  interactive: brandPalette.terracotta,
  disabledBg: '#E6DEC9',
  progressTrack: '#DFD3BD',
  scrim: '#211C177A',
  privacyScrim: '#16110DD9',
  tabBarBg: '#FBF7EF',
  tabBarBorder: '#D5C6A9',
};

export const darkColors: SemanticColors = {
  mode: 'dark',
  bgPrimary: brandPalette.charcoal,
  bgSecondary: '#2A221B',
  surfaceElevated: brandPalette.leather,
  surfaceEditorial: '#2E261E',
  surfacePressed: '#45392E',
  textPrimary: brandPalette.ivory,
  textSecondary: '#D8CBB4',
  textMuted: '#B5A68E',
  textDisabled: '#AC9E88',
  textOnAccent: brandPalette.ivory,
  border: '#4D4033',
  controlBorder: '#8E795F',
  divider: '#3B3127',
  accent: brandPalette.oldGold,
  accentEditorial: brandPalette.oldGold,
  actionPrimary: '#9E4537',
  actionPrimaryPressed: '#8B3A2E',
  actionPrimaryText: brandPalette.ivory,
  actionSecondary: '#3E342A',
  actionSecondaryPressed: '#4E4236',
  actionSecondaryText: brandPalette.ivory,
  success: '#9DB091',
  successBg: '#2A3427',
  warning: '#D6AF6E',
  warningBg: '#382D1F',
  error: '#E58A7E',
  errorBg: '#3D2421',
  info: '#8CAAB3',
  infoBg: '#253236',
  selection: brandPalette.parchment,
  selectionText: brandPalette.charcoal,
  interactive: brandPalette.oldGold,
  disabledBg: '#3D3329',
  progressTrack: '#504236',
  scrim: '#120E0BA6',
  privacyScrim: '#0C0907EB',
  tabBarBg: '#26201A',
  tabBarBorder: '#4D4033',
};

// Paleta cartogràfica separada dels tokens de UI per conservar la personalitat d'atles en Fase 38.
export const mapPaletteV2 = {
  ocean: brandPalette.ocean,
  oceanDeep: '#5C767E',
  oceanEdge: '#486066',
  river: '#648189',
  lake: '#859FA6',
  forest: brandPalette.olive,
  grass: '#9CA68A',
  mountain: '#9A8465',
  reliefShadow: '#634E39',
  reliefHighlight: brandPalette.ivory,
  roadMajor: '#745338',
  roadMajorCore: '#EAD1A3',
  roadSecondary: '#8B7352',
  roadLocal: '#A38B66',
  trail: '#9B835E',
  building: '#B9A688',
  buildingEdge: '#8A7559',
  frontierOfficial: '#3D3328',
  frontierDisputed: '#7A6855',
  frontierZone: '#8E5B3A',
  labelInk: '#2D241C',
  labelHalo: '#F4ECDC',
  unknownFog: '#837B70',
  unknownFogDeep: '#6B645B',
  unknownFogHighlight: '#9A9185',
  exploredTerrain: brandPalette.parchment,
  exploredTerrainBright: brandPalette.ivory,
  unlockedTerritory: '#CBB896',
  unlockedBorder: brandPalette.oldGold,
  historicalMemory: '#547078',
  livePosition: brandPalette.terracotta,
  livePositionRing: brandPalette.ivory,
  accuracyHalo: '#963F3226',
} as const;

export const fontFamilies = {
  editorial: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }),
  functional: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }),
};

export interface TypographyScale {
  display: TextStyle;
  titlePrimary: TextStyle;
  titleSecondary: TextStyle;
  heading: TextStyle;
  subheading: TextStyle;
  body: TextStyle;
  bodySecondary: TextStyle;
  label: TextStyle;
  numeric: TextStyle;
  cartographic: TextStyle;
}

export const typographyV2: TypographyScale = {
  display: { fontFamily: fontFamilies.editorial, fontSize: 34, lineHeight: 40, fontWeight: '600', letterSpacing: -0.6 },
  titlePrimary: { fontFamily: fontFamilies.editorial, fontSize: 28, lineHeight: 34, fontWeight: '600', letterSpacing: -0.4 },
  titleSecondary: { fontFamily: fontFamilies.editorial, fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.2 },
  heading: { fontFamily: fontFamilies.functional, fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.1 },
  subheading: { fontFamily: fontFamilies.functional, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontFamily: fontFamilies.functional, fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodySecondary: { fontFamily: fontFamilies.functional, fontSize: 13, lineHeight: 19, fontWeight: '400' },
  label: { fontFamily: fontFamilies.functional, fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.5 },
  numeric: { fontFamily: fontFamilies.editorial, fontSize: 30, lineHeight: 36, fontWeight: '600', fontVariant: ['tabular-nums'] },
  cartographic: { fontFamily: fontFamilies.editorial, fontSize: 13, lineHeight: 17, fontWeight: '600', letterSpacing: 0.9 },
};

export const spaceV2 = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  gutter: 20,
} as const;

export const radiusV2 = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  sheet: 22,
  pill: 999,
} as const;

export const strokeV2 = {
  hairline: StyleSheet.hairlineWidth,
  thin: 1,
  medium: 1.5,
  strong: 2,
} as const;

export const elevationV2 = {
  none: undefined,
  card: '0 2px 10px #211C1718',
  float: '0 6px 18px #211C172E',
  sheet: '0 -6px 24px #211C1733',
} as const;

export const layoutV2 = {
  touchMin: 48,
  controlHeight: 48,
  compactHeight: 48,
  maxContentWidth: 680,
  maxTabletWidth: 920,
  iconTextGap: 8,
} as const;

export const motionV2 = {
  duration: {
    instant: 0,
    tap: 120,
    fast: 160,
    standard: 220,
    sheet: 280,
    reveal: 680,
    celebration: 1100,
  },
  easing: { standard: [0.2, 0, 0, 1], enter: [0.16, 1, 0.3, 1] } as const,
  scale: {
    pressed: 0.97,
    stampEnter: 0.92,
  },
  opacity: {
    pressed: 0.82,
    disabled: 0.55,
  },
  translate: {
    sheet: 16,
    toast: 10,
  },
  haptics: {
    tap: 'light',
    discovery: 'medium',
    milestone: 'success',
    warning: 'warning',
  } as const,
} as const;

export type DeviceBreakpoint = 'smallPhone' | 'standardPhone' | 'largePhone' | 'tablet';

export function breakpointForWidth(width: number): DeviceBreakpoint {
  if (width < 360) return 'smallPhone';
  if (width < 414) return 'standardPhone';
  if (width < 720) return 'largePhone';
  return 'tablet';
}
