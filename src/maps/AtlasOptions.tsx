// Comparteix el selector de capes, la llegenda i les preferències de càmera.
import { type ReactNode, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AtlasChoices } from '../components/AtlasFields';
import { foundation, palette, radius, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { mapViewWords } from '../i18n/mapView';
import { experience } from '../i18n/experience';
import { offlineWords } from '../i18n/offline';
import { useAtlasSession } from '../services/ExplorationProvider';
import { atlas } from './atlasPalette';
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
  const text = mapViewWords[lang];
  const words = experience[lang];
  const [manual, show] = useState(false);
  const [dismissed, dismiss] = useState<string>();
  const open = manual || !!request && dismissed !== request;
  const close = () => { show(false); dismiss(request); };
  const reduced = useReducedMotion();
  return <>
    <View style={styles.trigger}>
      <Action compact secondary icon="map" label={text[mode]} accessibilityLabel={`${words.mapOptions} · ${text[mode]}`}
        onPress={() => show(true)} />
    </View>
    {open && <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={close}
      supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
      <SafeAreaView style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.center}>
          <Panel style={styles.panel}>
            <Text accessibilityRole="header" style={typography.title}>{words.mapOptions}</Text>
            <AtlasChoices label={words.mapOptions} options={views.map((value) => ({ value, label: text[value] }))}
              selected={mode} onChange={setMode} />
            <Text style={typography.label}>{words.legend}</Text>
            <View style={styles.legend}>
              {([['unknown', atlas.fog], ['awarded', atlas.reward], ['explored', atlas.paper]] as const).map(([key, color]) =>
                <View key={key} style={styles.legendItem}><View style={[styles.sample, { backgroundColor: color }]} />
                  <Text style={typography.small}>{text[key]}</Text></View>)}
            </View>
            <Text style={typography.small}>{text.overviewLegend}</Text>
            <Text style={typography.label}>{words.filters}</Text>
            {filterKeys.filter((key) => !!setCamera || ['frontiers', 'physical'].includes(key)).map((key) => (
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
            <View style={foundation.actions}>
              {currentTerritory && <Action compact secondary label={text.here} onPress={() => { close(); currentTerritory(); }} />}
              {markers && <Action compact secondary label={t.markers} onPress={() => { close(); markers(); }} />}
              {offlineMaps && <Action compact secondary label={offlineWords[lang].maps} onPress={() => { close(); offlineMaps(); }} />}
              {fullscreen && <Action compact secondary label={t.fullScreen} onPress={() => { close(); fullscreen(); }} />}
              <Action compact label={t.close} onPress={close} />
            </View>
          </Panel>
        </ScrollView>
      </SafeAreaView>
    </Modal>}
  </>;
}

const styles = StyleSheet.create({
  trigger: { alignSelf: 'flex-start', maxWidth: '76%' },
  backdrop: { flex: 1, backgroundColor: '#21171185' },
  center: { flexGrow: 1, justifyContent: 'center', padding: space.lg },
  panel: { maxWidth: 530, width: '100%', alignSelf: 'center' },
  legend: { gap: space.sm, flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  sample: { width: 16, height: 12, borderWidth: 1, borderColor: palette.border, borderRadius: radius.small },
  setting: { flexDirection: 'row', alignItems: 'center', gap: space.md, justifyContent: 'space-between', minHeight: 48 },
  settingText: { ...typography.body, flex: 1 },
});
