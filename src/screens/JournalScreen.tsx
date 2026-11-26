// Presenta els viatges, els recorreguts i les notes que l'usuari hi ha desat.
import { useFocusEffect } from 'expo-router';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import { BackHandler, StyleSheet, Text, TextInput, View } from 'react-native';
import { atlasFields } from '../components/AtlasFields';
import { palette, typography } from '../components/theme';
import { Action, Page, Panel } from '../components/ui';
import { listTripRoute } from '../database/atlasRepository';
import { JourneyMap } from '../maps/JourneyMap';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { Trip } from '../types/exploration';
import { formatDate, formatDuration, formatKilometers, formatNumber, formatSquareKilometers } from '../utils/format';

export function JournalScreen() {
  const { t, lang, trips, scope, fogEpoch } = useExploration();
  const [selection, setSelection] = useState<{ scope: string; epoch: number; id: number }>();
  const selected = selection?.scope === scope && selection.epoch === fogEpoch
    ? trips.find((trip) => trip.id === selection.id) : undefined;
  const hasEntry = !!selected;
  useFocusEffect(useCallback(() => {
    if (!hasEntry) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelection(undefined);
      return true;
    });
    return () => subscription.remove();
  }, [hasEntry]));
  if (selected) return <JourneyEntry trip={selected} back={() => setSelection(undefined)} />;
  return (
    <Page title={t.journalTitle}>
      {!trips.length && <Panel><Text style={typography.body}>{t.emptyJournal}</Text></Panel>}
      {trips.map((trip) => (
        <Panel key={trip.id}>
          <Text style={typography.eyebrow}>{formatDate(trip.startedAt, lang)}</Text>
          <Text style={typography.subheading}>{trip.title || t.untitledTrip}</Text>
          <Text style={typography.body}>
            {formatKilometers(trip.meters, lang)} · {formatDuration(elapsed(trip), lang)} · {formatNumber(trip.newCells, lang)} {t.newCells.toLowerCase()}
          </Text>
          {trip.endedAt === null && <Text style={typography.body}>{t.activeTrip}</Text>}
          <View style={atlasFields.actions}>
            <Action compact secondary label={t.openJourney} onPress={() => setSelection({ scope, epoch: fogEpoch, id: trip.id })} />
          </View>
        </Panel>
      ))}
    </Page>
  );
}

function elapsed(trip: Trip) {
  return Math.max(0, (trip.endedAt ?? Date.now()) - trip.startedAt);
}

function JourneyEntry({ trip, back }: { trip: Trip; back: () => void }) {
  const { t, lang, scope, fix, busy, updateJournal } = useExploration();
  const revision = trip.endedAt === null ? fix?.timestamp : trip.endedAt;
  const load = useCallback(() => listTripRoute(trip.id, scope), [trip.id, scope]);
  const { data, failed, refresh } = useAtlasQuery(scope + ':' + trip.id, load, revision);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const notesInput = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <Page title={trip.title || t.untitledTrip}>
      <View style={atlasFields.actions}><Action compact secondary label={t.backToJournal} onPress={back} /></View>
      <Panel>
        <Text style={typography.eyebrow}>{formatDate(trip.startedAt, lang)}</Text>
        <Text style={typography.body}>{t.distance} · {formatKilometers(trip.meters, lang)}</Text>
        <Text style={typography.body}>{t.sessionDuration} · {formatDuration(elapsed(trip), lang)}</Text>
        {trip.durationMs > 0 && <Text style={typography.body}>{t.explorationTime} · {formatDuration(trip.durationMs, lang)}</Text>}
        <Text style={typography.body}>
          {t.newTerritory} · {trip.newCells > 0 && trip.areaCells === 0 ? '—' : formatSquareKilometers(trip.newArea, lang)}
          {' · '}{formatNumber(trip.newCells, lang)} {t.newCells.toLowerCase()}
        </Text>
        {trip.areaCells < trip.newCells && <Text style={typography.body}>{t.partialArea}</Text>}
      </Panel>
      <Text style={typography.subheading}>{t.journeyMap}</Text>
      {data?.length ? <JourneyMap points={data} /> : (
        <Panel>
          <Text style={typography.body}>{failed ? t.databaseError : data ? t.noRoute : t.loadingRecords}</Text>
          {failed && <Action compact label={t.retry} onPress={refresh} />}
        </Panel>
      )}
      <Panel>
        <Text style={typography.eyebrow}>{t.journeyNotes}</Text>
        {editing ? (
          <>
            <TextInput accessibilityLabel={t.tripName} placeholder={t.untitledTrip} placeholderTextColor={palette.muted}
              value={name} onChangeText={setName} maxLength={72} returnKeyType="next" submitBehavior="submit"
              onSubmitEditing={() => notesInput.current?.focus()} style={atlasFields.input} />
            <TextInput ref={notesInput} accessibilityLabel={t.journeyNotes} placeholder={t.journeyNotes} placeholderTextColor={palette.muted}
              value={notes} onChangeText={setNotes} maxLength={5_000} multiline style={[atlasFields.input, styles.notes]} />
            <View style={atlasFields.actions}>
              <Action label={t.save} disabled={busy} compact onPress={async () => {
                if (await updateJournal(trip.id, name, notes)) setEditing(false);
              }} />
              <Action label={t.cancel} compact secondary onPress={() => setEditing(false)} />
            </View>
          </>
        ) : (
          <>
            <Text style={typography.body}>{trip.notes || t.noNotes}</Text>
            <View style={atlasFields.actions}>
              <Action label={t.editJourney} compact secondary onPress={() => {
                setName(trip.title ?? '');
                setNotes(trip.notes);
                setEditing(true);
              }} />
            </View>
          </>
        )}
      </Panel>
    </Page>
  );
}

const styles = StyleSheet.create({
  notes: { minHeight: 112, textAlignVertical: 'top' },
});
