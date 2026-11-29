// Comparteix el selector de capes, la llegenda i les preferències de càmera.
import { type ReactNode, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AtlasChoices } from '../components/AtlasFields';
import { foundation, palette, radius, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { mapViewWords } from '../i18n/mapView';
import { useExploration } from '../services/ExplorationProvider';
import { atlas } from './atlasPalette';

const views = ['exploration', 'physical', 'territories'] as const;
const places = ['known', 'pending', 'hidden'] as const;
const cameras = ['free', 'follow', 'course'] as const;
export type AtlasView = typeof views[number];
export type PlacesFilter = typeof places[number];
export type CameraMode = typeof cameras[number];

export function AtlasOptions({ mode, setMode, placesFilter, setPlaces, camera, setCamera, effects, setEffects, currentTerritory, markers, debug }: {
  mode: AtlasView;
  setMode: (value: AtlasView) => void;
  placesFilter: PlacesFilter;
  setPlaces: (value: PlacesFilter) => void;
  camera: CameraMode;
  setCamera?: (value: CameraMode) => void;
  effects: boolean;
  setEffects: (value: boolean) => void;
  currentTerritory?: () => void;
  markers?: () => void;
  debug?: (close: () => void) => ReactNode;
}) {
  const { lang, t } = useExploration();
  const text = mapViewWords[lang];
  const [open, show] = useState(false);
  const reduced = useReducedMotion();
  return <>
    <View style={styles.trigger}>
      <Action compact secondary icon="map" label={text[mode]} accessibilityLabel={`${text.options} · ${text[mode]}`}
        onPress={() => show(true)} />
    </View>
    {open && <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={() => show(false)}
      supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
      <SafeAreaView style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.center}>
          <Panel style={styles.panel}>
            <Text accessibilityRole="header" style={typography.title}>{text.options}</Text>
            <AtlasChoices label={text.options} options={views.map((value) => ({ value, label: text[value] }))}
              selected={mode} onChange={setMode} />
            <View style={styles.legend}>
              {([['unknown', atlas.fog], ['awarded', atlas.reward], ['explored', atlas.paper]] as const).map(([key, color]) =>
                <View key={key} style={styles.legendItem}><View style={[styles.sample, { backgroundColor: color }]} />
                  <Text style={typography.small}>{text[key]}</Text></View>)}
            </View>
            {!!setCamera && <>
              <Text style={typography.eyebrow}>{text.places}</Text>
              <AtlasChoices label={text.places} options={places.map((value) => ({ value, label: text[value] }))}
                selected={placesFilter} onChange={setPlaces} />
              <Text style={typography.eyebrow}>{text.camera}</Text>
              <AtlasChoices label={text.camera} options={cameras.map((value) => ({ value, label: text[value] }))}
                selected={camera} onChange={setCamera} />
              <View style={styles.setting}>
                <Text style={typography.body}>{text.effects}</Text>
                <Switch value={effects && !reduced} disabled={reduced} accessibilityLabel={text.effects}
                  onValueChange={setEffects} trackColor={{ false: palette.border, true: palette.moss }} />
              </View>
            </>}
            {__DEV__ && debug?.(() => show(false))}
            <View style={foundation.actions}>
              {currentTerritory && <Action compact secondary label={text.here} onPress={() => { show(false); currentTerritory(); }} />}
              {markers && <Action compact secondary label={t.markers} onPress={() => { show(false); markers(); }} />}
              <Action compact label={t.close} onPress={() => show(false)} />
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
  setting: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, justifyContent: 'space-between' },
});
