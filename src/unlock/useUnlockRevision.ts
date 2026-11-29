// Refresca les fitxes i les capes quan el GPS ha confirmat canvis a SQLite.
import { useEffect, useState } from 'react';
import { subscribeUnlocks } from '../database/unlocks';
import type { ExplorationScope } from '../types/exploration';

export function useUnlockRevision(scope: ExplorationScope, onlyAwards = false) {
  const [revision, setRevision] = useState(0);
  useEffect(() => subscribeUnlocks((changedScope, added) => {
    if (changedScope === scope && (!onlyAwards || added.length)) setRevision((value) => value + 1);
  }), [scope, onlyAwards]);
  return revision;
}
