// Etiquetes del directori, la cerca i els objectius propers.
import type { MarkerCategory } from '../types/exploration';
import type { StringKey } from './strings';

export const markerLabels: Record<MarkerCategory, StringKey> = {
  home: 'markerHome', favorite: 'markerFavorite', viewpoint: 'markerViewpoint', nature: 'markerNature',
  restaurant: 'markerRestaurant', historic: 'markerHistoric', other: 'markerOther',
};

export const discoveryWords = {
  es: {
    world: 'Directorio mundial', countries: 'Países y territorios', divisions: 'Divisiones y zonas',
    browseDivisions: 'Ver divisiones y zonas', relatedPlaces: 'Consultar lugares del territorio',
    browsePlaces: 'Consultar lugares del país', territory: 'Territorio', details: 'Ficha territorial',
    continent: 'Continente', all: 'Todos', more: 'Página siguiente', previous: 'Página anterior', lastTrips: 'Objetivos de otros viajes',
    selectedCountry: 'País o territorio', chooseCountry: 'Elegir país', totalArea: 'Superficie territorial',
    catalogCoverage: 'La búsqueda abarca los nombres del catálogo mundial y el detalle instalado.',
    catalogUnavailable: 'El detalle de este catálogo no está disponible para instalación.',
    shortSearch: 'Escribe al menos dos caracteres para buscar.', inside: 'Ubicación reciente',
    simulationPosition: 'Ubicación de la simulación', nearbyOnly: 'Hasta 25 km en línea recta',
    historicalVisit: 'Visita guardada', placeSearch: 'Buscar lugares en este país',
    differentMethods: 'Completa cualquiera de las vías disponibles para desbloquear este territorio.',
    roleNation: 'País soberano', roleEntity: 'Entidad cartográfica', group: 'Agrupación de exploración',
    latest: 'Últimos territorios visitados', own: 'Progreso propio', geographicArea: 'Área del catálogo',
    missingLandmarks: 'El catálogo disponible no contiene suficientes lugares acreditables.',
    landmarkEvidence: 'Mantén muestras GPS válidas dentro del área de visita.',
    revealBy: 'Revelado en el mapa', noLocalObjectives: 'Consulta las divisiones, los lugares y los objetivos cercanos.',
    references: 'Referencias geográficas', objectives: 'Objetivos del territorio',
    missingLandmark: (count: string) => `Por visitar · ${count} lugares emblemáticos`,
    missingSubdivision: (count: string) => `Diversidad pendiente · ${count} subdivisiones`,
  },
  en: {
    world: 'World directory', countries: 'Countries and territories', divisions: 'Divisions and zones',
    browseDivisions: 'Browse divisions and zones', relatedPlaces: 'Browse places in this territory',
    browsePlaces: 'Browse places in this country', territory: 'Territory', details: 'Territory record',
    continent: 'Continent', all: 'All', more: 'Next page', previous: 'Previous page', lastTrips: 'Goals from earlier trips',
    selectedCountry: 'Country or territory', chooseCountry: 'Choose a country', totalArea: 'Territory area',
    catalogCoverage: 'Search covers names in the world catalog and the details installed on this device.',
    catalogUnavailable: 'A detailed catalog is unavailable for installation.',
    shortSearch: 'Enter at least two characters to search.', inside: 'Recent location',
    simulationPosition: 'Simulated location', nearbyOnly: 'Within 25 km in a straight line',
    historicalVisit: 'Saved visit', placeSearch: 'Search for places in this country',
    differentMethods: 'Complete any of the available routes to unlock this territory.',
    roleNation: 'Sovereign country', roleEntity: 'Mapped entity', group: 'Exploration area',
    latest: 'Recently visited territories', own: 'Own progress', geographicArea: 'Catalog area',
    missingLandmarks: 'The available catalog has too few places with confirmed visit areas.',
    landmarkEvidence: 'Maintain valid GPS samples inside the visit area.',
    revealBy: 'Revealed on the map', noLocalObjectives: 'Browse its divisions, places and nearby objectives.',
    references: 'Geographic references', objectives: 'Territory objectives',
    missingLandmark: (count: string) => `To visit · ${count} landmarks`,
    missingSubdivision: (count: string) => `Remaining variety · ${count} subdivisions`,
  },
};
