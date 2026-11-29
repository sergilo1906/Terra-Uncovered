// Reuneix la paleta, l'escala tipogràfica i les mesures que comparteix tot el quadern.
import { Platform, StyleSheet } from 'react-native';

export const palette = {
  coal: '#221913', leather: '#30231A', darkRaised: '#392A20', darkBorder: '#71583F',
  cream: '#FBEDD0', onDarkMuted: '#DBC4A2', gold: '#D6AF73',
  background: '#E7D5B4', panel: '#F3E6CA', border: '#BCA27B', ink: '#392A1E', muted: '#624E3B',
  rust: '#91382C', rustPressed: '#762C22', moss: '#455C43', water: '#718E91', fog: '#8D877B', error: '#852A20',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, gutter: 18 } as const;
export const radius = { small: 5, field: 8, panel: 10, sheet: 14 } as const;
export const dimensions = { touch: 48, column: 720, header: 52 } as const;
export const motion = { entrance: 180, sheet: 210, emphasis: 330 } as const;
export const shadow = { float: '0 3px 12px #22191355', sheet: '0 -4px 20px #22191340' } as const;

export const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export const typography = StyleSheet.create({
  heading: { color: palette.cream, fontFamily: serif, fontSize: 36, lineHeight: 43, fontWeight: '600', letterSpacing: -0.6 },
  title: { color: palette.ink, fontFamily: serif, fontSize: 24, lineHeight: 30, fontWeight: '600' },
  subheading: { color: palette.ink, fontFamily: serif, fontSize: 19, lineHeight: 25, fontWeight: '600' },
  body: { color: palette.muted, fontSize: 15, lineHeight: 22 },
  bodyLight: { color: palette.onDarkMuted, fontSize: 15, lineHeight: 22 },
  small: { color: palette.muted, fontSize: 12, lineHeight: 17 },
  eyebrow: { color: palette.rust, fontWeight: '700', fontSize: 11, lineHeight: 16, letterSpacing: 1.3, textTransform: 'uppercase' },
  metadata: { color: palette.gold, fontWeight: '700', fontSize: 11, lineHeight: 16, letterSpacing: 1.25, textTransform: 'uppercase' },
  metric: { color: palette.ink, fontFamily: serif, fontSize: 32, lineHeight: 38, fontVariant: ['tabular-nums'] },
  label: { color: palette.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
});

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
