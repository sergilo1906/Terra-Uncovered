// Els enllaços antics o incomplets tornen a un punt útil del quadern.
import { useRouter } from 'expo-router';
import { EmptyState, Page } from '../src/components/ui';
import { experience } from '../src/i18n/experience';
import { useAtlasSession } from '../src/services/ExplorationProvider';

export default function MissingRoute() {
  const { t, lang, welcomed } = useAtlasSession();
  const router = useRouter();
  return <Page standalone profile={false}>
    <EmptyState icon="map" message={t.routeUnavailable} action={{
      label: experience[lang].openMap, onPress: () => router.replace(welcomed ? '/explore' : '/'),
    }} />
  </Page>;
}
