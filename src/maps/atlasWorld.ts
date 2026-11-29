// Situa les referències geogràfiques visibles a l'escala mundial.
import type { FeatureCollection, Point } from 'geojson';

// Els punts només decideixen on imprimir els grans noms geogràfics.
const regions: [kind: 'land' | 'ocean', x: number, y: number, es: string, en: string][] = [
  ['land', -103, 46, 'América del Norte', 'North America'],
  ['land', -61, -13, 'América del Sur', 'South America'],
  ['land', 18, 52, 'Europa', 'Europe'],
  ['land', 20, 11, 'África', 'Africa'],
  ['land', 89, 46, 'Asia', 'Asia'],
  ['land', 136, -25, 'Australia', 'Australia'],
  ['land', 1, -77, 'Antártida', 'Antarctica'],
  ['ocean', -39, 17, 'Océano Atlántico', 'Atlantic Ocean'],
  ['ocean', -146, 2, 'Océano Pacífico', 'Pacific Ocean'],
  ['ocean', 78, -30, 'Océano Índico', 'Indian Ocean'],
  ['ocean', 0, 79, 'Océano Ártico', 'Arctic Ocean'],
  ['ocean', 43, -59, 'Océano Austral', 'Southern Ocean'],
];

export const worldLabels: FeatureCollection<Point> = {
  type: 'FeatureCollection',
  features: regions.map(([kind, x, y, es, en]) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [x, y] }, properties: { kind, es, en },
  })),
};
