// Prepara trajectes ficticis. El rellotge de la ruta i el del reproductor són independents.
import { interpolateOnSphere } from '../exploration/sphere';
import type { Fix } from '../types/exploration';
import { distanceMeters } from '../utils/geo';

export const scenarioLabels = {
  urban: 'simUrban', rural: 'simRural', motorway: 'simMotorway', mountain: 'simMountain',
  border: 'simBorder', tunnel: 'simTunnel', repeat: 'simRepeat', distance: 'simDistance',
} as const;
export type SimulationScenario = keyof typeof scenarioLabels;
type Position = readonly [number, number];
type Stage = { points: readonly Position[]; speed: number; gap?: number };

const urban: Stage = { speed: 1.55, points: [
  [-15.43675, 28.12611], [-15.43617, 28.12631], [-15.43632, 28.12674], [-15.43583, 28.12699],
] };
const rural: Stage = { speed: 6, points: [[-4.1321, 40.7605], [-4.1288, 40.7614], [-4.1269, 40.7599]] };
const motorway: Stage = { speed: 30, points: [[-3.9467, 40.5372], [-3.9389, 40.5341], [-3.9275, 40.5276]] };
const mountain: Stage = { speed: 2.1, points: [[-4.0157, 40.7882], [-4.0151, 40.7891], [-4.0139, 40.7887]] };

const scenarios: Record<SimulationScenario, Stage[]> = {
  urban: [urban], rural: [rural], motorway: [motorway], mountain: [mountain],
  border: [{ speed: 11, points: [[-1.774, 43.343], [-1.760, 43.347], [-1.744, 43.355]] }],
  tunnel: [urban, { speed: 5, gap: 82_000, points: [[-15.4251, 28.1336], [-15.4219, 28.1360]] }],
  repeat: [urban, { ...urban, gap: 65_000 }],
  distance: [urban, { speed: 1.6, gap: 10_800_000, points: [[-0.1281, 51.5082], [-0.1269, 51.5087]] },
    { speed: 1.6, gap: 28_800_000, points: [[-73.9903, 40.7359], [-73.9893, 40.7354]] }],
};

export function simulationCenter(scenario: SimulationScenario): [number, number] {
  return [...scenarios[scenario][0].points[0]];
}

export const simulationIntervalMs = 950;

export function simulatedRoute(startedAt: number, scenario: SimulationScenario): Fix[] {
  if (!__DEV__) return [];
  let timestamp = startedAt + 1;
  const fixes: Fix[] = [];
  for (const { points, speed, gap } of scenarios[scenario]) {
    timestamp += gap ?? 0;
    const [firstLongitude, firstLatitude] = points[0];
    fixes.push({ longitude: firstLongitude, latitude: firstLatitude, accuracy: 4, timestamp });
    for (let index = 1; index < points.length; index++) {
      const [a, b] = [points[index - 1], points[index]].map(([longitude, latitude]) => ({ longitude, latitude }));
      const length = distanceMeters(a, b);
      const interval = speed < 3 ? 7_000 : 3_000;
      const duration = length / speed * 1000;
      const steps = Math.max(1, Math.ceil(duration / interval));
      for (let step = 1; step <= steps; step++) {
        timestamp += Math.ceil(duration / steps);
        fixes.push({ ...interpolateOnSphere(a, b, step / steps), accuracy: 4, timestamp });
      }
    }
  }
  return fixes;
}
