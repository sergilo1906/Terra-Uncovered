// Permet comparar el dibuix i la cartografia local sobre el progrés fictici.
import { Switch, Text, View } from 'react-native';
import { foundation, typography } from '../components/theme';
import { Action } from '../components/ui';
import { useExploration } from '../services/ExplorationProvider';

const views = [
  { en: 'World', es: 'Mundo', center: [0, 27], zoom: 1.1 },
  { en: 'Ireland', es: 'Irlanda', center: [-8.0, 53.45], zoom: 5.8 },
  { en: 'Cork', es: 'Cork', center: [-8.474, 51.898], zoom: 15 },
  { en: 'Catalonia', es: 'Cataluña', center: [1.43, 41.65], zoom: 7 },
  { en: 'Reus', es: 'Reus', center: [1.108, 41.155], zoom: 15.5 },
] as const;

export function AtlasSimulationOptions({ offline, setOffline, blocks, setBlocks, show }: {
  offline: boolean;
  setOffline: (value: boolean) => void;
  blocks: boolean;
  setBlocks: (value: boolean) => void;
  show: (center: [number, number], zoom: number) => void;
}) {
  const { lang, scope } = useExploration();
  if (!__DEV__ || scope !== 'simulation') return null;
  const offlineLabel = lang === 'es' ? 'Simular mapa sin conexión' : 'Simulate offline map';
  const blockLabel = lang === 'es' ? 'Comparar máscara anterior' : 'Compare previous mask';
  return <>
    <Text style={typography.eyebrow}>{lang === 'es' ? 'Simulación visual' : 'Visual simulation'}</Text>
    <View style={foundation.actions}><Text style={typography.body}>{offlineLabel}</Text>
      <Switch accessibilityLabel={offlineLabel} value={offline} onValueChange={setOffline} /></View>
    <View style={foundation.actions}><Text style={typography.body}>{blockLabel}</Text>
      <Switch accessibilityLabel={blockLabel} value={blocks} onValueChange={setBlocks} /></View>
    <View style={foundation.actions}>{views.map(({ center, zoom, ...name }) => <Action key={name.en} compact secondary
      label={name[lang]} onPress={() => show([...center], zoom)} />)}</View>
  </>;
}
