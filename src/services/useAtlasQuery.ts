// Executa una consulta de pantalla i descarta resultats que ja no corresponen a la vista.
import { useCallback, useEffect, useState } from 'react';

export function useAtlasQuery<T>(key: string, load: (current: () => boolean) => Promise<T>, revision?: string | number, enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  const [result, setResult] = useState<{ key: string; data?: T; failed: boolean }>();
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    // Així també capturem els errors que es produeixen abans que el carregador retorni una promesa.
    void Promise.resolve().then(() => !cancelled ? load(() => !cancelled) : undefined).then((data) => {
      if (!cancelled) setResult({ key, data, failed: false });
    }).catch(() => {
      if (!cancelled) setResult({ key, failed: true });
    });
    return () => { cancelled = true; };
  }, [key, load, revision, attempt, enabled]);

  return { data: result?.key === key ? result.data : undefined, failed: result?.key === key && result.failed,
    refresh };
}
