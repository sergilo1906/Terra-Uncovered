// Executa una consulta de pantalla i descarta resultats que ja no corresponen a la vista.
import { useCallback, useEffect, useMemo, useState } from 'react';

type Loader<T> = (current: () => boolean) => Promise<T>;
type Outcome<T> = { data: T; failed: false } | { data?: undefined; failed: true };

// També captura errors síncrons de la funció que prepara la consulta.
export async function resolveAtlasQuery<T>(load: Loader<T>, current: () => boolean): Promise<Outcome<T> | undefined> {
  if (!current()) return;
  try {
    const data = await load(current);
    if (current()) return { data, failed: false };
  } catch {
    if (current()) return { failed: true };
  }
}

export function useAtlasQuery<T>(key: string, load: Loader<T>, revision?: string | number, enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  const request = useMemo(() => ({ key, load, revision, enabled, attempt }), [key, load, revision, enabled, attempt]);
  const [result, setResult] = useState<{ request: typeof request; outcome: Outcome<T> }>();
  useEffect(() => {
    if (!request.enabled) return;
    let active = true;
    void Promise.resolve().then(() => resolveAtlasQuery(request.load, () => active)).then((outcome) => {
      if (active && outcome) setResult({ request, outcome });
    });
    return () => { active = false; };
  }, [request]);

  // El reintent amaga l'error al moment. Només les dades de la mateixa vista es poden mostrar mentre recarreguem.
  const settled = result?.request === request;
  return { data: result?.request.key === key ? result.outcome.data : undefined,
    failed: settled && result.outcome.failed, loading: enabled && !settled,
    refresh };
}
