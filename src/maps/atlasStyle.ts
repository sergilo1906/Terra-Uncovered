// Ordena el paper, les dades vectorials i la boira dins de l'atles.
import type { LayerSpecification, StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { Language } from '../i18n/strings';
import { atlasGround, atlasInk } from './atlasDetail';
import { atlasGlyphs, countryNames, detailNames, globalNames } from './atlasLabels';
import { atlas } from './atlasPalette';
import { worldLabels } from './atlasWorld';

const vector = 'openfreemap';
const world = require('../../assets/world-110m.json') as FeatureCollection<Polygon | MultiPolygon>;
const worldSources: StyleSpecification['sources'] = {
  world: { type: 'geojson', data: world, attribution: 'Natural Earth', maxzoom: 6 },
  regions: { type: 'geojson', data: worldLabels, maxzoom: 4 },
};

export const atlasCredits = [
  { label: 'OpenFreeMap', url: 'https://openfreemap.org/quick_start/#attribution' },
  { label: '© OpenMapTiles', url: 'https://openmaptiles.org/' },
  { label: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
  { label: 'Mapzen', url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md' },
  { label: 'Natural Earth', url: 'https://www.naturalearthdata.com/about/terms-of-use/' },
];

export const onlineFogAnchor = 'atlas-unknown-ocean';
export const offlineFogAnchor = 'atlas-local-boundaries';

const paperGrain: LayerSpecification = {
  id: 'atlas-paper-grain', type: 'background',
  paint: { 'background-pattern': 'atlas-paper', 'background-opacity': 0.21 },
};

export function makeLocalAtlasStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'Terra Uncovered — Natural Earth',
    sources: { world: worldSources.world },
    layers: [
      { id: 'atlas-local-ocean', type: 'background', paint: { 'background-color': atlas.water } },
      { id: 'atlas-local-land', type: 'fill', source: 'world', paint: { 'fill-color': atlas.paper, 'fill-antialias': false } },
      paperGrain,
      { id: offlineFogAnchor, type: 'line', source: 'world', maxzoom: 9, paint: {
        'line-color': '#514A3B', 'line-width': 0.72, 'line-opacity': 0.66,
      } },
    ],
  };
}

export function makeAtlasStyle(language: Language): StyleSpecification {
  return {
    version: 8,
    name: 'Terra Uncovered — Atlas de camp',
    glyphs: atlasGlyphs,
    sources: {
      ...worldSources,
      [vector]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      relief: {
        type: 'raster-dem',
        tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256, minzoom: 0, maxzoom: 14, encoding: 'terrarium',
        attribution: 'Mapzen Terrain Tiles',
      },
    },
    layers: [
      { id: 'atlas-land', type: 'background', paint: { 'background-color': atlas.paper } },
      { id: 'atlas-world-ocean', type: 'background', maxzoom: 5.5, paint: { 'background-color': atlas.water } },
      { id: 'atlas-world-land', type: 'fill', source: 'world', maxzoom: 5.5, paint: {
        'fill-color': atlas.paper, 'fill-antialias': false,
      } },
      ...atlasGround(vector),
      paperGrain,
      ...atlasInk(vector),
      ...detailNames(language, vector),
      // La màscara opaca s'insereix aquí. A sobre es dibuixen només referències generals.
      { id: onlineFogAnchor, type: 'fill', source: vector, 'source-layer': 'water', maxzoom: 9,
        filter: ['==', ['get', 'class'], 'ocean'], paint: {
          'fill-color': '#718686', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.56, 6, 0.41, 9, 0],
        } },
      { id: 'atlas-world-land-wash', type: 'fill', source: 'world', maxzoom: 6, paint: {
        'fill-color': '#D1BB96', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.63, 5.9, 0.18],
        'fill-antialias': false,
      } },
      { id: 'atlas-world-engraving', type: 'line', source: 'world', maxzoom: 5.5, paint: {
        'line-color': '#5B5140', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.65, 5, 0.92], 'line-opacity': 0.71,
      } },
      { id: 'atlas-coasts', type: 'line', source: vector, 'source-layer': 'water', minzoom: 5.5, maxzoom: 11,
        filter: ['==', ['get', 'class'], 'ocean'], paint: {
          'line-color': '#556866', 'line-width': ['interpolate', ['linear'], ['zoom'], 5.5, 0.7, 10, 1.08],
          'line-opacity': 0.58,
        } },
      { id: 'atlas-country-borders', type: 'line', source: vector, 'source-layer': 'boundary', minzoom: 4.6, maxzoom: 12,
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: {
          'line-color': '#534837', 'line-width': ['interpolate', ['linear'], ['zoom'], 4.6, 0.61, 9, 0.99],
          'line-opacity': 0.66, 'line-dasharray': [3.4, 1.9],
        } },
      ...globalNames(language),
      countryNames(language, vector),
    ],
  };
}
