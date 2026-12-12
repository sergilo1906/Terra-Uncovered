// Dona jerarquia als topònims segons el tipus de lloc i l'escala del mapa.
import type { ExpressionSpecification, SymbolLayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import type { Language } from '../i18n/strings';
import { atlas } from './atlasPalette';
import { atlasZoom } from './atlasScales';

// MapLibre necessita glifs PBF. La font editorial dels controls i les imatges mundials és independent.
export const atlasGlyphs = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const regular = ['Noto Sans Regular'];
export const atlasTitleFont = ['Noto Sans Bold'];
const italic = ['Noto Sans Italic'];
const ink = { 'text-color': atlas.ink, 'text-halo-color': atlas.light, 'text-halo-width': 0.95 };
const waterInk = { ...ink, 'text-color': atlas.waterInk };
const worldInk = { ...ink, 'text-halo-color': '#D8C9AC', 'text-halo-width': 0.65 };

function names(language: Language): ExpressionSpecification {
  return ['coalesce', ['get', `name:${language}`], ['get', `name_${language}`], ['get', 'name'], ['get', 'name:latin'], ''];
}

function countryNames(language: Language, source: string): SymbolLayerSpecification {
  return { id: 'atlas-country-names', type: 'symbol', source, 'source-layer': 'place', minzoom: 2.3, maxzoom: 8,
    filter: ['all', ['has', 'name'], ['==', ['get', 'class'], 'country']], layout: {
      'text-field': names(language), 'text-font': atlasTitleFont, 'text-transform': 'uppercase',
      'text-size': ['interpolate', ['linear'], ['zoom'], 2.3, 10, 7, 14], 'text-letter-spacing': 0.15,
      'text-max-width': 9, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 12],
    }, paint: worldInk };
}

// A sobre de la boira només deixem el context general, mai carrers o punts locals.
export function referenceNames(language: Language, source: string): SymbolLayerSpecification[] {
  return [
    { id: 'atlas-ocean-names', type: 'symbol', source, 'source-layer': 'water_name', minzoom: 4.5, maxzoom: 9,
      filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', ['ocean', 'sea']]]],
      layout: { 'text-field': names(language), 'text-font': italic, 'text-letter-spacing': 0.14, 'text-size': 12 }, paint: waterInk },
    { id: 'atlas-region-names', type: 'symbol', source, 'source-layer': 'place', minzoom: 5.2, maxzoom: 10,
      filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', ['state', 'province']]]],
      layout: { 'text-field': names(language), 'text-font': regular, 'text-transform': 'uppercase', 'text-letter-spacing': 0.09,
        'text-size': ['interpolate', ['linear'], ['zoom'], 5.2, 10, 9.5, 13], 'text-max-width': 10,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 12] }, paint: worldInk },
    { id: 'atlas-regional-cities', type: 'symbol', source, 'source-layer': 'place', minzoom: atlasZoom.regional, maxzoom: 10,
      filter: ['all', ['has', 'name'], ['==', ['get', 'class'], 'city'], ['!=', ['get', 'capital'], 2],
        ['<=', ['coalesce', ['get', 'rank'], 12], 7]],
      layout: { 'text-field': names(language), 'text-font': regular, 'text-size': 12, 'text-max-width': 10,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 12] }, paint: { ...worldInk,
        'text-opacity': ['interpolate', ['linear'], ['zoom'], atlasZoom.regional, 0, 8, 1, 9, 1, 10, 0] } },
    { id: 'atlas-capital-names', type: 'symbol', source, 'source-layer': 'place', minzoom: atlasZoom.national, maxzoom: atlasZoom.local,
      filter: ['all', ['has', 'name'], ['==', ['get', 'class'], 'city'], ['==', ['get', 'capital'], 2]],
      layout: { 'text-field': names(language), 'text-font': atlasTitleFont, 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 11, 14],
        'text-padding': 4, 'text-max-width': 10 }, paint: worldInk },
    countryNames(language, source),
  ];
}

export function detailNames(language: Language, source: string): SymbolLayerSpecification[] {
  const placeName = names(language);
  return [
    { id: 'atlas-cities', type: 'symbol', source, 'source-layer': 'place', minzoom: 4.8, maxzoom: 17,
      filter: ['all', ['has', 'name'], ['==', ['get', 'class'], 'city']], layout: {
        'text-field': placeName, 'text-font': atlasTitleFont,
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 12, 13, 17, 16, 18],
        'text-max-width': 10, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 12],
      }, paint: { ...ink, 'text-opacity': ['interpolate', ['linear'], ['zoom'], atlasZoom.national, 0, atlasZoom.regional, 1] } },
    { id: 'atlas-towns', type: 'symbol', source, 'source-layer': 'place', minzoom: 8.5, maxzoom: 19,
      filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', ['town', 'village', 'hamlet', 'suburb', 'neighbourhood']]]],
      layout: { 'text-field': placeName, 'text-font': regular, 'text-size': ['interpolate', ['linear'], ['zoom'], 8.5, 11, 17, 15],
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
        'icon-image': 'atlas-summit', 'icon-size': 0.22, 'text-optional': true,
        'text-field': ['concat', placeName, '\n', ['to-string', ['get', 'ele']], ' m'], 'text-font': regular,
        'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.95], 'text-max-width': 9,
        'symbol-sort-key': ['coalesce', ['get', 'rank'], 20],
      }, paint: ink },
    { id: 'atlas-street-names', type: 'symbol', source, 'source-layer': 'transportation_name', minzoom: 13.6,
      filter: ['has', 'name'], layout: { 'symbol-placement': 'line', 'text-field': placeName,
        'text-font': regular, 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10, 19, 14], 'symbol-spacing': 310 }, paint: ink },
    { id: 'atlas-points-of-interest', type: 'symbol', source, 'source-layer': 'poi', minzoom: 15,
      filter: ['all', ['has', 'name'], ['in', ['get', 'class'], ['literal', ['attraction', 'museum', 'monument', 'viewpoint', 'park', 'castle']]]],
      layout: { 'icon-image': 'atlas-interest', 'icon-size': 0.17, 'text-optional': true,
        'text-field': placeName, 'text-font': regular, 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.9],
        'text-max-width': 9, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }, paint: ink },
  ];
}
