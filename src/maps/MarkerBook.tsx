// Permet crear, editar, filtrar i tornar a visitar punts marcats al mapa.
import { useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AtlasChoices, atlasFields } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { removeMarker, saveMarker } from '../database/atlasRepository';
import type { StringKey } from '../i18n/strings';
import { fieldTrips } from '../i18n/passport';
import { useExploration } from '../services/ExplorationProvider';
import { markerCategories, type Coordinate, type MarkerCategory, type SavedMarker } from '../types/exploration';

const markerLabels: Record<MarkerCategory, StringKey> = {
  home: 'markerHome', favorite: 'markerFavorite', viewpoint: 'markerViewpoint', nature: 'markerNature',
  restaurant: 'markerRestaurant', historic: 'markerHistoric', other: 'markerOther',
};

export const markerColors: Record<MarkerCategory, string> = {
  home: palette.rust, favorite: '#8C4668', viewpoint: '#3A6673', nature: '#4A6440',
  restaurant: '#996425', historic: '#6E5236', other: palette.ink,
};

type Draft = Coordinate & { id?: number; category: MarkerCategory; name: string };
export type MarkerSelection = { center: Coordinate; initial?: Coordinate | SavedMarker };

function makeDraft(point: Coordinate | SavedMarker): Draft {
  return 'name' in point ? { ...point } : { ...point, category: 'other', name: '' };
}

export function MarkerBook({ selection, markers, failed, refresh, close, show }: {
  selection: MarkerSelection;
  markers?: SavedMarker[];
  failed: boolean;
  refresh: () => void;
  close: () => void;
  show: (marker: SavedMarker) => void;
}) {
  const { t, lang, scope } = useExploration();
  const reduced = useReducedMotion();
  const [filter, setFilter] = useState<MarkerCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft | undefined>(() => selection.initial ? makeDraft(selection.initial) : undefined);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const categories = markerCategories.map((value) => ({ value, label: t[markerLabels[value]] }));
  const folded = (name: string) => name.toLocaleLowerCase(lang).normalize('NFD').replace(/\p{M}/gu, '');
  const visible = markers?.filter(({ category, name }) => (filter === 'all' || category === filter) &&
    folded(name).includes(folded(search.trim())));

  async function mutate(work: () => Promise<unknown>) {
    setBusy(true);
    setSaveFailed(false);
    try {
      await work();
      setDraft(undefined);
      setFilter('all');
      refresh();
    } catch {
      setSaveFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function confirmRemoval(marker: SavedMarker) {
    Alert.alert(t.deleteMarker, t.deleteMarkerConfirm, [
      { text: t.cancel, style: 'cancel' },
      { text: t.erase, style: 'destructive', onPress: () => { void mutate(() => removeMarker(scope, marker.id)); } },
    ]);
  }

  return (
    <Modal animationType={reduced ? 'none' : 'slide'} supportedOrientations={['portrait', 'landscape-left', 'landscape-right']} onRequestClose={close}>
      <SafeAreaView style={styles.sheet}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={typography.heading}>{t.markers}</Text>
            <Action compact secondary label={t.close} onPress={close} />
          </View>
          {saveFailed && <Text accessibilityRole="alert" style={typography.body}>{t.databaseError}</Text>}
          {draft ? (
            <Panel>
              <Text style={typography.subheading}>{draft.id === undefined ? t.markHere : t.editMarker}</Text>
              <Text style={typography.body}>{draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}</Text>
              <TextInput accessibilityLabel={t.markerName} placeholder={t.markerName} placeholderTextColor={palette.muted}
                value={draft.name} maxLength={72} onChangeText={(name) => setDraft({ ...draft, name })} style={atlasFields.input} />
              <AtlasChoices label={t.markerCategory} options={categories} selected={draft.category}
                onChange={(category) => setDraft({ ...draft, category })} />
              <View style={atlasFields.actions}>
                <Action compact label={t.save} disabled={busy || !draft.name.trim()}
                  onPress={() => { void mutate(() => saveMarker(scope, draft)); }} />
                <Action compact secondary label={t.cancel} disabled={busy} onPress={() => setDraft(undefined)} />
                {draft.id !== undefined && <Action compact secondary label={t.showMarker} disabled={busy}
                  onPress={() => { const saved = markers?.find(({ id }) => id === draft.id); if (saved) show(saved); }} />}
              </View>
            </Panel>
          ) : (
            <>
              <Action label={t.saveCenter} onPress={() => setDraft(makeDraft(selection.center))} />
              <TextInput value={search} onChangeText={setSearch} accessibilityLabel={fieldTrips[lang].searchMarker}
                placeholder={fieldTrips[lang].searchMarker} placeholderTextColor={palette.muted} style={atlasFields.input} />
              <AtlasChoices label={t.markerCategory} options={[{ value: 'all', label: t.all }, ...categories]} selected={filter} onChange={setFilter} />
              {!visible?.length && <Panel>
                <Text style={typography.body}>{failed ? t.databaseError
                  : visible ? markers?.length ? fieldTrips[lang].noMarkerMatches : t.emptyMarkers : t.loadingRecords}</Text>
                {failed && <Action label={t.retry} onPress={refresh} />}
              </Panel>}
              {visible?.map((marker) => (
                <Panel key={marker.id}>
                  <View style={styles.markerTitle}>
                    <View style={[styles.seal, { backgroundColor: markerColors[marker.category] }]} />
                    <View style={styles.titleText}>
                      <Text style={typography.subheading}>{marker.name}</Text>
                      <Text style={typography.body}>{t[markerLabels[marker.category]]}</Text>
                    </View>
                  </View>
                  <View style={atlasFields.actions}>
                    <Action compact label={t.showMarker} onPress={() => show(marker)} />
                    <Action compact secondary label={t.editMarker} onPress={() => setDraft(makeDraft(marker))} />
                    <Action compact secondary label={t.deleteMarker} disabled={busy} onPress={() => confirmRemoval(marker)} />
                  </View>
                </Panel>
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: palette.coal },
  content: { padding: 20, gap: 14 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  markerTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleText: { flex: 1 },
  seal: { height: 11, width: 11, borderRadius: 6 },
});
