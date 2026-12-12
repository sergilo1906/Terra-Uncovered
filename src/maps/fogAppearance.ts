// La tinta només representa la geometria que rep. No afegeix àrea al registre d'exploració.
import type { FillLayerSpecification, LineLayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { atlas } from './atlasPalette';
import { atlasZoom } from './atlasScales';

export const fogGrain = 0.14;
export const rewardWash = 0.7;
export const fogBody: FillLayerSpecification['paint'] = {
  'fill-color': atlas.fog, 'fill-opacity': 1, 'fill-antialias': false,
};
export const rewardHatch: FillLayerSpecification['paint'] = {
  'fill-pattern': 'atlas-reward-hatch', 'fill-antialias': false,
  'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.17, 7, 0.26, 13, 0.34],
};
export const fogFeather: LineLayerSpecification['paint'] = {
  'line-color': atlas.fog, 'line-opacity': 0.76,
  'line-width': ['interpolate', ['linear'], ['zoom'], 10.5, 0, atlasZoom.local, 3.2, 16, 14, 20, 27],
  'line-blur': ['interpolate', ['linear'], ['zoom'], 10.5, 0, atlasZoom.local, 1.7, 16, 7, 20, 13],
};
