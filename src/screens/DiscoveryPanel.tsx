// Presenta els fets confirmats i obre la seva fitxa original sense tocar el recompte.
import { useRouter } from 'expo-router';
import { type PropsWithChildren, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useFieldFeedback } from '../components/FieldFeedback';
import { Badge, Button, Card, ListItem, Type } from '../components/v2/Primitives';
import { BrandEmblem, Overlay } from '../components/v2/Surfaces';
import { recentDiscoveries, type DiscoveryEntry } from '../database/discoveryPresentations';
import { useDesignTheme } from '../design/ThemeContext';
import type { IconNameV2 } from '../design/icons';
import { motionV2, spaceV2 } from '../design/tokens';
import { territoryEntry } from '../geography/catalog';
import { discoveryCopy } from '../i18n/discoveries';
import { experience } from '../i18n/experience';
import { achievements } from '../services/achievements';
import { useAtlasSession, useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import type { useAtlasBrief } from '../services/useAtlasBrief';
import { formatArea, formatDate, formatDistance, formatNumber } from '../utils/format';

const icons: Record<DiscoveryEntry['kind'], IconNameV2> = {
  achievement: 'stamp', territory: 'territory', country: 'globe', region: 'map',
  city: 'pin', place: 'pin', expedition: 'compass', collection: 'passport',
};
type Controller = ReturnType<typeof useAtlasBrief>;

export function DiscoveryPanel({ model, enabled, compact, showQuiet }: { model: Controller; enabled: boolean; compact: boolean; showQuiet: boolean }) {
  const { lang, t, units } = useAtlasSession();
  const { changeAutomatic, profile, gps, busy, automatic } = useExploration();
  const { discovery } = useFieldFeedback();
  const words = discoveryCopy[lang];
  const [dialog, open] = useState<'review' | 'history'>();
  const [saveError, showSaveError] = useState(false);
  const lastPulse = useRef<string>(undefined);
  useEffect(() => {
    if (!enabled || !model.pulse || lastPulse.current === model.pulse) return;
    lastPulse.current = model.pulse;
    discovery();
  }, [enabled, model.pulse, discovery]);

  if (!enabled) return null;
  const { snapshot, brief } = model;
  const close = () => { open(undefined); showSaveError(false); };
  const submit = async (discard: boolean) => {
    if (!snapshot) return;
    if (await model.review(snapshot, discard)) close();
    else showSaveError(true);
  };
  const area = brief?.area ? formatArea(brief.area, lang, units) : undefined;
  const distance = brief?.meters ? formatDistance(brief.meters, lang, units) : undefined;
  const title = brief?.first ? words.first : brief?.rank ? words.rank : words.news;

  return <>
    {brief?.hasNews
      ? <DiscoveryAccent key={model.pulse ?? 'steady'} celebration={!!model.pulse} important={brief.level === 3}>
        <Card editorial>
          <View style={styles.line}>
            <View style={styles.wording}>
              <Type variant="label" tone="accentEditorial">{brief.first ? words.firstBadge : title}</Type>
              {!compact && <Type variant="titleSecondary" header>{brief.first ? words.first
                : brief.rank?.[lang] ?? brief.featured?.[lang] ?? title}</Type>}
              {!compact && !!area && <Type variant="bodySecondary">{words.newArea} +{area}</Type>}
              {!compact && !area && !!distance && <Type variant="bodySecondary">{words.newDistance} +{distance}</Type>}
            </View>
            <Button icon="chevron" label={words.see} variant="secondary" onPress={() => open('review')} />
          </View>
        </Card>
      </DiscoveryAccent>
      : model.failed ? <Card><Type>{words.updateError}</Type><Button label={t.retry} variant="secondary" onPress={model.refresh} /></Card>
        : showQuiet ? <Button icon={gps?.pending ? 'compass' : 'map'} variant="secondary"
          label={gps?.pending || model.loading ? words.processing : words.history} onPress={() => open('history')} /> : null}

    {dialog === 'review' && snapshot && brief && <Overlay title={title} closeLabel={t.close} onClose={close} sheet>
      {brief.first && <View style={styles.line}>
        <BrandEmblem size={50} /><View style={styles.wording}><Type variant="heading">{words.firstBadge}</Type>
          <Type tone="textSecondary">{words.firstBody}</Type></View>
      </View>}
      {brief.rank && <Badge label={brief.rank[lang]} icon="stamp" tone="success" />}
      {!!area && <Type>{words.newArea} +{area}</Type>}
      {!!distance && <Type>{words.newDistance} +{distance}</Type>}
      {snapshot.entries.filter(({ id }) => id !== brief.first?.id).map((entry) => <DiscoveryRow key={entry.id} entry={entry} onNavigate={close} />)}
      {snapshot.total > snapshot.entries.length && <Type tone="textSecondary">
        {words.extra} · {formatNumber(snapshot.total - snapshot.entries.length, lang)}
      </Type>}
      {brief.first && (!automatic || profile === 'foreground') && <Card>
        <Type variant="heading">{words.backgroundTitle}</Type>
        <Type tone="textSecondary">{words.backgroundBody}</Type>
        <Button label={words.background} icon="locate" variant="secondary" disabled={busy}
          onPress={() => { close(); void changeAutomatic(true, 'background'); }} />
      </Card>}
      {saveError && <Type tone="textSecondary">{words.updateError}</Type>}
      <Button label={words.read} pending={model.busy} onPress={() => { void submit(false); }} />
      <Button label={words.dismiss} variant="quiet" disabled={model.busy} onPress={() => { void submit(true); }} />
      <Button label={words.history} variant="quiet" onPress={() => open('history')} />
    </Overlay>}
    {dialog === 'history' && <DiscoveryHistory onClose={close} />}
  </>;
}

function DiscoveryAccent({ celebration, important, children }: PropsWithChildren<{ celebration: boolean; important: boolean }>) {
  const { reducedMotion } = useDesignTheme();
  const [alpha] = useState(() => new Animated.Value(celebration && !reducedMotion ? 0.6 : 1));
  useEffect(() => {
    if (reducedMotion || !celebration) return;
    const animation = Animated.timing(alpha, { toValue: 1, duration: important ? motionV2.duration.reveal : motionV2.duration.standard,
      useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [alpha, important, celebration, reducedMotion]);
  return <Animated.View style={{ opacity: reducedMotion ? 1 : alpha }}>{children}</Animated.View>;
}

export function DiscoveryHistory({ onClose }: { onClose: () => void }) {
  const { lang, t, fogEpoch, scope } = useAtlasSession();
  const router = useRouter();
  const words = discoveryCopy[lang];
  const query = useAtlasQuery(String(fogEpoch), recentDiscoveries, undefined, scope === 'real');
  return <Overlay title={words.history} closeLabel={t.close} onClose={onClose} sheet>
    <Type tone="textSecondary">{query.failed ? words.updateError : query.loading ? words.processing
      : query.data?.length ? words.quiet : words.historyEmpty}</Type>
    {query.failed && <Button label={t.retry} onPress={query.refresh} />}
    {query.data?.map((entry) => <DiscoveryRow key={entry.id} entry={entry} onNavigate={onClose} historic />)}
    <Button label={experience[lang].passport} variant="quiet" icon="passport" onPress={() => { onClose(); router.navigate('/passport'); }} />
  </Overlay>;
}

function DiscoveryRow({ entry, onNavigate, historic = false }: { entry: DiscoveryEntry; onNavigate: () => void; historic?: boolean }) {
  const { lang } = useAtlasSession();
  const router = useRouter();
  const words = discoveryCopy[lang];
  const loadName = useCallback(() => territoryEntry(entry.entity), [entry.entity]);
  const national = useAtlasQuery(entry.entity, loadName, undefined, entry.kind === 'country');
  const label = entry.kind === 'place' && entry.category === 'capital' ? words.capital
    : entry.kind === 'place' && entry.category === 'monument' ? words.monument : words.event[entry.kind];
  const title = national.data?.[lang] ?? entry[lang] ?? (entry.kind === 'achievement'
    ? achievements.find(({ id }) => id === entry.entity)?.title[lang] : undefined) ??
    (entry.kind === 'collection' ? experience[lang][entry.entity as keyof typeof experience['en']] : undefined);
  const name = typeof title === 'string' ? title : label;
  const detail = `${label} · ${formatDate(entry.occurred_at, lang)}${historic && !entry.reviewed ? ` · ${words.pending}` : ''}`;
  function show() {
    onNavigate();
    if (entry.kind === 'country' || entry.kind === 'territory') router.push({ pathname: '/territories', params: { id: entry.entity } });
    else if (entry.kind === 'place') router.push({ pathname: '/places', params: { placeId: entry.entity, country: entry.country ?? undefined } });
    else if (entry.kind === 'expedition') router.push({ pathname: '/summary/[id]', params: { id: entry.entity } });
    else if (entry.kind === 'achievement') router.push({ pathname: '/achievements', params: { achievement: entry.entity } });
    else router.navigate('/passport');
  }
  return <ListItem icon={icons[entry.kind]} title={name} detail={detail} onPress={show} />;
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', gap: spaceV2.sm, alignItems: 'center' },
  wording: { flexGrow: 1, flexShrink: 1, minWidth: 120, gap: spaceV2.xs },
});
