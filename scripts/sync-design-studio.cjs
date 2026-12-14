// Generem els tokens del navegador a partir dels mateixos valors que fa servir l'app.
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const {
  brandPalette, lightColors, darkColors, layoutV2, mapPaletteV2, spaceV2, radiusV2, typeScale, motionV2, iconSizesV2, iconStrokeV2,
} = require('../src/design/values.ts');

const aliases = {
  bg: 'bgPrimary', surface: 'surfaceElevated', paper: 'surfaceEditorial', ink: 'textPrimary',
  muted: 'textSecondary', 'control-muted': 'textMuted', 'disabled-ink': 'textDisabled',
  line: 'border', control: 'controlBorder', action: 'actionPrimary', pressed: 'actionPrimaryPressed',
  'action-ink': 'actionPrimaryText', gold: 'accentEditorial', info: 'info', 'info-bg': 'infoBg',
  warning: 'warning', 'warning-bg': 'warningBg', success: 'success', 'success-bg': 'successBg',
  error: 'error', 'error-bg': 'errorBg', selection: 'selection', 'selection-ink': 'selectionText',
  'disabled-bg': 'disabledBg', 'surface-pressed': 'surfacePressed', 'track': 'progressTrack',
  'tabs-bg': 'tabBarBg', scrim: 'scrim',
};

function properties(values, prefix = '', unit = '') {
  return Object.entries(values).map(([name, value]) => '  --' + prefix + name + ': ' + value + unit + ';');
}

function theme(selector, colors, shared = []) {
  const values = Object.entries(aliases).map(([name, key]) => [name, colors[key]]);
  return [selector + ' {', '  color-scheme: ' + colors.mode + ';', ...shared, ...properties(Object.fromEntries(values)), '}'].join('\n');
}

const common = [
  '  --font-editorial: Georgia, serif;',
  '  --font-functional: system-ui, sans-serif;',
  '  --touch: ' + layoutV2.touchMin + 'px;',
  '  --reading-width: ' + layoutV2.maxContentWidth + 'px;',
  '  --photo-ratio: ' + layoutV2.photoRatio + ';',
  '  --memory-ratio: ' + layoutV2.memoryRatio + ';',
  ...properties(brandPalette, 'brand-'),
  ...properties({
    ocean: mapPaletteV2.ocean, fog: mapPaletteV2.unknownFog, footprint: mapPaletteV2.exploredTerrain,
    unlock: mapPaletteV2.unlockedTerritory, memory: mapPaletteV2.historicalMemory, position: mapPaletteV2.livePosition,
    'label-ink': mapPaletteV2.labelInk, 'label-halo': mapPaletteV2.labelHalo,
  }, 'map-'),
  '  --icon-stroke: ' + iconStrokeV2 + ';',
  ...properties(iconSizesV2, 'icon-', 'px'),
  ...properties(spaceV2, 'space-', 'px'),
  ...properties(radiusV2, 'radius-', 'px'),
  ...Object.entries(typeScale).flatMap(([name, scale]) => [
    '  --type-' + name + ': ' + (scale.fontSize / 16) + 'rem;',
    '  --line-' + name + ': ' + (scale.lineHeight / scale.fontSize).toFixed(4) + ';',
    '  --weight-' + name + ': ' + scale.fontWeight + ';',
  ]),
  ...properties(motionV2.duration, 'motion-', 'ms'),
  ...properties({
    standard: 'cubic-bezier(' + motionV2.easing.standard.join(', ') + ')',
    enter: 'cubic-bezier(' + motionV2.easing.enter.join(', ') + ')',
  }, 'ease-'),
];
const contents = [
  '/* Generat amb node --experimental-strip-types scripts/sync-design-studio.cjs. */',
  theme(':root', lightColors, common), theme(':root[data-theme="dark"]', darkColors), '',
].join('\n');
const stylesheet = join(__dirname, '../studio/art/tokens.css');

if (process.argv.includes('--check')) {
  if (readFileSync(stylesheet, 'utf8').replace(/\r\n/g, '\n') !== contents) {
    throw new Error('Actualitza el CSS del tauler amb node --experimental-strip-types scripts/sync-design-studio.cjs');
  }
  console.log('Els tokens de l’estudi coincideixen amb els de l’aplicació.');
} else {
  writeFileSync(stylesheet, contents);
}
