// Defineix les fites i converteix l'àrea descoberta en experiència i nivell.
import type { ProgressStats } from '../types/exploration';

type Metric = keyof Pick<ProgressStats, 'meters' | 'cells' | 'countries' | 'days' | 'trips' | 'area'>;
type Badge = [id: string, target: number, es: string, en: string];

function group(metric: Metric, symbol: string, badges: Badge[]) {
  return badges.map(([id, target, es, en]) => ({ id, target, title: { es, en }, metric, symbol }));
}

export const achievements = [
  ...group('meters', '↗', [
    ['firstKm', 1_000, 'Primer kilómetro', 'First kilometre'], ['roverTitle', 5_000, 'Caminante', 'Wanderer'],
    ['longTrail', 25_000, 'Senda larga', 'Long trail'], ['hundredKm', 100_000, 'Horizontes lejanos', 'Distant horizons'],
    ['fiveHundredKm', 500_000, 'Pasos de gigante', 'Giant steps'], ['thousandKm', 1_000_000, 'Mil kilómetros', 'A thousand kilometres'],
  ]),
  ...group('cells', '✦', [
    ['firstTitle', 1, 'Primeros pasos', 'First steps'], ['scoutTitle', 125_000, 'Rastreador', 'Trail scout'],
    ['fieldGrid', 250_000, 'Aquí empieza el mapa', 'Here begins the map'], ['thousandCells', 500_000, 'Mosaico', 'Mosaic'],
    ['fiveThousandCells', 1_000_000, 'Tras la niebla', 'Beyond the fog'], ['twentyThousandCells', 2_000_000, 'Mapa desplegado', 'The map unfolds'],
  ]),
  ...group('countries', '⚑', [
    ['firstCountry', 1, 'País de partida', 'Country of departure'], ['twoCountries', 2, 'Nuevas fronteras', 'New borders'],
    ['fiveCountries', 5, 'Cinco países', 'Five countries'], ['tenCountries', 10, 'Pasaporte de explorador', 'Explorer’s passport'],
    ['twentyCountries', 20, 'Vuelta al atlas', 'Around the atlas'], ['fortyCountries', 40, 'Sin fronteras', 'Beyond borders'],
  ]),
  ...group('days', '☼', [
    ['firstDay', 1, 'Día de partida', 'Departure day'], ['sevenDays', 7, 'Siete días de campo', 'Seven field days'],
    ['thirtyDays', 30, 'Días de ruta', 'Days on the trail'], ['ninetyDays', 90, 'Cuaderno de estaciones', 'Book of seasons'],
    ['halfYearDays', 180, 'Medio año de ruta', 'Half a year on the trail'], ['yearDays', 365, 'Un año de exploración', 'A year of exploration'],
  ]),
  ...group('trips', '▤', [
    ['firstTrip', 1, 'Primer viaje', 'First journey'], ['journalBadgeTitle', 5, 'Notas de campo', 'Field notes'],
    ['fifteenTrips', 15, 'Diario de ruta', 'Travel journal'], ['fiftyTrips', 50, 'Cincuenta partidas', 'Fifty departures'],
    ['hundredTrips', 100, 'Archivo de viajes', 'Journey archive'], ['twoHundredTrips', 200, 'Crónicas del atlas', 'Atlas chronicles'],
  ]),
  ...group('area', '◇', [
    ['firstArea', 1_000_000, 'Claro en la niebla', 'A clearing in the fog'], ['quarterKm', 350_000_000, 'Tierra a la vista', 'Land in sight'],
    ['atlasTitle', 500_000_000, 'Cartógrafo', 'Cartographer'], ['fiveKmArea', 1_000_000_000, 'Atlas de bolsillo', 'Pocket atlas'],
    ['twentyFiveKmArea', 5_000_000_000, 'Tierra ganada', 'Uncovered lands'], ['hundredKmArea', 25_000_000_000, 'Gran atlas', 'Grand atlas'],
  ]),
];

const levels = [
  { xp: 0, es: 'Principiante', en: 'Beginner' },
  { xp: 100, es: 'Caminante', en: 'Walker' },
  { xp: 350, es: 'Explorador', en: 'Explorer' },
  { xp: 1_000, es: 'Aventurero', en: 'Adventurer' },
  { xp: 2_500, es: 'Cartógrafo', en: 'Cartographer' },
  { xp: 6_000, es: 'Viajero', en: 'Traveler' },
  { xp: 15_000, es: 'Pionero', en: 'Pioneer' },
  { xp: 40_000, es: 'Explorador veterano', en: 'Veteran explorer' },
  { xp: 100_000, es: 'Maestro cartógrafo', en: 'Master cartographer' },
  { xp: 250_000, es: 'Explorador legendario', en: 'Legendary explorer' },
];

export function explorationLevel(area: number) {
  // Amb el radi de 10 km, un quilòmetre quadrat nou val un punt d'experiència.
  const xp = Math.floor(area / 1_000_000);
  const nextIndex = levels.findIndex((level) => level.xp > xp);
  const index = nextIndex === -1 ? levels.length - 1 : nextIndex - 1;
  const current = levels[index];
  const next = levels[index + 1];
  return { xp, number: index + 1, current, next, progress: next ? (xp - current.xp) / (next.xp - current.xp) : 1 };
}
