// Permet veure la boira de dates anteriors amb una consulta de només lectura.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { AtlasChoices } from '../components/AtlasFields';
import { CalendarFilter, fullCalendar } from '../components/CalendarFilter';
import { foundation, space, typography } from '../components/theme';
import { Action, FieldHeader, Panel } from '../components/ui';
import { fieldTrips } from '../i18n/passport';
import { mapViewWords } from '../i18n/mapView';
import { ExplorationMap } from '../maps/ExplorationMap';
import { useExploration } from '../services/ExplorationProvider';
import { periodRange } from '../utils/calendar';

const shortcuts = ['today', 'lastWeek', 'lastMonth', 'lastYear'] as const;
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
  const { lang, t } = useExploration();
  const words = fieldTrips[lang];
  const copy = mapViewWords[lang];
  const { width, height } = useWindowDimensions();
  const [selection, setSelection] = useState(fullCalendar);
  const [shortcut, setShortcut] = useState<Shortcut>();
  const [onlyNew, setOnlyNew] = useState(false);
  const [now] = useState(Date.now);
  const [fullscreen, setFullscreen] = useState(false);
  const [filters, setFilters] = useState(false);
  const range = selection.period === 'all' ? undefined : periodRange(selection.period, now, selection.offset);
  const before = shortcut ? now + 1 : range ? Math.min(now + 1, range.end.getTime()) : undefined;
  const since = shortcut ? shortcutStart(shortcut, now) : onlyNew ? range?.start.getTime() : undefined;
  return <ExplorationMap historical before={before} since={since} compact={width < 355 || height < 610}
    fullscreen={fullscreen} onFullscreen={() => setFullscreen((value) => !value)}
    header={<FieldHeader map profile={false} back={() => router.back()} />}
    footer={(_, share, sharing) => <View style={{ maxWidth: 525, width: '100%', alignSelf: 'center' }}>
      <Panel style={{ padding: space.md }}>
        <View style={foundation.actions}>
          <Action compact label={words.historicalMap} onPress={() => setFilters((value) => !value)} />
          <Action compact secondary label={words.shareMap} disabled={sharing} onPress={share} />
        </View>
        {before !== undefined && !filters && <Text style={typography.body}>
          {shortcut ? copy[shortcut] : `${since === undefined ? words.historyAsOf : copy.periodNew} · ${new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(before - 1)}`}
        </Text>}
        {filters && <ScrollView style={{ maxHeight: Math.max(125, height * 0.32) }} nestedScrollEnabled>
          <Text style={typography.body}>{words.historyAsOf}</Text>
          <AtlasChoices label={copy.periodNew} options={shortcuts.map((value) => ({ value, label: copy[value] }))}
            selected={shortcut ?? ''} onChange={(value) => { if (value) setShortcut(value); }} />
          <CalendarFilter selection={selection} change={(value) => { setShortcut(undefined); setSelection(value); }}
            now={now} label={words.historicalMap} allLabel={words.allHistory} />
          {!shortcut && range && <Action compact secondary label={onlyNew ? copy.periodCumulative : copy.periodNew}
            onPress={() => setOnlyNew((value) => !value)} />}
          <Text style={typography.small}>{words.historyHint}</Text>
          <Action compact secondary label={t.close} onPress={() => setFilters(false)} />
        </ScrollView>}
      </Panel>
    </View>} />;
}
