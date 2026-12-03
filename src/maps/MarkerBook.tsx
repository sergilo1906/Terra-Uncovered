// Permet crear, editar, filtrar i tornar a visitar punts marcats al mapa.
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Modal, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AtlasChoices, atlasFields } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { useReducedMotion } from '../components/useReducedMotion';
import { listMarkers, removeMarker, saveMarker } from '../database/atlasRepository';
import type { StringKey } from '../i18n/strings';
import { fieldTrips } from '../i18n/passport';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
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

export function MarkerBook({ selection, onChange, close, show }: {
  selection: MarkerSelection;
  onChange: () => void;
  close: () => void;
  show: (marker: SavedMarker) => void;
}) {
  const { t, lang, scope, fogEpoch } = useExploration();
  const reduced = useReducedMotion();
  const [filter, setFilter] = useState<MarkerCategory | 'all'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft | undefined>(() => selection.initial ? makeDraft(selection.initial) : undefined);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const categories = markerCategories.map((value) => ({ value, label: t[markerLabels[value]] }));
  const load = useCallback(() => listMarkers(scope), [scope]);
  const { data: markers, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}`, load, undefined, !draft);
  const visible = useMemo(() => {
    const folded = (value: string) => value.toLocaleLowerCase(lang).normalize('NFD').replace(/\p{M}/gu, '');
    const needle = folded(search.trim());
    return markers?.filter(({ category, name }) => (filter === 'all' || category === filter) && (!needle || folded(name).includes(needle)));
  }, [markers, filter, search, lang]);

  async function mutate(work: () => Promise<unknown>) {
    setBusy(true);
    setSaveFailed(false);
    try {
      await work();
      setDraft(undefined);
      setFilter('all');
      setShowFilters(false);
      refresh();
      onChange();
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
        <FlatList data={draft ? [] : visible} keyExtractor={({ id }) => String(id)}
          contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'} ListHeaderComponent={<View style={styles.listHead}>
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
                  onPress={() => show({ ...draft, id: draft.id! })} />}
              </View>
            </Panel>
          ) : (
            <>
              <Action label={t.saveCenter} onPress={() => setDraft(makeDraft(selection.center))} />
              <TextInput value={search} onChangeText={setSearch} accessibilityLabel={fieldTrips[lang].searchMarker}
                placeholder={fieldTrips[lang].searchMarker} placeholderTextColor={palette.muted} style={atlasFields.input} />
              <Action compact secondary label={filter === 'all' ? t.markerCategory : t[markerLabels[filter]]}
                onPress={() => setShowFilters((value) => !value)} />
              {showFilters && <AtlasChoices label={t.markerCategory} options={[{ value: 'all', label: t.all }, ...categories]}
                selected={filter} onChange={(value) => { setFilter(value); setShowFilters(false); }} />}
              {!visible?.length && <Panel>
                <Text style={typography.body}>{failed ? t.databaseError
                  : visible ? markers?.length ? fieldTrips[lang].noMarkerMatches : t.emptyMarkers : t.loadingRecords}</Text>
                {failed && <Action label={t.retry} onPress={refresh} />}
              </Panel>}
            </>
          )}
        </View>} renderItem={({ item: marker }) => (
                <Panel>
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
        )} />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: palette.coal },
  content: { padding: 20, gap: 14 },
  listHead: { gap: 14 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  markerTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleText: { flex: 1 },
  seal: { height: 11, width: 11, borderRadius: 6 },
});
