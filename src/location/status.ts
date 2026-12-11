// Converteix les proves de captura en un estat llegible, sense assumir que una tasca registrada rep punts.
import type { gpsSnapshot } from '../database/gpsInbox';
import { MAX_GPS_ACCURACY_METERS } from '../exploration/config';
import { useEffect, useState } from 'react';
import { type CapturePhase, useCapturePhase } from './captureState';

type Snapshot = Awaited<ReturnType<typeof gpsSnapshot>> | undefined;
export function trackingState(gps: Snapshot, desired: boolean, paused: boolean, now: number, native?: CapturePhase) {
  if (paused && desired) return 'paused';
  if (!desired) return 'off';
  if (native === 'starting' || native === 'recovering') return native;
  if (native === 'approximate' || gps?.error === 'gpsApproximate') return 'approximate';
  if (native === 'gpsDisabled' || gps?.error === 'gpsDisabled') return 'disabled';
  if (native === 'permission') return 'permission';
  if (gps?.error === 'foregroundDenied' || gps?.error === 'backgroundDenied') return 'permission';
  if (native === 'recoverable' || gps?.error === 'trackingError') return 'recoverable';
  if (gps?.error) return 'stopped';
  if (gps?.motion.activity === 'airborne' && now - (gps.last_received ?? 0) < 65_000) return 'airborne';
  if (gps?.pending) return 'pending';
  if (gps?.accuracy != null && gps.accuracy > MAX_GPS_ACCURACY_METERS && now - (gps.last_received ?? 0) < 65_000) return 'imprecise';
  if (native === 'interrupted') return 'stopped';
  if (gps?.last_valid && gps.last_valid >= gps.enabled_at && now - gps.last_valid <= 65_000) {
    if (native === 'unconfigured' || native === 'paused') return 'searching';
    if (gps.motion.mode === 'resting') return 'low';
    return gps.idle_since != null ? 'idle' : native === 'background' ? 'recentBackground' : native === 'foreground' ? 'recentForeground' : 'recent';
  }
  if (gps?.last_valid || (gps?.enabled_at && now - gps.enabled_at > 65_000)) return 'stopped';
  return 'searching';
}

export function useTrackingState(gps: Snapshot, desired: boolean, paused: boolean, visible: boolean) {
  const native = useCapturePhase();
  const [clock, setClock] = useState(() => Date.now());
  // Una mostra imprecisa posterior també té la seva pròpia caducitat.
  const last = Math.max(gps?.last_valid ?? 0, gps?.last_received ?? 0, gps?.enabled_at ?? 0);
  useEffect(() => {
    if (!visible || !desired || paused || !last) return;
    const timer = setTimeout(() => setClock(Date.now()), Math.max(0, last + 65_100 - Date.now()));
    return () => clearTimeout(timer);
  }, [last, visible, desired, paused]);
  return trackingState(gps, desired, paused, Math.max(clock, gps?.last_received ?? 0, gps?.last_valid ?? 0), native);
}
