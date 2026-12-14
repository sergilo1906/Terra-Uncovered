// Les cinc pestanyes comparteixen components, amb navegació i dades de mostra locals.
import { useState, type PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Badge, Button, Card, Choices, Divider, Field, ListItem, Metric, Progress, SectionHeader, Type } from '../src/components/v2/Primitives';
import { AchievementCard, BrandEmblem, DiscoveryCard, MemoryCard, PassportStamp, StateBlock } from '../src/components/v2/Surfaces';
import { useDesignTheme } from '../src/design/ThemeContext';
import { layoutV2, spaceV2 } from '../src/design/tokens';
import { chart } from './Atlas';
import type { Copy } from './copy';
import type { Flow, SamplePhoto } from './Flows';

const memoryPhoto = require('./art/memory-coast.jpg');

export function Page({ children }: PropsWithChildren) {
  return <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
    <View style={s.page}>{children}</View>
  </ScrollView>;
}

export function ScreenTitle({ title, detail }: { title: string; detail?: string }) {
  const { previewScale } = useDesignTheme();
  const { width, fontScale } = useWindowDimensions();
  const available = (width - 2 * spaceV2.gutter) / (previewScale * fontScale);
  const variant = available < 175 ? 'titleSecondary' : available < 245 ? 'titlePrimary' : 'display';
  return <View style={s.heading}><Type variant={variant} header>{title}</Type>
    {detail && <Type tone="textSecondary">{detail}</Type>}</View>;
}

export function Explore({ t, open, choose, favorites, searchOnOpen }: {
  t: Copy; open: (flow: Flow) => void; choose: (place: number) => void; favorites: number[]; searchOnOpen?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'pending' | 'favorites' | 'collections' | 'target'>('pending');
  const results = [t.place, t.place2, t.place3].map((title, index) => ({ title, index, detail: [t.placeDetails, t.place2details, t.place3details][index] }))
    .filter(({ title, index }) => title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) && (filter !== 'favorites' || favorites.includes(index)));
  return <Page>
    <ScreenTitle title={t.exploreNearby} detail={t.coast} />
    <Field search label={t.searchSite} value={query} onChangeText={setQuery} autoFocus={searchOnOpen} returnKeyType="search" />
    <Choices label={t.exploreNearby} value={filter} onChange={setFilter}
      options={(['pending', 'favorites', 'collections', 'target'] as const).map((value) => ({ value, label: t[value] }))} />
    <Divider />
    {filter === 'collections' || filter === 'target' ?
      <AchievementCard title={t.collection} summary={t.aim} progress={.33} state={t.pending} />
      : results.length ? <>
        {!query && filter === 'pending' && <DiscoveryCard title={t.place} label={t.pending} detail={t.placeDetails}
          icon="compass" action={t.mapOpen} onPress={() => choose(0)} />}
        {(query || filter !== 'pending' ? results : results.slice(1)).map(({ title, detail, index }) =>
          <ListItem key={title} title={title} detail={detail} icon={index === 0 ? 'compass' : 'trail'} onPress={() => choose(index)} />)}
      </> : <StateBlock title={t.noResults} detail={t.emptyCopy} icon="search" action={t.clear} onAction={() => { setQuery(''); setFilter('pending'); }} />}
    <Button label={t.catalog} variant="quiet" icon="offline" onPress={() => open('catalog')} />
  </Page>;
}

export function Memories({ t, open, imported, photo }: {
  t: Copy; open: (flow: Flow) => void; imported: number[]; photo?: SamplePhoto;
}) {
  const [view, setView] = useState<'timeline' | 'albums' | 'calendar' | 'trips' | 'photoMap'>('timeline');
  const [query, setQuery] = useState('');
  const visible = (text: string) => text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  return <Page>
    <ScreenTitle title={t.tabsMemories} />
    <View style={s.wrap}>
      <Button label={t.camera} icon="camera" onPress={() => open('camera')} />
      <Button label={t.importTitle} icon="album" variant="secondary" onPress={() => open('import')} />
    </View>
    <Choices label={t.tabsMemories} value={view} onChange={setView}
      options={(['timeline', 'albums', 'calendar', 'trips', 'photoMap'] as const).map((value) => ({ value, label: t[value] }))} />
    <Field search label={t.search} value={query} onChangeText={setQuery} />
    {!!imported.length && <Badge label={t.imported + ' · ' + imported.length} tone="success" icon="check" />}
    {photo && <Card>
      <Badge label={photo.attached ? t.memory : t.photoReview} icon="photo" />
      <Type>{photo.hasLocation ? t.photoLocation : t.photoNoLocation}</Type>
      {!!photo.note && <Type tone="textSecondary">{photo.note}</Type>}
    </Card>}
    {view === 'photoMap' ? <MemoryCard title={t.photoMap} details={t.memoriesArt} image={chart} variant="route"
      action={t.mapOpen} onPress={() => open('history')} /> : <>
      {view !== 'timeline' && <SectionHeader title={t[view]} />}
      {visible(t.memory) && <MemoryCard title={t.memory} details={imported.includes(0) ? t.memoryDates + ' · ' + t.history : t.memoryDates} image={memoryPhoto}
        action={t.memoryDetails} onPress={() => open('memory')} />}
      {visible(t.memory2) && <MemoryCard title={t.memory2} details={imported.includes(1) ? t.memoryDates2 + ' · ' + t.history : t.memoryDates2}
        action={t.memoryDetails} onPress={() => open('memoryText')} />}
      {!(visible(t.memory) || visible(t.memory2)) && <StateBlock title={t.noResults} detail={t.emptyCopy} action={t.clear} onAction={() => setQuery('')} />}
    </>}
  </Page>;
}

export function Passport({ t, stamps, open }: { t: Copy; stamps: Record<'visited' | 'unlocked' | 'historical' | 'pending' | 'completed', string>;
  open: (flow: Flow) => void }) {
  const { colors } = useDesignTheme();
  const [filter, setFilter] = useState<'countries' | 'regions' | 'cities' | 'achievements'>('countries');
  const names = { countries: [t.spain, t.ireland, 'Portugal'], regions: [t.coast, 'Munster', 'Alentejo'], cities: ['Madrid', 'Cork', 'Évora'] };
  return <Page>
    <Card editorial style={{ borderColor: colors.border, borderWidth: 1, padding: spaceV2.xxl }}>
      <BrandEmblem size={72} /><ScreenTitle title={t.passport} detail={t.rank} />
    </Card>
    <Choices label={t.passport} value={filter} onChange={setFilter}
      options={(['countries', 'regions', 'cities', 'achievements'] as const).map((value) => ({ value, label: t[value] }))} />
    {filter === 'achievements' ? <AchievementCard title={t.achievement} summary={t.aim} state={stamps.completed} progress={1} /> : <>
      <View style={s.wrap}>{(['visited', 'unlocked', 'historical'] as const).map((state, index) =>
        <PassportStamp key={state} name={names[filter][index]} label={stamps[state]} state={state}
          emblem={(['globe', 'territory', 'calendar'] as const)[index]} />)}
        <PassportStamp name={t.collection} label={stamps.pending} state="pending" emblem="compass" />
      </View>
      <SectionHeader title={t.collection} /><Progress label={t.collection} value={.6} />
    </>}
    <Button label={t.mapOpen} icon="map" variant="secondary" onPress={() => open('territory')} />
  </Page>;
}

export function Profile({ t, open }: { t: Copy; open: (flow: Flow) => void }) {
  const [details, setDetails] = useState(false);
  const [name, setName] = useState('Alex');
  return <Page>
    <BrandEmblem size={64} /><ScreenTitle title={name || t.identity} detail={name ? t.identity : undefined} />
    <Field label={t.holder} value={name} onChangeText={setName} />
    <Card editorial><Type variant="titlePrimary" header>{t.rank}</Type><Type tone="textSecondary">{t.rankNext}</Type>
      <Progress label={t.rankNext} value={.7} percentage={false} /></Card>
    <View style={s.wrap}>
      {[[t.area, '2,4 km²'], [t.distance, '31 km'], [t.time, '8 h']].map(([label, amount]) => <View key={label} style={{ flexGrow: 1, flexBasis: 110 }}>
        <Metric label={label} value={amount} prominent={label === t.area} /></View>)}
    </View>
    <Divider />
    <ListItem title={t.stats} icon="stats" selected={details} onPress={() => setDetails(!details)} />
    {details && <Type tone="textSecondary">{t.countries} 3 · {t.cities} 7 · {t.records} 12 km</Type>}
    <ListItem title={t.settings} icon="settings" onPress={() => open('settings')} />
  </Page>;
}

export const s = StyleSheet.create({
  scroll: { flexGrow: 1 },
  page: { width: '100%', maxWidth: layoutV2.maxContentWidth, alignSelf: 'center', padding: spaceV2.gutter, gap: spaceV2.lg },
  heading: { gap: spaceV2.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spaceV2.sm },
});
