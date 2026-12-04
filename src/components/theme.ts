// Reuneix la paleta, l'escala tipogràfica i les mesures que comparteix tot el quadern.
import { Platform, StyleSheet } from 'react-native';

export const palette = {
  coal: '#241E18', leather: '#342B22', darkRaised: '#40362A', darkBorder: '#76634C',
  cream: '#F1E5CE', onDarkMuted: '#C9BBA2', gold: '#BEA36C', olive: '#AAB79B',
  background: '#E8D7B3', panel: '#F0E3C9', border: '#A58B67', ink: '#33291F', muted: '#5C4937',
  rust: '#913C2D', rustPressed: '#762C22', moss: '#455C43', water: '#718E91', fog: '#89837A', error: '#852A20',
  controlBorder: '#846B49', focus: '#765630', pressedPaper: '#E1CBA3', disabledPaper: '#E0D3BA', disabledInk: '#62513D',
  disabledDark: '#443A30', warning: '#6A4A23', information: '#365B60', pending: '#594835',
  pauseLight: '#CC7561', scrim: '#241E1877', privacyScrim: '#16110DD6', insetBrass: '#E8D7B3AA', chartBar: '#80613D',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30, gutter: 20 } as const;
export const radius = { small: 4, field: 6, panel: 8, sheet: 14, stamp: 10 } as const;
export const dimensions = { touch: 48, column: 720, header: 52 } as const;
export const motion = { sheet: 210, emphasis: 330 } as const;
export const shadow = { float: '0 3px 12px #22191355', sheet: '0 -4px 20px #22191340' } as const;

export const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export const typography = StyleSheet.create({
  heading: { color: palette.cream, fontFamily: serif, fontSize: 34, lineHeight: 41, fontWeight: '600', letterSpacing: -0.6 },
  wordmark: { color: palette.cream, fontFamily: serif, fontSize: 22, lineHeight: 28, fontWeight: '600' },
  recordTitle: { color: palette.ink, fontFamily: serif, fontSize: 30, lineHeight: 37, fontWeight: '600' },
  title: { color: palette.ink, fontFamily: serif, fontSize: 24, lineHeight: 30, fontWeight: '600' },
  subheading: { color: palette.ink, fontFamily: serif, fontSize: 19, lineHeight: 25, fontWeight: '600' },
  body: { color: palette.muted, fontSize: 15, lineHeight: 22 },
  bodyLight: { color: palette.onDarkMuted, fontSize: 15, lineHeight: 22 },
  small: { color: palette.muted, fontSize: 13, lineHeight: 18 },
  eyebrow: { color: palette.rust, fontWeight: '700', fontSize: 12, lineHeight: 17, letterSpacing: 0.75 },
  metadata: { color: palette.onDarkMuted, fontWeight: '600', fontSize: 12, lineHeight: 17, letterSpacing: 0.5 },
  metric: { color: palette.ink, fontFamily: serif, fontSize: 32, lineHeight: 38, fontVariant: ['tabular-nums'] },
  label: { color: palette.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
});

// Un valor desconegut no és un percentatge real ni una amplada vàlida.
export function progressPercent(value: number): number | undefined {
  if (!Number.isFinite(value)) return;
  return value >= 1 ? 100 : Math.min(99, Math.round(Math.max(0, value) * 100));
}

export const atlasTabBar = { backgroundColor: palette.coal, borderTopColor: palette.darkBorder };

export const foundation = StyleSheet.create({
  column: { width: '100%', alignSelf: 'center', maxWidth: dimensions.column },
  pageContent: { paddingHorizontal: space.gutter, paddingBottom: space.xxl, gap: space.lg },
  paper: { backgroundColor: palette.panel, borderColor: palette.border, borderWidth: 1, borderRadius: radius.panel },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.border },
  darkRule: { height: StyleSheet.hairlineWidth, backgroundColor: palette.darkBorder },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.54 },
});
