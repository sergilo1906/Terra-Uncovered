// Dibuixa les capes de relleu, aigua i camins del mapa vectorial.
import type { ExpressionSpecification, FilterSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { mapPaletteV2 } from '../design/tokens';
import { atlas } from './atlasPalette';
import { atlasZoom } from './atlasScales';

const major = ['motorway', 'trunk', 'primary'];
const regional = ['secondary', 'tertiary'];
const local = ['minor', 'service'];
const round = { 'line-join': 'round', 'line-cap': 'round' } as const;

// Cada tipus de via apareix quan la seva amplada es pot llegir sense saturar el mapa.
function roads(source: string): LayerSpecification[] {
  const groups = [
    { id: 'main', classes: major, minzoom: 5, sizes: [[5, 0.62], [10, 1.62], [14, 3.9], [18, 13.2]] },
    { id: 'regional', classes: regional, minzoom: atlasZoom.regional, sizes: [[7, 0.56], [12, 1.55], [15, 3.5], [18, 9]] },
    { id: 'local', classes: local, minzoom: atlasZoom.local, sizes: [[12.5, 0.58], [14, 1.6], [16, 3.8], [19, 10.5]] },
  ];
  return groups.flatMap(({ id, classes, minzoom, sizes }): LayerSpecification[] => {
    const width: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], ...sizes.flat()];
    const inset: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], ...sizes.flatMap(([zoom, size]) => [zoom, size * 0.63])];
    const filter: FilterSpecification = ['in', ['get', 'class'], ['literal', classes]];
    const mainInk: ExpressionSpecification = ['match', ['get', 'class'], 'motorway', '#69482F', 'trunk', '#755538', '#846648'];
    return [
      { id: `atlas-roads-${id}`, type: 'line', source, 'source-layer': 'transportation', minzoom, filter, layout: round,
        paint: { 'line-color': id === 'main' ? mainInk : atlas.road, 'line-width': width,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], minzoom, 0.48, minzoom + 1, 0.93] } },
      { id: `atlas-road-paper-${id}`, type: 'line', source, 'source-layer': 'transportation', minzoom: minzoom + 2, filter, layout: round,
        paint: { 'line-color': id === 'main' ? ['match', ['get', 'class'], 'motorway', '#E4BD86', 'trunk', '#E8CCA0', '#EBD7B0'] : atlas.light,
          'line-width': inset,
          'line-opacity': ['interpolate', ['linear'], ['zoom'], minzoom + 2, 0, minzoom + 4, 0.94] } },
    ];
  });
}

export function atlasGround(source: string): LayerSpecification[] {
  return [
    { id: 'atlas-landcover', type: 'fill', source, 'source-layer': 'landcover', minzoom: 5, paint: {
      'fill-color': ['match', ['get', 'class'], 'wood', atlas.green, 'grass', '#ABA78B', 'farmland', '#C3B391',
        'ice', '#E7E0D1', 'sand', '#D4BC94', '#BCB195'], 'fill-opacity': 0.59,
    } },
    { id: 'atlas-landuse', type: 'fill', source, 'source-layer': 'landuse', minzoom: 11, paint: {
      'fill-color': ['match', ['get', 'class'], ['residential', 'suburb'], '#D6BE99', '#CDB28D'], 'fill-opacity': 0.46,
    } },
    { id: 'atlas-parks', type: 'fill', source, 'source-layer': 'park', minzoom: 8.5, paint: {
      'fill-color': atlas.green, 'fill-opacity': 0.54, 'fill-outline-color': '#828369',
    } },
    { id: 'atlas-water', type: 'fill', source, 'source-layer': 'water', minzoom: 5,
      paint: { 'fill-color': ['match', ['get', 'class'], 'ocean', atlas.water, atlas.lake] } },
  ];
}

// Un únic ombrejat real dona context fins i tot sota la boira; s'esvaeix abans del detall de carrer.
export const atlasRelief: LayerSpecification = {
  id: 'atlas-relief', type: 'hillshade', source: 'relief', minzoom: atlasZoom.national, maxzoom: 15,
  paint: {
    'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 3.5, 0, 7, 0.16, 9.5, 0.21, 12.5, 0.10, 15, 0],
    'hillshade-illumination-anchor': 'map', 'hillshade-illumination-direction': 315,
    'hillshade-shadow-color': mapPaletteV2.reliefShadow, 'hillshade-highlight-color': mapPaletteV2.reliefHighlight,
    'hillshade-accent-color': atlas.relief,
  },
};

export function atlasInk(source: string): LayerSpecification[] {
  return [
    { id: 'atlas-water-edges', type: 'line', source, 'source-layer': 'water', minzoom: 5.4,
      filter: ['!=', ['get', 'class'], 'ocean'], paint: {
        'line-color': atlas.waterInk, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.42, 15, 0.9], 'line-opacity': 0.58,
      } },
    { id: 'atlas-rivers', type: 'line', source, 'source-layer': 'waterway', minzoom: 7,
      filter: ['in', ['get', 'class'], ['literal', ['river', 'canal']]], paint: {
        'line-color': '#637B7B', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.48, 13, 1.42, 18, 4.2],
      } },
    { id: 'atlas-streams', type: 'line', source, 'source-layer': 'waterway', minzoom: 11.5,
      filter: ['in', ['get', 'class'], ['literal', ['stream', 'drain', 'ditch']]], paint: {
        'line-color': '#697D78', 'line-width': ['interpolate', ['linear'], ['zoom'], 11.5, 0.4, 17, 1.65], 'line-opacity': 0.75,
      } },
    { id: 'atlas-buildings', type: 'fill', source, 'source-layer': 'building', minzoom: 13.2, paint: {
      'fill-color': atlas.building, 'fill-outline-color': '#735E47',
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.2, 0, 16, 0.68, 19, 0.76],
    } },
    { id: 'atlas-rail', type: 'line', source, 'source-layer': 'transportation', minzoom: 10.7,
      filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]], paint: {
        'line-color': '#574E42', 'line-width': 0.9, 'line-dasharray': [3.3, 2.2], 'line-opacity': 0.73,
      } },
    ...roads(source),
    { id: 'atlas-trails', type: 'line', source, 'source-layer': 'transportation', minzoom: 11.6,
      filter: ['in', ['get', 'class'], ['literal', ['track', 'path']]], paint: {
        'line-color': atlas.trail, 'line-dasharray': [2.3, 1.65],
        'line-width': ['interpolate', ['linear'], ['zoom'], 11.6, 0.51, 16, 1.14, 20, 2.2], 'line-opacity': 0.83,
      } },
    { id: 'atlas-bridges', type: 'line', source, 'source-layer': 'transportation', minzoom: 12,
      filter: ['all', ['==', ['get', 'brunnel'], 'bridge'], ['in', ['get', 'class'], ['literal', [...major, ...regional, ...local, 'path']]]],
      layout: round, paint: { 'line-color': '#594735', 'line-gap-width': ['interpolate', ['linear'], ['zoom'], 12, 1.2, 18, 6.2],
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.65, 18, 1.4] } },
  ];
}
