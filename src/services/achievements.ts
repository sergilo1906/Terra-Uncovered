// Defineix les fites i converteix l'àrea descoberta en experiència i nivell.
import type { ProgressStats } from '../types/exploration';

type Metric = keyof Pick<ProgressStats, 'meters' | 'cells' | 'countries' | 'days' | 'trips' | 'area'
  | 'regions' | 'cities' | 'activeWeeks' | 'completedLongest'>;
type Badge = [id: string, target: number, es: string, en: string];

function group(metric: Metric, badges: Badge[]) {
  return badges.map(([id, target, es, en]) => ({ id, target, title: { es, en }, metric }));
}

export const achievements = [
  ...group('meters', [
    ['firstKm', 1_000, 'Primer kilómetro', 'First kilometre'], ['roverTitle', 5_000, 'Caminante', 'Wanderer'],
    ['longTrail', 25_000, 'Senda larga', 'Long trail'], ['hundredKm', 100_000, 'Horizontes lejanos', 'Distant horizons'],
    ['fiveHundredKm', 500_000, 'Pasos de gigante', 'Giant steps'], ['thousandKm', 1_000_000, 'Mil kilómetros', 'A thousand kilometres'],
  ]),
  ...group('cells', [
    ['firstTitle', 1, 'Primeros pasos', 'First steps'], ['scoutTitle', 125_000, 'Rastreador', 'Trail scout'],
    ['fieldGrid', 250_000, 'Aquí empieza el mapa', 'Here begins the map'], ['thousandCells', 500_000, 'Mosaico', 'Mosaic'],
    ['fiveThousandCells', 1_000_000, 'Tras la niebla', 'Beyond the fog'], ['twentyThousandCells', 2_000_000, 'Mapa desplegado', 'The map unfolds'],
  ]),
  ...group('countries', [
    ['firstCountry', 1, 'País de partida', 'Country of departure'], ['twoCountries', 2, 'Nuevas fronteras', 'New borders'],
    ['fiveCountries', 5, 'Cinco países', 'Five countries'], ['tenCountries', 10, 'Pasaporte de explorador', 'Explorer’s passport'],
    ['twentyCountries', 20, 'Vuelta al atlas', 'Around the atlas'], ['fortyCountries', 40, 'Sin fronteras', 'Beyond borders'],
  ]),
  ...group('days', [
    ['firstDay', 1, 'Día de partida', 'Departure day'], ['sevenDays', 7, 'Siete días de campo', 'Seven field days'],
    ['thirtyDays', 30, 'Días de ruta', 'Days on the trail'], ['ninetyDays', 90, 'Cuaderno de estaciones', 'Book of seasons'],
    ['halfYearDays', 180, 'Medio año de ruta', 'Half a year on the trail'], ['yearDays', 365, 'Un año de exploración', 'A year of exploration'],
  ]),
  ...group('trips', [
    ['firstTrip', 1, 'Primera expedición', 'First expedition'], ['journalBadgeTitle', 5, 'Notas de campo', 'Field notes'],
    ['fifteenTrips', 15, 'Diario de ruta', 'Travel journal'], ['fiftyTrips', 50, 'Cincuenta partidas', 'Fifty departures'],
    ['hundredTrips', 100, 'Archivo de viajes', 'Journey archive'], ['twoHundredTrips', 200, 'Crónicas del atlas', 'Atlas chronicles'],
  ]),
  ...group('area', [
    ['firstArea', 1_000_000, 'Primer kilómetro cuadrado', 'First square kilometre'], ['quarterKm', 2_000_000, 'Tierra a la vista', 'Land in sight'],
    ['atlasTitle', 5_000_000, 'Cartógrafo', 'Cartographer'], ['fiveKmArea', 20_000_000, 'Atlas de bolsillo', 'Pocket atlas'],
    ['twentyFiveKmArea', 75_000_000, 'Tierra ganada', 'Uncovered lands'], ['hundredKmArea', 250_000_000, 'Gran atlas', 'Grand atlas'],
  ]),
  ...group('regions', [
    ['firstRegion', 1, 'Primer sello regional', 'First regional stamp'], ['regionalCrossing', 2, 'De una región a otra', 'Across regions'],
    ['regionalNotes', 5, 'Cuaderno de regiones', 'Regional field notes'], ['regionalAtlas', 15, 'Atlas regional', 'Regional atlas'],
  ]),
  ...group('cities', [
    ['firstCity', 1, 'Primer sello urbano', 'First city stamp'], ['threeCities', 3, 'Tres plazas', 'Three town squares'],
    ['tenCities', 10, 'Callejero de viaje', 'City atlas'], ['twentyCities', 20, 'Escalas urbanas', 'Urban stopovers'],
  ]),
  ...group('activeWeeks', [
    ['twoWeeks', 2, 'Vuelta al camino', 'Back on the trail'], ['fourWeeks', 4, 'Cuatro semanas de campo', 'Four field weeks'],
    ['twelveWeeks', 12, 'Constancia en ruta', 'Steady explorer'], ['yearWeeks', 52, 'Calendario de campo', 'Field calendar'],
  ]),
  ...group('completedLongest', [
    ['journey10', 10_000, 'Más allá del horizonte', 'Beyond the horizon'], ['journey40', 40_000, 'Jornada larga', 'A long journey'],
    ['journey120', 120_000, 'De lejos', 'From afar'], ['journey300', 300_000, 'Gran travesía', 'Grand crossing'],
  ]),
];

export const levels = [
  { xp: 0, es: 'Principiante', en: 'Beginner' },
  { xp: 100, es: 'Caminante', en: 'Walker' },
  { xp: 500, es: 'Explorador', en: 'Explorer' },
  { xp: 2_000, es: 'Aventurero', en: 'Adventurer' },
  { xp: 8_000, es: 'Cartógrafo', en: 'Cartographer' },
  { xp: 24_000, es: 'Viajero', en: 'Traveler' },
  { xp: 75_000, es: 'Pionero', en: 'Pioneer' },
  { xp: 250_000, es: 'Explorador veterano', en: 'Veteran explorer' },
  { xp: 700_000, es: 'Maestro cartógrafo', en: 'Master cartographer' },
  { xp: 2_000_000, es: 'Explorador legendario', en: 'Legendary explorer' },
];

// L'XP prové de l'àrea única acumulada; ni la distància ni repetir una ruta augmenten l'XP.
export const experienceForArea = (area: number) => Number.isFinite(area) ? Math.floor(Math.max(0, area) / 1_000) : 0;

export function validExperienceArea(area: number) {
  return Number.isFinite(area) && area >= 0;
}

export function achievementProgress(value: number, target: number) {
  return Number.isFinite(value) && value >= 0 && Number.isFinite(target) && target > 0 ? Math.min(1, value / target) : undefined;
}

export function explorationLevel(area: number) {
  const xp = experienceForArea(area);
  const nextIndex = levels.findIndex((level) => level.xp > xp);
  const index = nextIndex === -1 ? levels.length - 1 : nextIndex - 1;
  const current = levels[index];
  const next = levels[index + 1];
  return { xp, number: index + 1, current, next, remaining: next ? next.xp - xp : 0,
    progress: next ? (xp - current.xp) / (next.xp - current.xp) : 1 };
}
