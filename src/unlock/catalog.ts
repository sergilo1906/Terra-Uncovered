// Agafa els objectius i els límits publicats. Una fitxa informativa no és una visita vàlida.
import { catalogRevision, geographyManifest, landmarkManifest, packageStatus, territoryEntry, worldZones } from '../geography/catalog';
import { currentCatalogId, equivalents } from '../geography/model';
import { landmarkInfo, territoryLandmarks } from '../landmarks/catalog';
import { rulesForTerritory } from './rules';

const definitions = new Map<string, Promise<UnlockDefinition | null>>();

export function unlockDefinition(id: string) {
  id = currentCatalogId(id, geographyManifest.equivalences);
  const code = id.split(':')[1];
  if (!code) return Promise.resolve(null);
  const key = `${id}:${packageStatus(code)}:${catalogRevision(code)}:${packageStatus(code, 'landmarks')}:${catalogRevision(code, 'landmarks')}`;
  const previous = definitions.get(key);
  if (previous) return previous;
  const reading = readDefinition(id).catch((error) => {
    if (definitions.get(key) === reading) definitions.delete(key);
    throw error;
  });
  definitions.set(key, reading);
  if (definitions.size > 120) definitions.delete(definitions.keys().next().value!);
  return reading;
}

async function readDefinition(id: string) {
  const entry = await territoryEntry(id);
  if (!entry) return null;
  const catalog = await territoryLandmarks(entry.country, id);
  const completePlaces = ['bundled', 'installed'].includes(packageStatus(entry.country, 'landmarks'));
  const references = (catalog?.references ?? []).filter((place) => place.dwell > 0 && landmarkInfo(place).roles[id]?.eligible);
  const targets = (catalog?.places ?? []).filter(({ eligible, dwell }) => eligible && dwell > 0);
  const partitions = new Set(targets.map(({ subdivision }) => subdivision).filter(Boolean));
  const storedZones = entry.kind === 'country' ? await worldZones(entry.country) ?? [] : [];
  const zones = [...new Map(storedZones.map((zone) => {
    const id = currentCatalogId(zone.id, geographyManifest.equivalences);
    return [id, id === zone.id ? zone : { ...zone, id }];
  })).values()];
  // El detall mundial només inclou una selecció de llocs. No rebaixem un objectiu amb una llista parcial.
  const rules = rulesForTerritory(id, entry.kind, entry.area, completePlaces ? targets.length : 0, partitions.size,
    references[0] && landmarkInfo(references[0]).population);
  return { entry, references, targets, rules, zones, catalogReady: completePlaces,
    territoryKeys: equivalents(id, geographyManifest.equivalences),
    placeKeys: (place: string) => equivalents(place, landmarkManifest.equivalences) };
}

export type UnlockDefinition = NonNullable<Awaited<ReturnType<typeof readDefinition>>>;
