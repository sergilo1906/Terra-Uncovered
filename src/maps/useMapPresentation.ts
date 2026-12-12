// Emet només fets que la vista ha rebut. La deduplicació entre sessions correspon al futur resum.
import { useEffect, useRef } from 'react';
import type { AtlasPresentation, AtlasPresentationEvent } from './mapPresentation';

export function useMapPresentation(presentation: AtlasPresentation | undefined, active: boolean, epoch: number,
  liveFix: boolean, revision?: number, territories?: readonly string[]) {
  const reported = useRef({ epoch, position: false, revision: -1, awards: new Set<string>() });
  useEffect(() => {
    if (!active || !presentation) return;
    if (reported.current.epoch !== epoch) reported.current = { epoch, position: false, revision: -1, awards: new Set() };
    const seen = reported.current;
    const publish = (event: AtlasPresentationEvent) => {
      if (!presentation.wasPresented?.(event.id)) presentation.onEvent(event);
    };
    if (liveFix && !seen.position) {
      seen.position = true;
      publish({ id: `position:${epoch}`, kind: 'position-ready' });
    }
    if (revision !== undefined && revision > seen.revision) {
      seen.revision = revision;
      // Una revisió és una clau transitòria; la fase següent podrà aportar IDs persistents i metres validats.
      publish({ id: `reveal:${epoch}:${revision}`, kind: 'physical-reveal', revision });
    }
    const unlocked = territories?.filter((id) => !seen.awards.has(id));
    if (unlocked?.length) {
      for (const id of unlocked) seen.awards.add(id);
      publish({ id: `awards:${epoch}:${[...unlocked].sort().join(',')}`, kind: 'territories-unlocked', territoryIds: unlocked });
    }
  }, [presentation, active, epoch, liveFix, revision, territories]);
}
