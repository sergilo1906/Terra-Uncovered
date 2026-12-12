// Ordena el paper, les dades vectorials i la boira dins de l'atles.
import type { LayerSpecification, LineLayerSpecification, StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { Language } from '../i18n/strings';
import { atlasGround, atlasInk, atlasRelief } from './atlasDetail';
import { atlasGlyphs, detailNames, referenceNames } from './atlasLabels';
import { atlas } from './atlasPalette';

const vector = 'openfreemap';
const world = require('../../assets/world-110m.json') as FeatureCollection<Polygon | MultiPolygon>;
const ocean = require('../../assets/world-ocean.json') as FeatureCollection<Polygon>;
const worldSources: StyleSpecification['sources'] = {
  world: { type: 'geojson', data: world, attribution: 'Natural Earth', maxzoom: 6 },
  ocean: { type: 'geojson', data: ocean, attribution: 'Natural Earth', maxzoom: 6 },
};

export const atlasCredits = [
  { label: 'OpenFreeMap', url: 'https://openfreemap.org/quick_start/#attribution' },
  { label: '© OpenMapTiles', url: 'https://openmaptiles.org/' },
  { label: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
  { label: 'Mapzen', url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md' },
  { label: 'Natural Earth', url: 'https://www.naturalearthdata.com/about/terms-of-use/' },
];

export const onlineFogAnchor = 'atlas-atmosphere-end';
export const offlineFogAnchor = 'atlas-world-water';
export const atlasInkAnchor = 'atlas-ink-end';
export const atlasReferenceAnchor = 'atlas-reference-end';

const anchor = (id: string): LayerSpecification => ({
  id, type: 'background', paint: { 'background-opacity': 0 },
});

const worldWater: LayerSpecification = {
  id: 'atlas-world-water', type: 'fill', source: 'ocean', maxzoom: 5.5,
  paint: { 'fill-color': atlas.water, 'fill-antialias': false },
};

const paperGrain: LayerSpecification = {
  id: 'atlas-paper-grain', type: 'background',
  paint: { 'background-pattern': 'atlas-paper', 'background-opacity': 0.16 },
};

// Les fronteres es poden activar sense tornar a carregar les fonts ni reiniciar la càmera.
export function atlasBoundaries(local: boolean): LineLayerSpecification[] {
  if (local) return [{ id: 'atlas-local-boundaries', type: 'line', source: 'world', maxzoom: 9, paint: {
    'line-color': atlas.ink, 'line-width': 0.72, 'line-opacity': 0.66,
  } }];
  return [
    { id: 'atlas-world-engraving', type: 'line', source: 'world', maxzoom: 6, paint: {
      'line-color': '#5B5140', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.65, 5, 0.92],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 4.8, 0.71, 6, 0],
    } },
    { id: 'atlas-country-borders', type: 'line', source: vector, 'source-layer': 'boundary', minzoom: 4.8, maxzoom: 12,
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1]],
      paint: { 'line-color': atlas.frontier, 'line-width': ['interpolate', ['linear'], ['zoom'], 5.5, 0.61, 9, 0.99],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 4.8, 0, 6, 0.73, 11, 0.73, 12, 0], 'line-dasharray': [3.4, 1.9] } },
    { id: 'atlas-disputed-borders', type: 'line', source: vector, 'source-layer': 'boundary', minzoom: 5.5, maxzoom: 12,
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1], ['==', ['get', 'disputed'], 1]],
      paint: { 'line-color': atlas.frontier, 'line-width': 0.8, 'line-opacity': 0.64, 'line-dasharray': [1, 2.8] } },
    { id: 'atlas-region-borders', type: 'line', source: vector, 'source-layer': 'boundary', minzoom: 5.8, maxzoom: 11,
      filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1], ['!=', ['get', 'disputed'], 1]],
      paint: { 'line-color': atlas.frontier, 'line-width': 0.77, 'line-dasharray': [1.5, 2.5],
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 5.8, 0, 7.3, 0.65, 9.5, 0.65, 11, 0] } },
  ];
}

export function makeLocalAtlasStyle(managedLayers = false): StyleSpecification {
  return {
    version: 8,
    name: 'Terra Uncovered — Natural Earth',
    sources: worldSources,
    layers: [
      { id: 'atlas-local-ocean', type: 'background', paint: { 'background-color': atlas.water } },
      { id: 'atlas-local-land', type: 'fill', source: 'world', paint: { 'fill-color': atlas.paper, 'fill-antialias': false } },
      paperGrain,
      // Sense tesel·les vectorials, l'oceà local ha de continuar sobre la boira a qualsevol zoom.
      { id: worldWater.id, type: 'fill', source: 'ocean',
        paint: { 'fill-color': atlas.water, 'fill-antialias': false } },
      ...(managedLayers ? [] : atlasBoundaries(true)),
      anchor(atlasReferenceAnchor),
    ],
  };
}

// L'estil regional usa la mateixa tinta. En aquest mode només es llegeixen recursos locals.
export function makeRegionalAtlasStyle(language: Language, archive: string, managedLayers = false): StyleSpecification {
  const style = makeAtlasStyle(language, managedLayers);
  delete style.glyphs;
  delete style.sources.relief;
  style.sources[vector] = { type: 'vector', url: `mbtiles://${archive.replace(/^file:\/\//, '')}`,
    attribution: 'OpenFreeMap · © OpenMapTiles · © OpenStreetMap' };
  style.layers = style.layers.filter((layer) => layer.type !== 'symbol' && (!('source' in layer) || layer.source !== 'relief'));
  return style;
}

export function makeAtlasStyle(language: Language, managedLayers = false): StyleSpecification {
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
      ...(managedLayers ? [anchor(atlasInkAnchor)] : atlasDetailedLabels(language)),
      // La màscara opaca s'insereix aquí. A sobre es dibuixen només referències generals.
      anchor(onlineFogAnchor),
      atlasRelief,
      worldWater,
      { id: 'atlas-unknown-ocean', type: 'fill', source: vector, 'source-layer': 'water', minzoom: 5.5,
        filter: ['==', ['get', 'class'], 'ocean'], paint: { 'fill-color': atlas.water } },
      { id: 'atlas-coasts', type: 'line', source: vector, 'source-layer': 'water', minzoom: 5.5, maxzoom: 15,
        filter: ['==', ['get', 'class'], 'ocean'], paint: {
          'line-color': '#556866', 'line-width': ['interpolate', ['linear'], ['zoom'], 5.5, 0.7, 10, 1.08],
          'line-opacity': 0.58,
        } },
      ...(managedLayers ? [] : [...atlasBoundaries(false), ...atlasReferenceLabels(language)]),
      anchor(atlasReferenceAnchor),
    ],
  };
}

export const atlasDetailedLabels = (language: Language) => detailNames(language, vector);
export const atlasReferenceLabels = (language: Language) => referenceNames(language, vector);
