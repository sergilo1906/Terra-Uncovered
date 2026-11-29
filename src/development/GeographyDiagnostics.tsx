// L'atles de laboratori permet contrastar la pertinença GPS i les divisions exportades.
import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { atlasFields } from '../components/AtlasFields';
import { foundation, palette, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { catalogPreview, geographyManifest } from '../geography/catalog';
import { locateTerritories } from '../geography/locate';
import type { GeographicMatch } from '../geography/model';
import { makeLocalAtlasStyle } from '../maps/atlasStyle';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';

export function GeographyDiagnostics() {
  const { t, lang, fix } = useExploration();
  const router = useRouter();
  const [country, selectCountry] = useState('IRL');
  const [input, setInput] = useState('');
  const [located, setLocated] = useState<GeographicMatch>();
  const [active, showRegions] = useState(true);
  const load = useCallback(async () => await catalogPreview(country) ?? await catalogPreview('world', country), [country]);
  const { data, failed } = useAtlasQuery(country, load);
  const atlas = useMemo(() => makeLocalAtlasStyle(), []);
  useEffect(() => {
    if (!fix) return;
    let stale = false;
    void locateTerritories(fix).then((match) => { if (!stale) setLocated(match); });
    return () => { stale = true; };
  }, [fix]);
  const row = geographyManifest.countries.find(({ id }) => id === `country:${country}`);
  const zoom = Math.max(2, Math.min(14, 11 - Math.log10(Math.max(row?.areaKm2 ?? 1_000_000, 0.1))));
  const features = data?.features.features.filter(({ properties }) => properties.kind === 'zone');

  return <Page title={lang === 'es' ? 'Diagnóstico territorial' : 'Territory diagnostics'} standalone profile={false} back={() => router.back()}>
    <Panel>
      <Text style={typography.eyebrow}>Natural Earth · geoBoundaries · ICGC</Text>
      <TextInput style={atlasFields.input} value={input} onChangeText={setInput} accessibilityLabel="ISO"
        placeholder={country} placeholderTextColor={palette.muted} autoCapitalize="characters" maxLength={12} />
      <View style={foundation.actions}>
        {['IRL', 'ESP', 'USA', 'VAT', 'JPN', 'RUS'].map((code) => <Action key={code} label={code} compact secondary
          onPress={() => selectCountry(code)} />)}
        <Action label={lang === 'es' ? 'Mostrar país' : 'Show country'} compact onPress={() => selectCountry(input.trim().toUpperCase() || country)} />
        <Action label={active ? (lang === 'es' ? 'Ocultar regiones' : 'Hide regions') : (lang === 'es' ? 'Mostrar regiones' : 'Show regions')}
          compact secondary onPress={() => showRegions(!active)} />
      </View>
      {!!row && <Text style={typography.body}>{row.name} · {row.areaKm2} km² · {row.zones}/{row.targetZones}</Text>}
    </Panel>
    {data?.center ? <View style={styles.map}>
      <Map key={country} mapStyle={atlas} style={StyleSheet.absoluteFill} logo={false} attribution={false} androidView="texture">
        <Camera initialViewState={{ center: data.center, zoom }} />
        <GeoJSONSource id="territory-diagnostic" data={data.features}>
          <Layer id="territory-zones" type="fill" filter={['==', ['get', 'kind'], 'zone']}
            paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': 0.55 }} />
          <Layer id="territory-country-outline" type="line" filter={['==', ['get', 'kind'], 'country']}
            paint={{ 'line-color': '#332624', 'line-width': 2.5 }} />
          {active && <Layer id="territory-regions" type="line" filter={['all', ['!=', ['get', 'kind'], 'zone'],
            ['!=', ['get', 'kind'], 'country'], ['!=', ['get', 'kind'], 'reference']]}
            paint={{ 'line-color': '#365d51', 'line-width': 1.2 }} />}
          <Layer id="territory-references" type="circle" filter={['==', ['get', 'kind'], 'reference']}
            paint={{ 'circle-radius': 4, 'circle-color': '#873f2f', 'circle-stroke-width': 1, 'circle-stroke-color': '#f3e3c8' }} />
        </GeoJSONSource>
      </Map>
    </View> : <Panel><Text style={typography.body}>{failed ? t.databaseError : !row ? 'ISO?' : t.loadingRecords}</Text></Panel>}
    <Panel>
      <Text style={typography.eyebrow}>GPS · {located?.status ?? '—'}</Text>
      <Text style={typography.body}>{[located?.continent, located?.country?.id,
        ...(located?.territories.map(({ id }) => id) ?? [])].filter(Boolean).join(' · ') || '—'}</Text>
      {!!located?.ambiguousKinds.length && <Text style={typography.small}>{located.ambiguousKinds.join(' · ')}</Text>}
      {features?.map(({ properties }) => <Text key={properties.id} style={typography.body}>
        {properties[lang]} · {properties.id} · {Math.round(properties.area)} km²
        {'\n'}{[properties.reference, ...(properties.members ?? [])].filter(Boolean).join(' · ')}
      </Text>)}
    </Panel>
  </Page>;
}

const styles = StyleSheet.create({ map: { height: 320, overflow: 'hidden', backgroundColor: palette.panel } });
