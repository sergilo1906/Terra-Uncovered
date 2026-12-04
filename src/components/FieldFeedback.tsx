// La vibració és optativa, local i reservada a moments significatius en primer pla.
import * as Haptics from 'expo-haptics';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { getPreference, savePreference } from '../database/preferences';
import { useExploration } from '../services/ExplorationProvider';

const preference = 'hapticFeedback';
const meaningfulArea = 25_000;
const cooldown = 18_000;
const feedback = createContext<{ enabled: boolean; busy: boolean; failed: boolean; change: (value: boolean) => void }>({
  enabled: false, busy: true, failed: false, change: () => undefined,
});

export function useFieldFeedback() { return useContext(feedback); }

export function FieldFeedback({ children }: PropsWithChildren) {
  const { scope, fogEpoch, stats, unlockedBadges, trip, trackingPaused, appActive, gps } = useExploration();
  const movingFast = ['vehicle', 'rail', 'airborne'].includes(gps?.motion.activity ?? '');
  const [enabled, setEnabled] = useState(false);
  const [loadedEpoch, setLoadedEpoch] = useState<number>();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = working || loadedEpoch !== fogEpoch;
  const saving = useRef(false);
  const last = useRef<{ epoch: number; area: number; ids: readonly string[] } | undefined>(undefined);
  const vibrationAt = useRef(0);
  useEffect(() => {
    let active = true;
    void getPreference(preference).then((value) => {
      if (active && !saving.current) { setEnabled(value === 'true'); setFailed(false); }
    }).catch(() => { if (active && !saving.current) setFailed(true); })
      .finally(() => { if (active) setLoadedEpoch(fogEpoch); });
    return () => { active = false; };
  }, [fogEpoch]);

  useEffect(() => {
    if (loadedEpoch !== fogEpoch || !enabled || scope !== 'real' || !appActive || AppState.currentState !== 'active' || movingFast) {
      last.current = undefined;
      return;
    }
    const previous = last.current;
    const same = previous?.epoch === fogEpoch;
    const mayDiscover = trip?.profile === 'foreground' && !trackingPaused;
    // En obrir l'atles o tornar del fons prenem el progrés existent com a punt de partida.
    const progress = { epoch: fogEpoch, area: same && mayDiscover ? previous.area : stats.area, ids: unlockedBadges };
    last.current = progress;
    const now = Date.now();
    if (!same || now - vibrationAt.current < cooldown) return;
    const earned = unlockedBadges !== previous.ids && unlockedBadges.some((id) => !previous.ids.includes(id));
    const uncovered = mayDiscover && stats.area - progress.area >= meaningfulArea;
    if (!earned && !uncovered) return;
    progress.area = stats.area;
    vibrationAt.current = now;
    const pulse = Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(earned ? Haptics.AndroidHaptics.Confirm : Haptics.AndroidHaptics.Segment_Frequent_Tick)
      : earned ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void pulse.catch(() => undefined);
  }, [scope, fogEpoch, stats.area, unlockedBadges, enabled, trip?.profile, trackingPaused, movingFast, appActive, loadedEpoch]);

  const change = useCallback((value: boolean) => {
    if (busy || saving.current) return;
    saving.current = true;
    setWorking(true);
    setFailed(false);
    void savePreference(preference, String(value)).then(() => setEnabled(value))
      .catch(() => setFailed(true)).finally(() => { saving.current = false; setWorking(false); });
  }, [busy]);
  const preferences = useMemo(() => ({ enabled, busy, failed, change }), [enabled, busy, failed, change]);

  return <feedback.Provider value={preferences}>{children}</feedback.Provider>;
}
