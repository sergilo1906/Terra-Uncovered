// Reuneix les tintes del mapa i els recursos originals de l'atles.
import { mapPaletteV2 as colors } from '../design/tokens';

export const atlas = {
  paper: colors.exploredTerrain, light: colors.exploredTerrainBright, shade: colors.unlockedTerritory,
  relief: colors.mountain, ink: colors.labelInk, road: colors.roadSecondary, trail: colors.trail,
  building: colors.building, green: colors.forest, water: colors.ocean, lake: colors.lake,
  fog: colors.unknownFog, fogDeep: colors.unknownFogDeep,
  red: colors.livePosition, waterInk: colors.oceanEdge, frontier: colors.frontierDisputed,
  reward: colors.unlockedTerritory, gold: colors.unlockedBorder,
};

export const atlasCompass = require('../../assets/atlas-symbols/compass.png');
export const atlasTarget = require('../../assets/atlas-symbols/target.png');

export const atlasImages = {
  'atlas-reward-hatch': require('../../assets/atlas-symbols/reward-hatch.png'),
  'atlas-paper': require('../../assets/atlas-print-grain.png'),
  'atlas-marker': require('../../assets/atlas-symbols/marker.png'),
  'atlas-favorite': require('../../assets/atlas-symbols/favorite.png'),
  'atlas-location': require('../../assets/atlas-symbols/location.png'),
  'atlas-course': require('../../assets/atlas-course.png'),
  'atlas-summit': require('../../assets/atlas-symbols/summit.png'),
  'atlas-interest': require('../../assets/atlas-symbols/interest.png'),
};
