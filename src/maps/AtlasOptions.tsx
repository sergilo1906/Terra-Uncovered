// Comparteix el selector de capes, la llegenda i les preferències de càmera.
import { type ReactNode, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AtlasChoices } from '../components/AtlasFields';
import { dimensions, foundation, palette, radius, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { mapViewWords } from '../i18n/mapView';
import { experience } from '../i18n/experience';
import { offlineWords } from '../i18n/offline';
import { landmarkIcons } from '../landmarks/icons';
import { useAtlasSession } from '../services/ExplorationProvider';
import { atlas, atlasImages } from './atlasPalette';
import { cameras, filterKeys, views, type AtlasFilters, type AtlasView, type CameraMode } from './mapPreferences';

export function AtlasOptions({ mode, setMode, filters, setFilter, camera, setCamera, effects, setEffects, currentTerritory, markers,
  fullscreen, offlineMaps, request, debug, compact }: {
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
  compact?: boolean;
  debug?: (close: () => void) => ReactNode;
}) {
  const { lang, t } = useAtlasSession();
  const text = mapViewWords[lang];
  const words = experience[lang];
  const [manual, show] = useState(false);
  const [dismissed, dismiss] = useState<string>();
  const [legend, setLegend] = useState(false);
  const open = manual || !!request && dismissed !== request;
  const close = () => { show(false); setLegend(false); dismiss(request); };
  const reduced = useReducedMotion();
  const label = `${words.mapOptions} · ${text[mode]}`;
  return <>
    {compact ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => show(true)}
      style={({ pressed }) => [styles.compactTrigger, pressed && foundation.pressed]}>
      <Text maxFontSizeMultiplier={1.4} style={styles.compactLabel}>Atlas</Text>
    </Pressable> : <View style={styles.trigger}>
      <Action compact secondary icon="map" label={text[mode]} accessibilityLabel={label} onPress={() => show(true)} />
    </View>}
    {open && <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={close}
      supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
      <SafeAreaView style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.center}>
          <Panel style={styles.panel}>
            <Text accessibilityRole="header" style={typography.title}>{words.mapOptions}</Text>
            <AtlasChoices label={words.mapOptions} options={views.map((value) => ({ value, label: text[value] }))}
              selected={mode} onChange={setMode} />
            <View style={foundation.actions}>
              {fullscreen && <Action compact secondary label={t.fullScreen} onPress={() => { close(); fullscreen(); }} />}
              {markers && <Action compact secondary label={t.markers} onPress={() => { close(); markers(); }} />}
              {currentTerritory && <Action compact secondary label={text.here} onPress={() => { close(); currentTerritory(); }} />}
              {offlineMaps && <Action compact secondary label={offlineWords[lang].maps} onPress={() => { close(); offlineMaps(); }} />}
            </View>
            <Action compact secondary label={legend ? text.legendClose : text.legendToggle} onPress={() => setLegend(!legend)} />
            {legend && <View style={styles.legend}>
              {([['unknown', atlas.fog], ['awarded', atlas.reward], ['explored', atlas.paper]] as const).map(([key, color]) =>
                <View key={key} style={styles.legendItem}><View style={[styles.sample, { backgroundColor: color }]} />
                  <Text style={typography.small}>{text[key]}</Text></View>)}
              <View style={styles.legendItem}><View style={styles.boundary} /><Text style={typography.small}>{text.official}</Text></View>
              <View style={styles.legendItem}><View style={[styles.boundary, styles.zone]} /><Text style={typography.small}>{text.zone}</Text></View>
              {([
                [words.capitals, landmarkIcons.capital, atlas.paper], [words.pendingPlaces, atlasImages['atlas-interest'], atlas.fog],
                [words.confirmedPlaces, atlasImages['atlas-interest'], atlas.gold], [t.markers, atlasImages['atlas-marker'], atlas.paper],
                [text.gpsSeal, atlasImages['atlas-location'], atlas.paper],
              ] as const).map(([label, icon, paper]) => <View key={label} style={styles.legendItem}>
                <Image accessible={false} source={icon} style={[styles.legendIcon, { backgroundColor: paper }]} />
                <Text style={typography.small}>{label}</Text>
              </View>)}
              <Text style={typography.small}>{text.overviewLegend}</Text>
            </View>}
            <Text style={typography.label}>{words.filters}</Text>
            {filterKeys.filter((key) => mode === 'physical' ? key === 'frontiers'
              : !!setCamera || key === 'frontiers' || key === 'physical').map((key) => (
              <View key={key} style={styles.setting}>
                <Text style={styles.settingText}>{words[key]}</Text>
                <Switch accessibilityLabel={words[key]} value={filters[key]} trackColor={{ false: palette.border, true: palette.moss }}
                  onValueChange={(value) => setFilter(key, value)} />
              </View>))}
            {!!setCamera && <>
              <Text style={typography.eyebrow}>{text.camera}</Text>
              <AtlasChoices label={text.camera} options={cameras.map((value) => ({ value, label: text[value] }))}
                selected={camera} onChange={setCamera} />
              <View style={styles.setting}>
                <Text style={styles.settingText}>{text.effects}</Text>
                <Switch value={effects && !reduced} disabled={reduced} accessibilityLabel={text.effects}
                  onValueChange={setEffects} trackColor={{ false: palette.border, true: palette.moss }} />
              </View>
            </>}
            {__DEV__ && debug?.(close)}
            <Action compact label={t.close} onPress={close} />
          </Panel>
        </ScrollView>
      </SafeAreaView>
    </Modal>}
  </>;
}

const styles = StyleSheet.create({
  trigger: { alignSelf: 'flex-start', maxWidth: '76%' },
  compactTrigger: { width: dimensions.touch, height: dimensions.touch, justifyContent: 'center', alignItems: 'center',
    backgroundColor: palette.panel, borderWidth: 1, borderColor: palette.border, borderRadius: radius.field },
  compactLabel: { ...typography.label, fontSize: 12, color: atlas.ink },
  backdrop: { flex: 1, backgroundColor: palette.scrim },
  center: { flexGrow: 1, justifyContent: 'center', padding: space.lg },
  panel: { maxWidth: 530, width: '100%', alignSelf: 'center' },
  legend: { gap: space.sm, flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  sample: { width: 16, height: 12, borderWidth: 1, borderColor: palette.border, borderRadius: radius.small },
  boundary: { width: 17, height: 1, borderTopColor: atlas.ink, borderTopWidth: 1 },
  zone: { borderWidth: 1, borderColor: atlas.frontier, borderStyle: 'dashed', height: 8, borderRadius: 1 },
  legendIcon: { width: 17, height: 17, borderRadius: radius.small },
  setting: { flexDirection: 'row', alignItems: 'center', gap: space.md, justifyContent: 'space-between', minHeight: 48 },
  settingText: { ...typography.body, flex: 1 },
});
