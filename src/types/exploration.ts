// Defineix les dades que comparteixen el GPS, SQLite i les pantalles.
export interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface Fix extends Coordinate {
  accuracy: number | null;
  timestamp: number;
  speed?: number | null;
  altitude?: number | null;
  altitudeAccuracy?: number | null;
}

export type TrackingMode = 'foreground' | 'background';
export type TrackingProfile = TrackingMode | 'battery';
export type GpsPower = 'balanced' | 'high' | 'saving';
export type ExplorationScope = 'real' | 'simulation';

export interface Trip {
  id: number;
  title: string | null;
  startedAt: number;
  endedAt: number | null;
  mode: TrackingMode;
  profile: TrackingProfile;
  pausedAt: number | null;
  recordingSince: number;
  taskErrorAt: number | null;
  automatic?: number;
  meters: number;
  newCells: number;
  newArea: number;
  areaCells: number;
  durationMs: number;
  notes: string;
}

export interface ProgressStats {
  cells: number;
  area: number;
  meters: number;
  trips: number;
  longest: number;
  countries: number;
  cities: number;
  days: number;
  recordMeters: number;
  durationMs: number;
  regions: number;
  activeWeeks: number;
  completedLongest: number;
}

export type PlaceKind = 'country' | 'region' | 'city';
export interface VisitedPlace {
  kind: PlaceKind;
  id: string;
  nameEn: string;
  nameEs: string;
}

export interface RoutePoint extends Coordinate {
  timestamp: number;
  segment: number;
}

export const markerCategories = ['home', 'favorite', 'viewpoint', 'nature', 'restaurant', 'historic', 'other'] as const;
export type MarkerCategory = typeof markerCategories[number];
export interface SavedMarker extends Coordinate {
  id: number;
  name: string;
  category: MarkerCategory;
}

export type GoalPeriod = 'day' | 'week' | 'month';
export type GoalMetric = 'meters' | 'area' | 'trips';
export interface PersonalGoal {
  period: GoalPeriod;
  metric: GoalMetric;
  target: number;
}

export interface Cell {
  id: string;
  latitude: number;
  longitude: number;
  area: number;
}

export interface Bounds {
  west: number;
  east: number;
  south: number;
  north: number;
}
