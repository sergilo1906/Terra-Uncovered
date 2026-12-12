// Contracte de presentació per a la fase 39. Els esdeveniments porten claus, mai coordenades.
type PresentationBase = { id: string; first?: boolean };
export type AtlasPresentationEvent = PresentationBase & (
  | { kind: 'position-ready' }
  | { kind: 'physical-reveal'; revision: number; newAreaM2?: number; newDistanceMeters?: number }
  | { kind: 'territories-unlocked'; territoryIds: readonly string[] }
);

// El resum podrà recordar les claus presentades sense dependre de la geometria de la boira.
export type AtlasPresentation = {
  onEvent: (event: AtlasPresentationEvent) => void;
  wasPresented?: (id: string) => boolean;
};
