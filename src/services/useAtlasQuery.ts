// Executa una consulta de pantalla i descarta resultats que ja no corresponen a la vista.
import { useCallback, useEffect, useState } from 'react';

// També captura errors síncrons de la funció que prepara la consulta.
export async function resolveAtlasQuery<T>(load: (current: () => boolean) => Promise<T>, current: () => boolean):
  Promise<{ data: T; failed: false } | { data?: undefined; failed: true }> {
  try {
    return { data: await load(current), failed: false };
  } catch {
    return { failed: true };
  }
}

export function useAtlasQuery<T>(key: string, load: (current: () => boolean) => Promise<T>, revision?: string | number) {
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  const [result, setResult] = useState<{ key: string; data?: T; failed: boolean }>();
  useEffect(() => {
    let cancelled = false;
    // En reintentar, mostrem càrrega en lloc de conservar l'error anterior.
    // Les dades correctes de la mateixa vista poden continuar visibles.
    setResult((previous) => previous?.key === key && previous.failed ? undefined : previous);
    void resolveAtlasQuery(load, () => !cancelled).then((outcome) => {
      if (!cancelled) setResult({ key, ...outcome });
    });
    return () => { cancelled = true; };
  }, [key, load, revision, attempt]);

  return { data: result?.key === key ? result.data : undefined, failed: result?.key === key && result.failed,
    refresh };
}
