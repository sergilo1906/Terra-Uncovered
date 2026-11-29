// Escenes fictícies per exercitar el mateix lector de la cua amb una base de dades separada.
import { gpsSnapshot, processGpsPage, queueGpsFixes, setAutomaticCapture } from '../database/gpsInbox';
import { resolveSimulatedLandmarkSamples } from '../database/landmarkVisits';
import { resolveSimulatedTerritories } from '../database/territoryQueue';
import { processUnlocks } from '../database/unlocks';
import { interpolateOnSphere } from '../exploration/sphere';
import type { Coordinate, Fix } from '../types/exploration';
import { distanceMeters } from '../utils/geo';

export const automaticScenarios = {
  walk: ['Reposo y salida a pie', 'Rest and an urban walk'], bike: ['Bicicleta', 'Cycling'],
  road: ['Coche sin Internet', 'Driving without internet'], rail: ['Tren rápido', 'Fast train'],
  flight: ['Vuelo y llegada', 'Flight and landing'], tunnel: ['Túnel y recuperación GPS', 'Tunnel and signal recovery'],
  landmark: ['Visita a un monumento', 'Landmark visit'], capital: ['Visita a Dublín', 'Dublin visit'],
  border: ['Cruce de frontera', 'Border crossing'],
  corkCity: ['Cork City a pie', 'Cork City on foot'], corkCoast: ['Cork hacia Kinsale', 'Cork towards Kinsale'],
  reus: ['Reus a pie', 'Reus on foot'], catalonia: ['Reus, Tarragona y Barcelona', 'Reus, Tarragona and Barcelona'],
  dense: ['Miles de celdas en un recorrido largo', 'Thousands of cells on a long route'],
};
export type AutomaticScenario = keyof typeof automaticScenarios;

const cork = [-8.474, 51.898], reus = [1.1069, 41.1557];
function route(since: number, waypoints: number[][], speed: number, breaks: number[] = []): Fix[] {
  const point = ([longitude, latitude]: number[]): Coordinate => ({ longitude, latitude });
  const [first, ...rest] = waypoints.map(point);
  const fixes: Fix[] = [{ ...first, speed: 0, accuracy: 5, timestamp: since }];
  let from = first;
  let timestamp = since;
  for (const [index, to] of rest.entries()) {
    if (breaks.includes(index)) {
      timestamp += 120_000;
      fixes.push({ ...to, accuracy: 5, speed: 0, timestamp });
    } else {
      const steps = Math.max(1, Math.ceil(distanceMeters(from, to) / (speed * 5)));
      for (let step = 1; step <= steps; step++) {
        timestamp += 5000;
        fixes.push({ ...interpolateOnSphere(from, to, step / steps), accuracy: 5, speed, timestamp });
      }
    }
    from = to;
  }
  return fixes;
}

export function automaticFixes(scenario: AutomaticScenario, since: number): Fix[] {
  const origin = { latitude: 51.8980, longitude: -8.4740, accuracy: 5 };
  const point = (seconds: number, offset: number, speed: number): Fix => ({ ...origin,
    longitude: origin.longitude + offset, speed, timestamp: since + seconds * 1000 });
  const walk = (seconds: number, speed: number, direction: number, step: number, samples: number) =>
    Array.from({ length: samples }, (_, index) => point(seconds + index * step, direction * speed * index * step / 68_650, speed));
  if (scenario === 'walk') return [...walk(0, 0, 1, 10, 180), ...walk(1_800, 0, 1, 45, 121), ...walk(7_205, 1.8, 1, 5, 361)];
  if (scenario === 'bike') return walk(0, 5, 1, 4, 24);
  if (scenario === 'road') return walk(0, 25, 1, 4, 35);
  if (scenario === 'rail') return walk(0, 82, -1, 3, 24).map((fix) => ({ ...fix, altitude: 75, altitudeAccuracy: 15 }));
  if (scenario === 'tunnel') return [...walk(0, 1.6, 1, 5, 16), ...walk(180, 1.3, -1, 5, 16)];
  if (scenario === 'landmark') return walk(0, 0, 1, 10, 21);
  if (scenario === 'capital') return walk(0, 0, 1, 10, 63).map((fix) => ({ ...fix, latitude: 53.3498, longitude: -6.2603 }));
  if (scenario === 'border') return walk(0, 16, 1, 5, 33).map((fix, index) => ({ ...fix, latitude: 42.002 + index * .00071, longitude: -8.66 }));
  if (scenario === 'corkCity') return route(since, [cork, [-8.4723, 51.8982], [-8.4708, 51.8976], [-8.4676, 51.8998]], 1.65);
  if (scenario === 'corkCoast') return route(since, [cork, [-8.495, 51.880], [-8.525, 51.855], [-8.537, 51.783], [-8.525, 51.707]], 19);
  if (scenario === 'reus') return route(since, [reus, [1.1088, 41.1554], [1.1097, 41.1535], [1.1114, 41.1549]], 1.6);
  if (scenario === 'catalonia') return route(since, [reus, [1.150, 41.143], [1.191, 41.133], [1.2445, 41.1173],
    [2.1744, 41.4036], [2.177, 41.4052]], 19, [3]);
  if (scenario === 'dense') return route(since, Array.from({ length: 25 }, (_, index) =>
    [1.08 + (index % 2) * 0.025, 41.11 + index * 0.0016]), 20);
  return [...walk(0, 0, 1, 5, 5), ...walk(100, 0, 1, 5, 7).map((fix, index) => ({ ...fix, speed: 180,
    latitude: 51.99 + index * .006, altitude: 8_000, altitudeAccuracy: 20 })), ...walk(600, 0, 1, 5, 8).map((fix) => ({ ...fix, latitude: 53.42, longitude: -6.26 }))];
}

export async function recoverSimulatedGps() {
  if (!__DEV__) return;
  while ((await processGpsPage('simulation'))?.more) { /* Es confirma una pàgina cada vegada. */ }
  await Promise.all([resolveSimulatedTerritories({ drain: true }), resolveSimulatedLandmarkSamples({ drain: true })]);
  await processUnlocks('simulation', true);
}

export async function simulateAutomaticGps(scenario: AutomaticScenario, interrupt = false) {
  if (!__DEV__) return;
  await setAutomaticCapture(true, 'simulation');
  const state = await gpsSnapshot('simulation');
  const since = 1 + Math.max(Date.now(), state.last_processed ?? 0, state.enabled_at);
  const fixes = automaticFixes(scenario, since);
  await queueGpsFixes(fixes, 'background', fixes.at(-1)!.timestamp, undefined, 'simulation');
  if (!interrupt) await recoverSimulatedGps();
}
