// Cadenes bilingües per als components 2.0 i els prototips interactius de la Fase 37.
import type { Language } from './strings';

export const designV2Copy: Record<Language, {
  studioTitle: string;
  studioSubtitle: string;
  demoWarning: string;
  galleryTab: string;
  prototypesTab: string;
  lightMode: string;
  darkMode: string;
  systemMode: string;
  tabs: { map: string; explore: string; memories: string; passport: string; profile: string };
  states: {
    loading: string;
    retry: string;
    dismiss: string;
    allow: string;
    granted: string;
    denied: string;
    selected: string;
  };
  stampStates: {
    visited: string;
    unlocked: string;
    historical: string;
    pending: string;
    completed: string;
  };
  trackingStates: {
    active: string;
    background: string;
    paused: string;
    searching: string;
    lowAccuracy: string;
    offline: string;
  };
}> = {
  es: {
    studioTitle: 'Estudio de Diseño 2.0',
    studioSubtitle: 'Prototipos UX/UI y galería de componentes · Datos ficticios',
    demoWarning: 'ENTORNO DE PROTOTIPO · DATOS FICTICIOS · NO MODIFICA PROGRESO NI GPS REAL',
    galleryTab: 'Galería',
    prototypesTab: 'Prototipos',
    lightMode: 'Claro',
    darkMode: 'Oscuro',
    systemMode: 'Sistema',
    tabs: { map: 'Mapa', explore: 'Explorar', memories: 'Recuerdos', passport: 'Pasaporte', profile: 'Perfil' },
    states: {
      loading: 'Cargando…',
      retry: 'Reintentar',
      dismiss: 'Descartar',
      allow: 'Permitir',
      granted: 'Permitido',
      denied: 'No permitido',
      selected: 'Seleccionado',
    },
    stampStates: {
      visited: 'Visitado físicamente',
      unlocked: 'Desbloqueado',
      historical: 'Recuerdo histórico',
      pending: 'Pendiente',
      completed: 'Completado',
    },
    trackingStates: {
      active: 'Explorando ahora',
      background: 'Exploración automática activa',
      paused: 'Exploración en pausa',
      searching: 'Buscando ubicación…',
      lowAccuracy: 'Precisión aproximada',
      offline: 'Atlas sin conexión',
    },
  },
  en: {
    studioTitle: 'Design Studio 2.0',
    studioSubtitle: 'UX/UI prototypes & component gallery · Fictional demo data',
    demoWarning: 'PROTOTYPE SANDBOX · FICTIONAL DATA · DOES NOT TOUCH REAL PROGRESS OR GPS',
    galleryTab: 'Gallery',
    prototypesTab: 'Prototypes',
    lightMode: 'Light',
    darkMode: 'Dark',
    systemMode: 'System',
    tabs: { map: 'Map', explore: 'Explore', memories: 'Memories', passport: 'Passport', profile: 'Profile' },
    states: {
      loading: 'Loading…',
      retry: 'Retry',
      dismiss: 'Dismiss',
      allow: 'Allow',
      granted: 'Allowed',
      denied: 'Denied',
      selected: 'Selected',
    },
    stampStates: {
      visited: 'Visited physically',
      unlocked: 'Unlocked',
      historical: 'Historical memory',
      pending: 'Pending',
      completed: 'Completed',
    },
    trackingStates: {
      active: 'Exploring now',
      background: 'Auto exploration on',
      paused: 'Exploration paused',
      searching: 'Finding location…',
      lowAccuracy: 'Approximate accuracy',
      offline: 'Offline atlas',
    },
  },
};
