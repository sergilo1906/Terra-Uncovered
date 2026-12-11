// Comparteix la preferència nativa amb l'estudi i amb Terra sense accedir al progrés.
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';
import { reducedMotionPreference } from './reducedMotionPreference';

const systemMotion = reducedMotionPreference(
  () => AccessibilityInfo.isReduceMotionEnabled(),
  (changed) => {
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', changed);
    return () => subscription.remove();
  },
);
const startupMotion = () => true;

export function useSystemMotion() {
  return useSyncExternalStore(systemMotion.subscribe, systemMotion.snapshot, startupMotion);
}
