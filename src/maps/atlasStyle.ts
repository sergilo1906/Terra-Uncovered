// Defineix els estils cartogràfics en línia i local, amb les seves fonts i llicències.
import type { MapProps } from '@maplibre/maplibre-react-native';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { palette } from '../components/theme';
import type { Language } from '../i18n/strings';

type AtlasStyle = Exclude<MapProps['mapStyle'], string>;
type AtlasLayer = AtlasStyle['layers'][number];
type AtlasSymbolLayout = NonNullable<Extract<AtlasLayer, { type: 'symbol' }>['layout']>;

const vector = 'openfreemap';
const fonts = ['Noto Sans Regular'];
const roads = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'track'];
const towns = ['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood'];
const world = require('../../assets/world-110m.json') as FeatureCollection<Polygon | MultiPolygon>;

export const atlasCredits = [
  { label: 'OpenFreeMap', url: 'https://openfreemap.org/quick_start/#attribution' },
  { label: '© OpenMapTiles', url: 'https://openmaptiles.org/' },
  { label: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
  { label: 'Mapzen', url: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md' },
  { label: 'Natural Earth', url: 'https://www.naturalearthdata.com/about/terms-of-use/' },
];

export const onlineFogAnchor = 'atlas-unknown-ocean';
export const offlineFogAnchor = 'atlas-local-boundaries';

export const localAtlas: AtlasStyle = {
  version: 8,
  name: 'Terra Uncovered — Natural Earth',
  sources: { world: { type: 'geojson', data: world, attribution: 'Natural Earth' } },
  layers: [
    { id: 'atlas-local-ocean', type: 'background', paint: { 'background-color': palette.water } },
    { id: 'atlas-local-land', type: 'fill', source: 'world', paint: { 'fill-color': palette.background } },
    { id: offlineFogAnchor, type: 'line', source: 'world', maxzoom: 10, paint: {
      'line-color': '#454A46', 'line-width': 0.7, 'line-opacity': 0.63,
    } },
  ],
};

export function makeAtlasStyle(language: Language): AtlasStyle {
  // Conserva els noms de les vies i prioritza l'idioma de l'aplicació en els topònims.
  const placeName: AtlasSymbolLayout['text-field'] = ['coalesce', ['get', `name:${language}`], ['get', 'name']];
  const labels = { 'text-color': palette.ink, 'text-halo-color': palette.panel, 'text-halo-width': 1.05 };
  const roadFilter: Extract<AtlasLayer, { type: 'line' }>['filter'] = ['in', ['get', 'class'], ['literal', roads]];

  return {
    version: 8,
    name: 'Terra Uncovered — Atlas',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      [vector]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      relief: {
        type: 'raster-dem',
        tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        minzoom: 0,
        maxzoom: 14,
        encoding: 'terrarium',
        attribution: 'Mapzen Terrain Tiles',
      },
    },
    layers: [
      { id: 'atlas-land', type: 'background', paint: { 'background-color': palette.background } },
      { id: 'atlas-landcover', type: 'fill', source: vector, 'source-layer': 'landcover', paint: {
        'fill-color': ['match', ['get', 'class'],
          'wood', palette.moss, 'grass', '#A6AD87', 'farmland', '#C7C49E',
          'ice', '#E6E5D8', 'sand', '#DCCDAE', '#C9C9A9'],
        'fill-opacity': 0.68,
      } },
      { id: 'atlas-landuse', type: 'fill', source: vector, 'source-layer': 'landuse', minzoom: 10, paint: {
        'fill-color': ['match', ['get', 'class'],
          ['residential', 'suburb'], '#DFCCAF', ['industrial', 'commercial'], '#D7BFA5', '#E0D1B6'],
        'fill-opacity': 0.6,
      } },
      { id: 'atlas-parks', type: 'fill', source: vector, 'source-layer': 'park', paint: {
        'fill-color': '#9CAA80', 'fill-opacity': 0.62,
      } },
      { id: 'atlas-relief', type: 'hillshade', source: 'relief', minzoom: 4, paint: {
        'hillshade-exaggeration': 0.36, 'hillshade-shadow-color': '#504134',
        'hillshade-highlight-color': '#FFF2D6', 'hillshade-accent-color': '#796652',
      } },
      { id: 'atlas-water', type: 'fill', source: vector, 'source-layer': 'water', paint: { 'fill-color': palette.water } },
      { id: 'atlas-streams', type: 'line', source: vector, 'source-layer': 'waterway', minzoom: 8, paint: {
        'line-color': '#75949F', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 16, 3.2],
      } },
      { id: 'atlas-buildings', type: 'fill', source: vector, 'source-layer': 'building', minzoom: 13, paint: {
        'fill-color': '#B89A80', 'fill-outline-color': '#A2876D',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 16, 0.85],
      } },
      { id: 'atlas-road-incisions', type: 'line', source: vector, 'source-layer': 'transportation',
        minzoom: 5, filter: roadFilter, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: {
          'line-color': '#AD9476', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.8, 12, 2, 16, 9, 20, 24],
        } },
      { id: 'atlas-roads', type: 'line', source: vector, 'source-layer': 'transportation',
        minzoom: 5, filter: roadFilter, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: {
          'line-color': ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], '#F7E3B7', '#FCF0D3'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.5, 12, 1.3, 16, 7.4, 20, 22],
        } },
      { id: 'atlas-trails', type: 'line', source: vector, 'source-layer': 'transportation', minzoom: 12,
        filter: ['==', ['get', 'class'], 'path'], paint: {
          'line-color': '#85795F', 'line-dasharray': [1.5, 1.6],
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.55, 18, 1.6],
        } },
      { id: 'atlas-settlements', type: 'symbol', source: vector, 'source-layer': 'place', minzoom: 5,
        filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', towns]]],
        layout: { 'text-field': placeName, 'text-font': fonts, 'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 13, 15, 17, 18],
          'symbol-sort-key': ['coalesce', ['get', 'rank'], 12], 'text-max-width': 9 },
        paint: labels },
      { id: 'atlas-street-names', type: 'symbol', source: vector, 'source-layer': 'transportation_name', minzoom: 13,
        filter: ['has', 'name'], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'],
          'text-font': fonts, 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 9, 17, 12], 'symbol-spacing': 360 },
        paint: labels },
      { id: 'atlas-peaks', type: 'symbol', source: vector, 'source-layer': 'mountain_peak', minzoom: 10,
        filter: ['has', 'ele'], layout: { 'text-font': fonts, 'text-size': 10, 'text-max-width': 10,
          'text-field': ['concat', '▲ ', ['to-string', ['coalesce', ['get', `name:${language}`], ['get', 'name'], '']], '\n',
            ['to-string', ['get', 'ele']], ' m'] },
        paint: labels },
      // La boira es col·loca sota aquestes capes perquè se segueixin veient les costes i les fronteres.
      { id: onlineFogAnchor, type: 'fill', source: vector, 'source-layer': 'water', maxzoom: 13,
        filter: ['==', ['get', 'class'], 'ocean'], paint: {
          'fill-color': '#555F61', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.35, 8, 0.26, 13, 0],
        } },
      { id: 'atlas-coasts', type: 'line', source: vector, 'source-layer': 'water',
        filter: ['==', ['get', 'class'], 'ocean'], paint: {
          'line-color': '#B3B5A9', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.35, 6, 0.7, 15, 0.65],
          'line-opacity': 0.54,
        } },
      { id: 'atlas-country-borders', type: 'line', source: vector, 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: {
          'line-color': '#494A42', 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.35, 7, 0.8, 14, 1],
          'line-opacity': 0.62, 'line-dasharray': [2, 1.1],
        } },
      { id: 'atlas-country-names', type: 'symbol', source: vector, 'source-layer': 'place', minzoom: 2, maxzoom: 7,
        filter: ['all', ['has', 'name'], ['==', ['get', 'class'], 'country']],
        layout: { 'text-field': placeName, 'text-font': fonts, 'text-transform': 'uppercase',
          'text-size': ['interpolate', ['linear'], ['zoom'], 2, 9, 6, 11], 'text-letter-spacing': 0.12, 'text-max-width': 9 },
        paint: { 'text-color': '#EFEBDA', 'text-halo-color': '#575B53', 'text-halo-width': 0.65 } },
    ],
  };
}
