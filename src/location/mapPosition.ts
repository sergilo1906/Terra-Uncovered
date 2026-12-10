// Manté l'indicador de posició en memòria i el separa de les proves que revelen territori.
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import type { LocationSubscription } from 'expo-location';
import type { Fix } from '../types/exploration';
import { nativeFix } from './fixes';
import { lastMapLocation, mapPermission, watchMapLocation } from './tracking';

type Access = Awaited<ReturnType<typeof mapPermission>> | 'checking' | 'unavailable' | 'requesting';
type Position = { fix: Fix; source: 'cached' | 'live' };
type Failure = { issue: 'foregroundDenied' | 'gpsDisabled' | 'noPosition' };
type Result = Position | Failure;
type Snapshot = { access: Access; position?: Position; searching?: boolean; issue?: Failure };

export const recentMapPositionMs = 30_000;
export const mapPositionLifetimeMs = 300_000;
const empty: Snapshot = { access: 'checking' };
const listeners = new Set<() => void>();
let snapshot = empty;
let search: { user: boolean; cancel: () => void; observe: (fix: Fix) => void; result: Promise<Result> } | undefined;

function update(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const ignore = () => () => undefined;
const current = () => snapshot;
const hidden = () => empty;

export function useMapPosition(visible: boolean) {
  return useSyncExternalStore(visible ? subscribe : ignore, visible ? current : hidden);
}

function mapAllowed(access: Access) {
  return access === 'precise' || access === 'approximate';
}

function publish(fix: Fix, source: Position['source']) {
  if (!mapAllowed(snapshot.access)) return;
  const previous = snapshot.position;
  if (previous && (previous.fix.timestamp > fix.timestamp ||
    (previous.fix.timestamp === fix.timestamp && (previous.source === 'live' || source === 'cached') &&
      (previous.fix.accuracy ?? Infinity) <= (fix.accuracy ?? Infinity)))) return;
  update({ ...snapshot, position: { fix, source }, issue: undefined });
}

export function showDeliveredPosition(fix: Fix) {
  if (Date.now() - fix.timestamp > recentMapPositionMs) return;
  if (search) search.observe(fix);
  else publish(fix, 'live');
}

export function cancelMapPosition(clear = false) {
  search?.cancel();
  if (clear) update(empty);
}

export function locateForMap(user = true): Promise<Result> {
  if (search && (search.user || !user)) return search.result;
  search?.cancel();
  let running = true;
  let watch: LocationSubscription | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolve!: (value: Result) => void;
  const result = new Promise<Result>((finish) => { resolve = finish; });
  const missing = { issue: 'noPosition' } as const;

  function finish(value?: Result, cancelled = false) {
    if (!running) return;
    running = false;
    clearTimeout(timer);
    watch?.remove();
    search = undefined;
    const position = snapshot.position;
    const found = value ?? (position && Date.now() - position.fix.timestamp <= mapPositionLifetimeMs ? position : missing);
    if (!cancelled) update({ ...snapshot, searching: false, issue: 'issue' in found ? found : undefined });
    resolve(found);
  }

  const started = Date.now();
  function observe(fix: Fix) {
    if (!running || !mapAllowed(snapshot.access)) return;
    publish(fix, fix.timestamp >= started ? 'live' : 'cached');
    const position = snapshot.position;
    if (position?.source === 'live' &&
      (snapshot.access === 'approximate' || (position.fix.accuracy ?? Infinity) <= 50)) finish();
  }

  search = { user, result, observe, cancel: () => finish(missing, true) };
  void (async () => {
    const previous = snapshot.position;
    const previousAccess = snapshot.access;
    update({ access: user && !mapAllowed(previousAccess) ? 'requesting' : 'checking', searching: true });
    const access = await mapPermission(user);
    if (!running) return;
    if (!mapAllowed(access)) {
      update({ access });
      finish({ issue: access === 'gpsDisabled' ? 'gpsDisabled' : 'foregroundDenied' });
      return;
    }

    // Revalidem permisos abans de tornar a mostrar una lectura de memòria. En perdre la precisió també la descartem.
    update({ access, searching: true });
    if (previous && previousAccess === access && Date.now() - previous.fix.timestamp <= mapPositionLifetimeMs) {
      publish(previous.fix, 'cached');
    }
    void lastMapLocation(mapPositionLifetimeMs).then((last) => {
      if (!running || !last) return;
      const fix = nativeFix(last, Date.now(), mapPositionLifetimeMs, Platform.OS);
      if (fix) publish(fix, 'cached');
    }).catch(() => undefined);

    // El límit deixa temps per mostrar una lectura provisional fins i tot si el GPS encara no és prou precís.
    timer = setTimeout(() => finish(), 8_000);
    const subscription = await watchMapLocation(access === 'precise', (location) => {
      if (!running) return;
      const fix = nativeFix(location, Date.now(), recentMapPositionMs, Platform.OS);
      if (!fix) return;
      observe(fix);
    }, () => {
      // Si el sensor falla, el termini encara permet recuperar la darrera lectura del sistema.
      if (snapshot.position) finish();
    });
    if (running) watch = subscription;
    else subscription.remove();
  })().catch(() => {
    if (!running) return;
    if (!mapAllowed(snapshot.access)) update({ access: 'unavailable' });
    if (timer === undefined || snapshot.position) finish();
  });
  return result;
}
