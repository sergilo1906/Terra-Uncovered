// Proporciona una ruta controlada per provar l'atles en una compilació de desenvolupament.
import type { Fix } from '../types/exploration';

const route = [
  [-15.43675, 28.12611], [-15.43648, 28.12634], [-15.43618, 28.12659],
  [-15.43593, 28.12683], [-15.43570, 28.12706], [-15.43563, 28.12732],
  [-15.43555, 28.12755], [-15.43526, 28.12758], [-15.43497, 28.12750],
  [-15.43473, 28.12739], [-15.43452, 28.12725], [-15.43435, 28.12701],
] as const;

export const simulationCenter: [number, number] = [...route[0]];
export const simulationIntervalMs = 1_250;

export function simulatedRoute(startedAt: number): Fix[] {
  if (!__DEV__) return [];
  return route.map(([longitude, latitude], index) => ({
    latitude, longitude, accuracy: 5, timestamp: startedAt + index * simulationIntervalMs,
  }));
}
