// Una preferència només canvia la presentació. El registre de GPS no en depèn.
export const views = ['exploration', 'physical', 'territories'] as const;
export type AtlasView = typeof views[number];
export const cameras = ['free', 'follow', 'course'] as const;
export type CameraMode = typeof cameras[number];
export const defaultFilters = { pendingPlaces: false, confirmedPlaces: true, capitals: true,
  personalPins: true, frontiers: true, physical: true };
export type AtlasFilters = typeof defaultFilters;
export const filterKeys = Object.keys(defaultFilters) as (keyof AtlasFilters)[];
export const displayPreference = 'atlasDisplay';
export const mapEffectsPreference = 'atlasDiscoveryEffects';

export function mapPreferences(raw?: string | null): { view: AtlasView; filters: AtlasFilters } {
  try {
    const saved = JSON.parse(raw ?? '{}') as { view?: AtlasView; filters?: Partial<AtlasFilters> } | null;
    const filters = { ...defaultFilters };
    for (const key of filterKeys) {
      const value = saved?.filters?.[key];
      if (typeof value === 'boolean') filters[key] = value;
    }
    const view = saved?.view && views.includes(saved.view) ? saved.view : 'exploration';
    if (view === 'physical') filters.physical = true;
    return { view, filters };
  } catch { return { view: 'exploration', filters: { ...defaultFilters } }; }
}
