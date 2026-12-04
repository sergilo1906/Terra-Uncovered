// Models del catàleg públic. Les visites personals es guarden en una altra base de dades.
export interface CatalogFile {
  file: string;
  bytes: number;
  sha256: string;
}

interface CatalogCountry {
  id: string;
  name: string;
  zones: number;
  targetZones: number;
  areaKm2: number;
  status: string;
}

export interface CatalogManifest {
  version: number;
  rulesVersion: number;
  embedded: string[];
  countries: CatalogCountry[];
  world: CatalogFile;
  packs: Record<string, CatalogFile>;
  equivalences: Record<string, string[]>;
  sources: Record<string, { publisher: string; license: string; licenseUrl: string; version: string }>;
}

export interface TerritoryRow {
  id: string;
  kind: string;
  country: string;
  name: string;
  en: string;
  es: string;
  area: number;
  level: number;
  source: string;
  lon: number;
  lat: number;
  detail: string;
}

export interface Territory extends Omit<TerritoryRow, 'detail'> {
  detail: {
    continent?: string;
    sovereignty?: string;
    legacyId?: string;
    parent?: string | null;
    group?: string;
    regions?: string[];
    zones?: string[] | number;
    reference?: string | null;
    status?: string;
    capital?: string | null;
    type?: string;
  };
}

export function territory({ detail, id, kind, country, name, en, es, area, level, source, lon, lat }: TerritoryRow): Territory {
  return { id, kind, country, name, en, es, area, level, source, lon, lat, detail: JSON.parse(detail) as Territory['detail'] };
}

// Seguim només canvis d'identitat inequívocs. Una divisió o un cicle conserva la clau històrica.
export function currentCatalogId(id: string, source: CatalogManifest['equivalences']) {
  if (!Object.hasOwn(source, id)) return id;
  const visited = new Set<string>();
  let current = id;
  while (Object.hasOwn(source, current)) {
    const [next, ...others] = source[current];
    if (!next || others.length || visited.has(current)) return id;
    if (next === current) break;
    visited.add(current);
    current = next;
  }
  return current;
}

export function equivalents(id: string, source: CatalogManifest['equivalences']) {
  const current = currentCatalogId(id, source);
  return [current, ...Object.keys(source).filter((old) => old !== current && currentCatalogId(old, source) === current)];
}

export interface GeographicMatch {
  status: 'confirmed' | 'ambiguous' | 'unknown' | 'missing-detail' | 'unavailable';
  timestamp: number;
  country?: Territory;
  continent?: string;
  territories: Territory[];
  ambiguousKinds: string[];
  disputes?: string[];
}
