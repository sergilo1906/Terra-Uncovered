// Respecta el moviment reduït a la interfície i al mapa.
import { useAtlasSession } from '../services/ExplorationProvider';
import { useSystemMotion } from './useSystemMotion';

export function useReducedMotion() {
  const { limitMotion } = useAtlasSession();
  return useSystemMotion() || limitMotion;
}
