// Mostra una pàgina de la col·lecció i facilita l'accés a les fitxes que ja tenim.
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { AtlasStamp, EntryRow, ReadState } from '../components/Editorial';
import { Action, EmptyState, Panel } from '../components/ui';
import { foundation, typography } from '../components/theme';
import type { DiscoveryStamp } from '../database/discoveryLedger';
import { experience } from '../i18n/experience';
import { gamification } from '../i18n/gamification';
import { discoveryWords } from '../i18n/discovery';
import { collectionPage, collectionPageSize, collections, type Collection } from '../services/passportCollections';
import { useAtlasSession } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { formatNumber } from '../utils/format';

export function PassportCollections({ stamps, kind, select }: {
  stamps: DiscoveryStamp[]; kind?: Collection; select: (collection: Collection) => void;
}) {
  const { lang, t, scope, fogEpoch, appActive } = useAtlasSession();
  const router = useRouter();
  const visible = useIsFocused() && appActive;
  const words = experience[lang];
  const copy = gamification[lang];
  const navigation = discoveryWords[lang];
  const [page, setPage] = useState(0);
  const load = useCallback(async () => kind ? collectionPage(kind, scope, stamps, page) : undefined, [kind, scope, stamps, page]);
  const result = useAtlasQuery([scope, fogEpoch, kind, page].join(':'), load, undefined, visible && !!kind);
  const data = result.data;
  if (!kind) return <Panel>{collections.map((key) => <EntryRow key={key} title={words[key]}
    icon={<AtlasStamp tone={key === 'europeanCountries' ? 'country' : key === 'europeanCapitals' ? 'capital' : 'landmark'} size={36} />}
    onPress={() => select(key)} />)}</Panel>;

  return <Panel>
    {!data ? <ReadState dark={false} loading={t.loadingRecords} failed={result.failed ? t.databaseError : undefined}
      retry={{ label: t.retry, onPress: result.refresh }} /> : <>
      <Text style={typography.eyebrow}>{data.coverage === 'catalog' ? copy.setCatalog : data.coverage === 'partial' ? copy.setPartial : copy.setOpen}</Text>
      <Text style={typography.body}>{copy.found} · {formatNumber(data.visited, lang)}
        {data.coverage === 'catalog' && !!data.total ? ' / ' + formatNumber(data.total, lang) : ''}</Text>
      {data.coverage !== 'open' && <Text style={typography.small}>{words.collectionScope}</Text>}
      {data.coverage === 'partial' && data.country && <Action label={copy.download} compact secondary onPress={() =>
        router.push({ pathname: '/settings', params: { section: 'catalogs', country: data.country } })} />}
      {!data.rows.length && <EmptyState icon="badge" message={words.collectionEmpty} />}
      {data.rows.map((item) => <EntryRow key={item.id} title={item[lang]} end={item.visited ? words.entered : words.pending}
        onPress={() => item.territory ? router.push({ pathname: '/territories', params: { id: item.territory } })
          : router.push({ pathname: '/places', params: { placeId: item.id, country: item.country } })} />)}
      <View style={foundation.actions}>
        {page > 0 && <Action compact secondary label={navigation.previous} onPress={() => setPage((value) => value - 1)} />}
        {(page + 1) * collectionPageSize < data.total && <Action compact secondary label={navigation.more} onPress={() => setPage((value) => value + 1)} />}
      </View>
    </>}
  </Panel>;
}
