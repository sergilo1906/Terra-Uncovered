// Mostra la benvinguda una sola vegada i després obre l'atles d'exploració.
import { Redirect } from 'expo-router';
import { WelcomeScreen } from '../src/screens/WelcomeScreen';
import { useExploration } from '../src/services/ExplorationProvider';

export default function WelcomeRoute() {
  const { welcomed } = useExploration();
  return welcomed ? <Redirect href="/explore" /> : <WelcomeScreen />;
}
