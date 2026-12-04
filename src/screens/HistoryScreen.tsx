// Permet veure la boira de dates anteriors amb una consulta de només lectura.
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, BackHandler, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { AtlasChoices } from '../components/AtlasFields';
import { CalendarFilter, fullCalendar } from '../components/CalendarFilter';
import { foundation, space, typography } from '../components/theme';
import { Action, FieldHeader, Panel } from '../components/ui';
import { database } from '../database/database';
import { experience } from '../i18n/experience';
import { fieldTrips } from '../i18n/passport';
import { mapViewWords } from '../i18n/mapView';
import { ExplorationMap } from '../maps/ExplorationMap';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { periodRange } from '../utils/calendar';

const shortcuts = ['today', 'lastWeek', 'lastMonth', 'lastYear', 'firstMonth'] as const;
type Shortcut = typeof shortcuts[number];

function shortcutStart(choice: Shortcut, now: number) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  if (choice === 'lastWeek') date.setDate(date.getDate() - 6);
  if (choice === 'lastMonth' || choice === 'lastYear') {
    const day = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() - (choice === 'lastMonth' ? 1 : 12));
    date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
  }
  return date.getTime();
}

export function HistoryScreen() {
  const router = useRouter();
  const { lang, t, scope, fogEpoch } = useAtlasSession();
  const words = fieldTrips[lang];
  const ui = experience[lang];
  const copy = mapViewWords[lang];
  const { width, height, fontScale } = useWindowDimensions();
  const [selection, setSelection] = useState(fullCalendar);
  const [shortcut, setShortcut] = useState<Shortcut>();
  const [onlyNew, setOnlyNew] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [selectedAt, setSelectedAt] = useState<number>();
  const [compare, setCompare] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [filters, setFilters] = useState(false);
  const closeOverlay = useCallback(() => {
    if (fullscreen) setFullscreen(false);
    else if (filters) setFilters(false);
    else return false;
    return true;
  }, [fullscreen, filters]);
  // Quan tornem, actualitzem el present i deixem intacta la data de la consulta oberta.
  useFocusEffect(useCallback(() => {
    setNow(Date.now());
    const foreground = AppState.addEventListener('change', (state) => { if (state === 'active') setNow(Date.now()); });
    return () => foreground.remove();
  }, []));
  // El gest d'Android tanca el calendari o la pantalla completa abans de sortir del mapa històric.
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', closeOverlay);
    return () => subscription.remove();
  }, [closeOverlay]));
  const firstDay = useCallback(async () => (await database(scope)).getFirstAsync<{ at: number | null }>(
    'SELECT MIN(first_discovered_at) AS at FROM cells WHERE first_discovered_at IS NOT NULL'), [scope]);
  const first = useAtlasQuery(`${scope}:${fogEpoch}`, firstDay).data?.at;
  const firstMonth = first != null ? periodRange('month', first) : undefined;
  const anchor = selectedAt ?? now;
  const range = selection.period === 'all' ? undefined : periodRange(selection.period, anchor, selection.offset);
  const cutoff = shortcut === 'firstMonth' && firstMonth ? Math.min(anchor + 1, firstMonth.end.getTime()) : shortcut ? anchor + 1 :
    range ? Math.min(anchor + 1, range.end.getTime()) : undefined;
  const before = compare ? undefined : cutoff;
  const since = compare ? undefined : shortcut === 'firstMonth' ? firstMonth?.start.getTime() : shortcut ? shortcutStart(shortcut, anchor) :
    onlyNew ? range?.start.getTime() : undefined;
  return <ExplorationMap historical before={before} since={since} compact={width < 355 || height < 610 || width / fontScale < 275}
    fullscreen={fullscreen} onFullscreen={() => setFullscreen((value) => !value)}
    header={<FieldHeader map title={words.historicalMap} detail={compare ? ui.now : undefined} profile={false}
      back={() => { if (closeOverlay()) return; if (router.canGoBack()) router.back(); else router.replace('/progress'); }} />}
    footer={(_, share, sharing) => <View style={{ maxWidth: 525, width: '100%', alignSelf: 'center' }}>
      <Panel style={{ padding: space.md }}>
        <View style={foundation.actions}>
          <Action compact label={words.historicalMap} onPress={() => setFilters((value) => !value)} />
          <Action compact secondary label={words.shareMap} disabled={sharing} onPress={share} />
          {cutoff !== undefined && <Action compact secondary label={compare ? ui.originalDate : ui.comparison}
            onPress={() => setCompare((value) => !value)} />}
        </View>
        {before !== undefined && !filters && <Text style={typography.body}>
          {shortcut ? copy[shortcut] : `${since === undefined ? words.historyAsOf : copy.periodNew} · ${new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(before - 1)}`}
        </Text>}
        {filters && <ScrollView style={{ maxHeight: Math.max(125, height * 0.32) }} nestedScrollEnabled>
          <Text style={typography.body}>{words.historyAsOf}</Text>
          <AtlasChoices label={copy.periodNew} options={shortcuts.filter((value) => value !== 'firstMonth' || !!firstMonth)
            .map((value) => ({ value, label: copy[value] }))}
            selected={shortcut ?? ''} onChange={(value) => { if (value) { setShortcut(value); setSelectedAt(Date.now()); setCompare(false); } }} />
          <CalendarFilter selection={selection} change={(value) => {
            if (value.offset === 0 || !selectedAt) setSelectedAt(Date.now());
            setShortcut(undefined);
            setSelection(value);
            setCompare(false);
          }} now={shortcut ? now : anchor} label={words.historicalMap} allLabel={words.allHistory} />
          {!shortcut && range && <Action compact secondary label={onlyNew ? copy.periodCumulative : copy.periodNew}
            onPress={() => setOnlyNew((value) => !value)} />}
          <Text style={typography.small}>{words.historyHint}</Text>
          <Action compact secondary label={t.close} onPress={() => setFilters(false)} />
        </ScrollView>}
      </Panel>
    </View>} />;
}
