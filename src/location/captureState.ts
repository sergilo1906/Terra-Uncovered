// L'estat d'execució es llegeix a part de la preferència i de l'última mostra desada.
import { useSyncExternalStore } from 'react';

export type CapturePhase = 'unconfigured' | 'starting' | 'recovering' | 'foreground' | 'background' | 'paused'
  | 'permission' | 'approximate' | 'gpsDisabled' | 'interrupted' | 'recoverable';

let phase: CapturePhase = 'unconfigured';
const listeners = new Set<() => void>();

export function setCapturePhase(next: CapturePhase) {
  if (next === phase) return;
  phase = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const capturePhase = () => phase;
export const useCapturePhase = () => useSyncExternalStore(subscribe, capturePhase);
