// Respecta el moviment reduït a la interfície i al mapa.
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useAtlasSession } from '../services/ExplorationProvider';
import { reducedMotionPreference } from './reducedMotionPreference';

const systemMotion = reducedMotionPreference(
  () => AccessibilityInfo.isReduceMotionEnabled(),
  (changed) => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', changed);
    return () => subscription.remove();
  },
);
const startupMotion = () => true;

export function useReducedMotion() {
  const { limitMotion } = useAtlasSession();
  return useSyncExternalStore(systemMotion.subscribe, systemMotion.snapshot, startupMotion) || limitMotion;
}
