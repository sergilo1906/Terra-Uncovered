// Dona jerarquia als topònims segons el tipus de lloc i l'escala del mapa.
import type { ExpressionSpecification, SymbolLayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import type { Language } from '../i18n/strings';
import { atlas } from './atlasPalette';

export const atlasGlyphs = 'https://api.mapmap.ai/fonts/{fontstack}/{range}.pbf';
const serif = ['Noto Serif Regular'];
const title = ['Noto Serif Bold'];
const italic = ['Noto Sans Italic'];
const ink = { 'text-color': atlas.ink, 'text-halo-color': atlas.light, 'text-halo-width': 0.95 };
const waterInk = { ...ink, 'text-color': atlas.waterInk };
const worldInk = { ...ink, 'text-halo-color': '#D8C9AC', 'text-halo-width': 0.65 };

export function globalNames(language: Language): SymbolLayerSpecification[] {
  return [
    { id: 'atlas-ocean-names', type: 'symbol', source: 'regions', maxzoom: 4.5,
      filter: ['==', ['get', 'kind'], 'ocean'], layout: {
        'text-field': ['get', language], 'text-font': serif, 'text-transform': 'uppercase',
        'text-size': ['interpolate', ['linear'], ['zoom'], 0, 10, 4.5, 15],
        'text-letter-spacing': 0.21, 'text-max-width': 10, 'text-padding': 12,
      }, paint: { ...worldInk, 'text-color': '#293D3F', 'text-halo-color': '#A6A69A' } },
    { id: 'atlas-continent-names', type: 'symbol', source: 'regions', maxzoom: 2.6,
      filter: ['==', ['get', 'kind'], 'land'], layout: {
        'text-field': ['get', language], 'text-font': title, 'text-transform': 'uppercase',
        'text-size': ['interpolate', ['linear'], ['zoom'], 0, 10, 2.6, 16],
        'text-letter-spacing': 0.22, 'text-max-width': 10, 'text-padding': 12,
      }, paint: worldInk },
  ];
}

function names(language: Language): ExpressionSpecification {
  return ['coalesce', ['get', `name:${language}`], ['get', 'name:latin'], ['get', 'name'], ''];
}

export function countryNames(language: Language, source: string): SymbolLayerSpecification {
  return { id: 'atlas-country-names', type: 'symbol', source, 'source-layer': 'place', minzoom: 2.3, maxzoom: 8,
    filter: ['all', ['has', 'name'], ['==', ['get', 'class'], 'country']], layout: {
      'text-field': names(language), 'text-font': title, 'text-transform': 'uppercase',
      'text-size': ['interpolate', ['linear'], ['zoom'], 2.3, 10, 7, 14], 'text-letter-spacing': 0.15,
      'text-max-width': 9, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 12],
    }, paint: worldInk };
}

export function detailNames(language: Language, source: string): SymbolLayerSpecification[] {
  const placeName = names(language);
  return [
    { id: 'atlas-cities', type: 'symbol', source, 'source-layer': 'place', minzoom: 4.8, maxzoom: 17,
      filter: ['all', ['has', 'name'], ['==', ['get', 'class'], 'city']], layout: {
        'text-field': placeName, 'text-font': title,
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 12, 13, 17, 16, 18],
        'text-max-width': 10, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 12],
      }, paint: ink },
    { id: 'atlas-towns', type: 'symbol', source, 'source-layer': 'place', minzoom: 8.5, maxzoom: 19,
      filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', ['town', 'village', 'hamlet', 'suburb', 'neighbourhood']]]],
      layout: { 'text-field': placeName, 'text-font': serif, 'text-size': ['interpolate', ['linear'], ['zoom'], 8.5, 11, 17, 15],
        'text-max-width': 10, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 12] }, paint: ink },
    { id: 'atlas-water-names', type: 'symbol', source, 'source-layer': 'water_name', minzoom: 4.5,
      filter: ['all', ['has', 'name'], ['!=', ['get', 'class'], 'ocean']], layout: {
        'text-field': placeName, 'text-font': italic,
        'text-size': ['interpolate', ['linear'], ['zoom'], 4.5, 10, 14, 13], 'text-letter-spacing': 0.08, 'text-max-width': 9,
      }, paint: waterInk },
    { id: 'atlas-river-names', type: 'symbol', source, 'source-layer': 'waterway', minzoom: 10.5,
      filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', ['river', 'canal']]]], layout: {
        'symbol-placement': 'line', 'symbol-spacing': 290, 'text-field': placeName, 'text-font': italic,
        'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 16, 12], 'text-max-angle': 33,
      }, paint: waterInk },
    { id: 'atlas-peaks', type: 'symbol', source, 'source-layer': 'mountain_peak', minzoom: 9.5,
      filter: ['has', 'ele'], layout: {
        'icon-image': 'atlas-summit', 'icon-size': 0.22, 'icon-padding': 5, 'text-optional': true,
        'text-field': ['concat', placeName, '\n', ['to-string', ['get', 'ele']], ' m'], 'text-font': serif,
        'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.95], 'text-max-width': 9,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 20],
      }, paint: ink },
    { id: 'atlas-street-names', type: 'symbol', source, 'source-layer': 'transportation_name', minzoom: 13.6,
      filter: ['has', 'name'], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'],
        'text-font': serif, 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10, 19, 14], 'symbol-spacing': 310 }, paint: ink },
    { id: 'atlas-points-of-interest', type: 'symbol', source, 'source-layer': 'poi', minzoom: 15,
      filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', ['attraction', 'museum', 'monument', 'viewpoint', 'park', 'castle']]]],
      layout: { 'icon-image': 'atlas-interest', 'icon-size': 0.17, 'text-optional': true,
        'text-field': placeName, 'text-font': serif, 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.9],
        'text-max-width': 9, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }, paint: ink },
  ];
}
