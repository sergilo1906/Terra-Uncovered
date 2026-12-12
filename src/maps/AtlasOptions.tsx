// Presenta les capes i els modes de càmera amb els controls compartits de l'atles.
import { type ReactNode, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Button, Choices, IconButton, Toggle, Type } from '../components/v2/Primitives';
import { Overlay } from '../components/v2/Surfaces';
import { useDesignTheme } from '../design/ThemeContext';
import { spaceV2 } from '../design/tokens';
import { mapViewWords } from '../i18n/mapView';
import { experience } from '../i18n/experience';
import { offlineWords } from '../i18n/offline';
import { landmarkIcons } from '../landmarks/icons';
import { useAtlasSession } from '../services/ExplorationProvider';
import { atlas, atlasImages } from './atlasPalette';
import { cameras, filterKeys, views, type AtlasFilters, type AtlasView, type CameraMode } from './mapPreferences';

export function AtlasOptions({ mode, setMode, filters, setFilter, camera, setCamera, effects, setEffects, currentTerritory, markers,
  fullscreen, offlineMaps, request, debug }: {
  mode: AtlasView;
  setMode: (value: AtlasView) => void;
  filters: AtlasFilters;
  setFilter: (key: keyof AtlasFilters, value: boolean) => void;
  camera: CameraMode;
  setCamera?: (value: CameraMode) => void;
  effects: boolean;
  setEffects: (value: boolean) => void;
  currentTerritory?: () => void;
  markers?: () => void;
  fullscreen?: () => void;
  offlineMaps?: () => void;
  request?: string;
  debug?: (close: () => void) => ReactNode;
}) {
  const { lang, t } = useAtlasSession();
  const { reducedMotion } = useDesignTheme();
  const text = mapViewWords[lang];
  const words = experience[lang];
  const [manual, show] = useState(false);
  const [dismissed, dismiss] = useState<string>();
  const [legend, setLegend] = useState(false);
  const open = manual || !!request && dismissed !== request;
  const close = () => { show(false); setLegend(false); dismiss(request); };
  const run = (action: () => void) => { close(); action(); };
  const label = `${words.mapOptions} · ${text[mode]}`;
  return <>
    <IconButton icon="layers" label={label} onPress={() => show(true)} floating />
    {open && <Overlay title={words.mapOptions} closeLabel={t.close} onClose={close} sheet>
      <Choices label={text.options} options={views.map((value) => ({ value, label: text[value] }))}
        value={mode} onChange={setMode} />
      <View style={styles.actions}>
        {fullscreen && <Button variant="secondary" label={t.fullScreen} onPress={() => run(fullscreen)} />}
        {markers && <Button variant="secondary" label={t.markers} onPress={() => run(markers)} />}
        {currentTerritory && <Button variant="secondary" label={text.here} onPress={() => run(currentTerritory)} />}
        {offlineMaps && <Button variant="secondary" label={offlineWords[lang].maps} onPress={() => run(offlineMaps)} />}
      </View>
      <Button variant="quiet" label={legend ? text.legendClose : text.legendToggle} onPress={() => setLegend(!legend)} />
      {legend && <View style={styles.legend}>
        {([['unknown', atlas.fog], ['awarded', atlas.reward], ['explored', atlas.paper]] as const).map(([key, color]) =>
          <View key={key} style={styles.legendItem}>
            <View style={[styles.sample, { backgroundColor: color }]}>
              {key === 'awarded' && <Image accessible={false} source={atlasImages['atlas-reward-hatch']} style={styles.hatch} />}
            </View>
            <Type variant="bodySecondary">{text[key]}</Type>
          </View>)}
        <View style={styles.legendItem}><View style={styles.boundary} /><Type variant="bodySecondary">{text.official}</Type></View>
        <View style={styles.legendItem}><View style={[styles.boundary, styles.zone]} /><Type variant="bodySecondary">{text.zone}</Type></View>
        {([
          [words.capitals, landmarkIcons.capital, atlas.paper], [words.pendingPlaces, atlasImages['atlas-interest'], atlas.fog],
          [words.confirmedPlaces, atlasImages['atlas-interest'], atlas.gold], [t.markers, atlasImages['atlas-marker'], atlas.paper],
          [text.gpsSeal, atlasImages['atlas-location'], atlas.paper],
        ] as const).map(([label, icon, paper]) => <View key={label} style={styles.legendItem}>
          <Image accessible={false} source={icon} style={[styles.legendIcon, { backgroundColor: paper }]} />
          <Type variant="bodySecondary">{label}</Type>
        </View>)}
        <Type variant="bodySecondary" tone="textSecondary">{text.overviewLegend}</Type>
      </View>}
      <Type variant="label">{words.filters}</Type>
      {filterKeys.filter((key) => mode === 'physical' ? key === 'frontiers'
        : !!setCamera || key === 'frontiers' || key === 'physical').map((key) =>
        <Toggle key={key} label={words[key]} value={filters[key]} onChange={(value) => setFilter(key, value)} />)}
      {setCamera && <>
        <Choices label={text.camera} options={cameras.map((value) => ({ value, label: text[value] }))}
          value={camera} onChange={setCamera} />
        <Toggle value={effects && !reducedMotion} disabled={reducedMotion} label={text.effects} onChange={setEffects} />
      </>}
      {__DEV__ && debug?.(close)}
    </Overlay>}
  </>;
}

const styles = StyleSheet.create({
  actions: { gap: spaceV2.xs, flexDirection: 'row', flexWrap: 'wrap' },
  legend: { gap: spaceV2.sm, flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spaceV2.xs, maxWidth: '100%' },
  sample: { width: 18, height: 14, borderWidth: 1, borderColor: atlas.frontier, overflow: 'hidden' },
  hatch: { width: '100%', height: '100%' },
  boundary: { width: 18, height: 1, borderTopColor: atlas.frontier, borderTopWidth: 1 },
  zone: { borderWidth: 1, borderColor: atlas.frontier, borderStyle: 'dashed', height: 8, borderRadius: 2 },
  legendIcon: { width: 18, height: 18, borderRadius: 2 },
});
