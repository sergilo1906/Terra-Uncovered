// Comparteix els controls de calendari del diari i del mapa històric.
import { Text, View } from 'react-native';
import { useAtlasSession } from '../services/ExplorationProvider';
import type { StringKey } from '../i18n/strings';
import { type Period, periodRange } from '../utils/calendar';
import { formatPeriodRange } from '../utils/format';
import { AtlasChoices } from './AtlasFields';
import { foundation, typography } from './theme';
import { Action } from './ui';

type CalendarSelection = { period: Period | 'all'; offset: number };
export const fullCalendar: CalendarSelection = { period: 'all', offset: 0 };
export const periodLabels: [Period, StringKey][] = [
  ['day', 'periodDay'], ['week', 'periodWeek'], ['month', 'periodMonth'], ['year', 'periodYear'],
];

export function CalendarFilter({ selection, change, now, label, allLabel }: {
  selection: CalendarSelection; change: (selection: CalendarSelection) => void; now: number; label: string; allLabel?: string;
}) {
  const { t, lang } = useAtlasSession();
  const { period, offset } = selection;
  const range = period === 'all' ? undefined : periodRange(period, now, offset);
  return <>
    <AtlasChoices label={label} selected={period} onChange={(value) => change({ period: value, offset: 0 })} options={[
      { value: 'all', label: allLabel ?? t.all }, ...periodLabels.map(([value, key]) => ({ value, label: t[key] })),
    ]} />
    {!!range && <>
      <Text accessibilityLiveRegion="polite" style={typography.body}>{formatPeriodRange(range, lang, period === 'day')}</Text>
      <View style={foundation.actions}>
        <Action compact secondary label={t.previousPeriod} onPress={() => change({ period, offset: offset - 1 })} />
        <Action compact secondary disabled={offset === 0} label={t.nextPeriod} onPress={() => change({ period, offset: offset + 1 })} />
      </View>
    </>}
  </>;
}
