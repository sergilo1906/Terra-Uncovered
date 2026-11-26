// Agrupa els colors, les tipografies i l'estil de les pestanyes.
import { Platform, StyleSheet } from 'react-native';

export const palette = {
  background: '#E8DCC2',
  panel: '#F1E7D1',
  border: '#C4B395',
  ink: '#3D3228',
  muted: '#655847',
  moss: '#718064',
  water: '#819EA8',
  rust: '#A33D2D',
  gold: '#C5A46D',
  coal: '#3D3228',
  fog: '#777975',
  error: '#8F2F22',
};

export const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export const typography = StyleSheet.create({
  heading: { color: palette.ink, fontFamily: serif, fontSize: 38, lineHeight: 44, fontWeight: '500' },
  subheading: { color: palette.ink, fontSize: 18, fontWeight: '600' },
  body: { color: palette.muted, fontSize: 15, lineHeight: 22 },
  eyebrow: { color: palette.rust, fontWeight: '700', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' },
  metric: { color: palette.ink, fontFamily: serif, fontSize: 30 },
});

export const atlasTabBar = { backgroundColor: palette.panel, borderTopColor: palette.border };
