// Permet veure la boira de dates anteriors amb una consulta de només lectura.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { CalendarFilter, fullCalendar } from '../components/CalendarFilter';
import { foundation, space, typography } from '../components/theme';
import { Action, FieldHeader, Panel } from '../components/ui';
import { fieldTrips } from '../i18n/passport';
import { ExplorationMap } from '../maps/ExplorationMap';
import { useExploration } from '../services/ExplorationProvider';
import { periodRange } from '../utils/calendar';

export function HistoryScreen() {
  const router = useRouter();
  const { lang, t } = useExploration();
  const words = fieldTrips[lang];
  const { width, height } = useWindowDimensions();
  const [selection, setSelection] = useState(fullCalendar);
  const [now] = useState(Date.now);
  const [fullscreen, setFullscreen] = useState(false);
  const [filters, setFilters] = useState(false);
  const range = selection.period === 'all' ? undefined : periodRange(selection.period, now, selection.offset);
  const before = range ? Math.min(now + 1, range.end.getTime()) : undefined;
  return <ExplorationMap historical before={before} compact={width < 355 || height < 610}
    fullscreen={fullscreen} onFullscreen={() => setFullscreen((value) => !value)}
    header={<FieldHeader map profile={false} back={() => router.back()} />}
    footer={(_, share, sharing) => <View style={{ maxWidth: 525, width: '100%', alignSelf: 'center' }}>
      <Panel style={{ padding: space.md }}>
        <View style={foundation.actions}>
          <Action compact label={words.historicalMap} onPress={() => setFilters((value) => !value)} />
          <Action compact secondary label={words.shareMap} disabled={sharing} onPress={share} />
        </View>
        {before !== undefined && !filters && <Text style={typography.body}>
          {words.historyAsOf} · {new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(before - 1)}
        </Text>}
        {filters && <ScrollView style={{ maxHeight: Math.max(125, height * 0.32) }} nestedScrollEnabled>
          <Text style={typography.body}>{words.historyAsOf}</Text>
          <CalendarFilter selection={selection} change={setSelection} now={now} label={words.historicalMap} allLabel={words.allHistory} />
          <Text style={typography.small}>{words.historyHint}</Text>
          <Action compact secondary label={t.close} onPress={() => setFilters(false)} />
        </ScrollView>}
      </Panel>
    </View>} />;
}
