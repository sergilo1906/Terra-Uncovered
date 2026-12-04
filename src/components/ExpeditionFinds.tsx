// Els llocs i premis es mostren a partir dels esdeveniments amb data de l'expedició.
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import type { expeditionDiscoveries } from '../database/discoveryLedger';
import { experience } from '../i18n/experience';
import { useAtlasSession } from '../services/ExplorationProvider';
import { AtlasStamp, EntryRow } from './Editorial';
import { space, typography } from './theme';
import { Panel } from './ui';

export function ExpeditionFinds({ discoveries }: { discoveries: Awaited<ReturnType<typeof expeditionDiscoveries>> }) {
  const { lang } = useAtlasSession();
  const router = useRouter();
  const words = experience[lang];
  if (!discoveries.awards.length && !discoveries.places.length) return null;
  return <Panel style={{ gap: space.lg }}>
    {discoveries.awards.length > 0 && <View>
      <Text accessibilityRole="header" style={typography.subheading}>{words.rewardsEarned}</Text>
      {discoveries.awards.map(({ name_en, name_es, territory, kind }) => <EntryRow key={territory}
        title={lang === 'es' ? name_es : name_en} icon={<AtlasStamp tone={kind === 'country' ? 'country' : 'region'} size={36} />}
        onPress={() => router.push({ pathname: '/territories', params: { id: territory } })} />)}
    </View>}
    {discoveries.places.length > 0 && <View>
      <Text accessibilityRole="header" style={typography.subheading}>{words.firstVisits}</Text>
      {discoveries.places.map((visit) => <EntryRow key={visit.place} title={lang === 'es' ? visit.name_es : visit.name_en}
        detail={visit.capital ? words.capitalVisited : undefined}
        icon={<AtlasStamp tone={visit.capital ? 'country' : 'landmark'} size={36} />}
        onPress={() => {
          const country = (JSON.parse(visit.territories) as string[]).find((id) => id.startsWith('country:'))?.split(':')[1];
          router.push({ pathname: '/places', params: { placeId: visit.place, country } });
        }} />)}
    </View>}
  </Panel>;
}
