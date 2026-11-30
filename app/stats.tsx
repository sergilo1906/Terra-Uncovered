import { Redirect } from 'expo-router';

// Els enllaços antics continuen obrint el mateix apartat d'estadístiques.
export default function StatisticsRoute() {
  return <Redirect href="/progress" />;
}
