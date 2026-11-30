// La làmina consulta els contorns del catàleg i es dibuixa sense cap petició de tesel·les.
import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { FeatureCollection, Geometry } from 'geojson';
import { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ReadState } from '../components/Editorial';
import { palette, radius, space, typography } from '../components/theme';
import { countryPreview } from '../geography/catalog';
import { experience } from '../i18n/experience';
import { getLandmark } from '../landmarks/catalog';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { TerritoryProgress } from '../services/discoverAtlas';
import { wrapLongitude } from '../utils/geo';
import { atlas } from './atlasPalette';
import { atlasTerritoryBounds } from './unlockGeometry';

const plateStyle = { version: 8 as const, sources: {},
  layers: [{ id: 'paper', type: 'background' as const, paint: { 'background-color': atlas.light } }] };

export function CountryPlate({ country }: { country: TerritoryProgress }) {
  const { lang, t, fogEpoch } = useAtlasSession();
  const words = experience[lang];
  const { id, lon, country: code } = country.entry;
  const capitalId = country.entry.detail.capital;
  const load = useCallback(async () => {
    const [geometry, bounds, capital] = await Promise.all([
      countryPreview(code), atlasTerritoryBounds(id, lon), capitalId ? getLandmark(capitalId, code) : null,
    ]);
    return { geometry, bounds, capital };
  }, [capitalId, code, id, lon]);
  const query = useAtlasQuery(`${id}:${fogEpoch}`, load);
  const data = query.data;
  const shapes = useMemo<FeatureCollection<Geometry, { role: string }>>(() => {
    const completed = new Set(country.completedZoneIds);
    const features: FeatureCollection<Geometry, { role: string }>['features'] = (data?.geometry ?? []).map(({ entry, geometry }) => ({
      type: 'Feature', geometry, properties: { role: entry.kind === 'country' ? 'country' : completed.has(entry.id) ? 'completed'
        : country.saved ? 'inherited' : 'pending' },
    }));
    if (data?.capital) features.push({ type: 'Feature', geometry: { type: 'Point',
      coordinates: [lon + wrapLongitude(data.capital.lon - lon), data.capital.lat] }, properties: { role: 'capital' } });
    return { type: 'FeatureCollection', features };
  }, [data, country.completedZoneIds, country.saved, lon]);
  if (!data) return <ReadState loading={t.loadingMap} failed={query.failed ? words.zoneMapMissing : undefined}
    retry={{ label: t.retry, onPress: query.refresh }} dark={false} />;
  if (!data.bounds || !shapes.features.length) return <Text style={typography.small}>{words.zoneMapMissing}</Text>;
  return <View style={styles.plate}>
    <View style={styles.map}>
      <Map mapStyle={plateStyle} style={StyleSheet.absoluteFill} androidView="texture" attribution={false} logo={false} compass={false}
        dragPan={false} touchZoom={false} touchRotate={false} touchPitch={false} doubleTapZoom={false}
        accessibilityLabel={`${words.zoneMap} · ${country.entry[lang]}`}>
        <Camera initialViewState={{ bounds: data.bounds, padding: { top: 20, bottom: 20, left: 24, right: 24 } }} />
        <GeoJSONSource id="country-plate" data={shapes}>
          <Layer id="country-wash" type="fill" paint={{ 'fill-color': ['match', ['get', 'role'],
            'completed', palette.moss, 'inherited', atlas.reward, 'pending', atlas.shade, atlas.paper],
          'fill-opacity': 0.9 }} />
          <Layer id="country-incision" type="line" paint={{ 'line-color': atlas.ink, 'line-width': 1, 'line-opacity': 0.8 }} />
          <Layer id="country-capital" type="circle" filter={['==', ['get', 'role'], 'capital']} paint={{
            'circle-color': palette.rust, 'circle-radius': 4, 'circle-stroke-color': atlas.light, 'circle-stroke-width': 1.3,
          }} />
        </GeoJSONSource>
      </Map>
    </View>
    <Text style={typography.small}>{[data.capital ? `${words.capitals} · ${data.capital[lang]}` : undefined,
      'Natural Earth'].filter(Boolean).join(' · ')}</Text>
  </View>;
}

const styles = StyleSheet.create({
  plate: { gap: space.sm },
  map: { height: 212, overflow: 'hidden', borderRadius: radius.small, borderColor: palette.border, borderWidth: StyleSheet.hairlineWidth, backgroundColor: atlas.light },
});
