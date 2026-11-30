// La vibració és optativa, local i reservada a moments significatius en primer pla.
import * as Haptics from 'expo-haptics';
import { createContext, type PropsWithChildren, useContext, useEffect, useRef, useState } from 'react';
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
  const { scope, fogEpoch, stats, unlockedBadges, trip, trackingPaused, welcomed, gps } = useExploration();
  const movingFast = ['vehicle', 'rail', 'airborne'].includes(gps?.motion.activity ?? '');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const last = useRef<{ key: string; area: number; ids: Set<string>; vibrationAt: number } | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void getPreference(preference).then((value) => { if (active) setEnabled(value === 'true'); })
      .catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [welcomed, fogEpoch]);

  useEffect(() => {
    const key = `${scope}:${fogEpoch}:${enabled}`;
    const previous = last.current;
    const same = previous?.key === key;
    const now = Date.now();
    const inForeground = AppState.currentState === 'active';
    const mayDiscover = inForeground && trip?.profile === 'foreground' && !trackingPaused;
    last.current = { key, area: same && mayDiscover ? previous.area : stats.area, ids: new Set(unlockedBadges), vibrationAt: previous?.vibrationAt ?? 0 };
    if (!same || !enabled || scope !== 'real' || !inForeground || movingFast || now - previous.vibrationAt < cooldown) return;
    const earned = unlockedBadges.some((id) => !previous.ids.has(id));
    const uncovered = mayDiscover && stats.area - previous.area >= meaningfulArea;
    if (!earned && !uncovered) return;
    last.current.area = stats.area;
    last.current.vibrationAt = now;
    const pulse = Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(earned ? Haptics.AndroidHaptics.Confirm : Haptics.AndroidHaptics.Segment_Frequent_Tick)
      : earned ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void pulse.catch(() => undefined);
  }, [scope, fogEpoch, stats.area, unlockedBadges, enabled, trip?.profile, trackingPaused, movingFast]);

  function change(value: boolean) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    void savePreference(preference, String(value)).then(() => setEnabled(value))
      .catch(() => setFailed(true)).finally(() => setBusy(false));
  }

  return <feedback.Provider value={{ enabled, busy, failed, change }}>{children}</feedback.Provider>;
}
