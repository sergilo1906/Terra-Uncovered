// Respecta el moviment reduït a la interfície i al mapa.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useAtlasSession } from '../services/ExplorationProvider';

export function useReducedMotion() {
  const { limitMotion } = useAtlasSession();
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let active = true;
    let changed = false;
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      changed = true;
      if (active) setReduced(enabled);
    });
    // Si arriba un canvi del sistema, la consulta inicial no l'ha de sobreescriure.
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active && !changed) setReduced(enabled);
    }).catch(() => undefined);
    return () => { active = false; listener.remove(); };
  }, []);
  return reduced || limitMotion;
}
