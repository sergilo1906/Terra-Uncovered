// Comprova contrast, escala i preferències sense un dispositiu.
import { contrastRatio, progressFraction, roomyLayout } from '../src/design/accessibility';
import { darkColors, layoutV2, lightColors, typographyV2, type SemanticColors } from '../src/design/tokens';
import { designV2Copy } from '../src/i18n/designV2';
import { studioCopy } from '../studio/copy';

const textPairs: [keyof SemanticColors, keyof SemanticColors][] = [
  ['textPrimary','bgPrimary'], ['textSecondary','bgSecondary'], ['textSecondary','surfaceEditorial'],
  ['textMuted','surfaceElevated'], ['textDisabled','disabledBg'], ['actionPrimaryText','actionPrimary'],
  ['actionPrimaryText','actionPrimaryPressed'], ['actionSecondaryText','actionSecondary'],
  ['actionSecondaryText','actionSecondaryPressed'], ['selectionText','selection'], ['accentEditorial','bgPrimary'],
  ['success','successBg'], ['warning','warningBg'], ['error','errorBg'], ['info','infoBg'],
];
test.each([lightColors, darkColors])('maintains readable text and functional boundaries in the $mode theme', (theme) => {
  for (const [front, back] of textPairs) {
    expect({ pair: front + '/' + back, sufficient: contrastRatio(theme[front], theme[back]) >= 4.5 })
      .toEqual({ pair: front + '/' + back, sufficient: true });
  }
  expect(contrastRatio(theme.controlBorder, theme.surfaceElevated)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(theme.interactive, theme.progressTrack)).toBeGreaterThanOrEqual(3);
});

test('allows scrolling instead of crowding navigation with narrow or large text', () => {
  expect(roomyLayout(320, 1)).toBe(false);
  expect(roomyLayout(414, 1)).toBe(true);
  expect(roomyLayout(414, 2)).toBe(false);
  expect(roomyLayout(768, 2)).toBe(true);
  expect(layoutV2.touchMin).toBe(48);
  for (const type of Object.values(typographyV2)) expect(type.lineHeight).toBeGreaterThan(type.fontSize!);
});

test.each([[NaN, 0], [Infinity, 0], [-4, 0], [0.27, 0.27], [2, 1]])('normalises progress %s to %s', (value, fraction) => {
  expect(progressFraction(value)).toBe(fraction);
});

test('ships the same labels and map states in Spanish and English', () => {
  expect(Object.keys(studioCopy.es)).toEqual(Object.keys(studioCopy.en));
  expect(Object.keys(designV2Copy.es.tabs)).toEqual(Object.keys(designV2Copy.en.tabs));
  expect(studioCopy.es.modes.split('|')).toHaveLength(7);
  expect(studioCopy.en.modes.split('|')).toHaveLength(7);
});
