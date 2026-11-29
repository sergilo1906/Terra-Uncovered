// Permet deixar un lot pendent i reprendre'l amb el mateix motor, dins la simulació.
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Panel } from '../components/ui';
import { foundation, typography } from '../components/theme';
import { activeTrip, finishTrip } from '../database/explorationRepository';
import { gpsSnapshot } from '../database/gpsInbox';
import { useExploration } from '../services/ExplorationProvider';
import { automaticScenarios, type AutomaticScenario, recoverSimulatedGps, simulateAutomaticGps } from './automaticGps';
import { simulateVisualAward, visualAwards } from './unlockSimulation';

export function GpsSimulationControls() {
  const { scope, lang, resetProgress, refreshSimulation } = useExploration();
  const spanish = lang === 'es';
  const [selected, select] = useState<AutomaticScenario>('walk');
  const [working, setWorking] = useState(false);
  const [result, announce] = useState('');
  if (!__DEV__ || scope !== 'simulation') return null;

  async function run(action: () => Promise<unknown>) {
    setWorking(true);
    try {
      await action();
      await refreshSimulation();
      const snapshot = await gpsSnapshot('simulation');
      announce(`${spanish ? 'Pendientes' : 'Pending'} · ${snapshot.pending}`);
    } catch { announce(spanish ? 'No se pudo procesar la simulación.' : 'The simulation could not be processed.'); }
    finally { setWorking(false); }
  }

  return <Panel>
    <Text style={typography.eyebrow}>{spanish ? 'Simulación GPS automática' : 'Automatic GPS simulation'}</Text>
    <View style={foundation.actions}>{(Object.keys(automaticScenarios) as AutomaticScenario[]).map((kind) => <Action key={kind}
      compact disabled={working} secondary={kind !== selected} label={automaticScenarios[kind][spanish ? 0 : 1]} onPress={() => select(kind)} />)}</View>
    <Action compact disabled={working} label={spanish ? 'Procesar escenario' : 'Process scenario'} onPress={() => { void run(() => simulateAutomaticGps(selected)); }} />
    <Action compact secondary disabled={working} label={spanish ? 'Guardar e interrumpir lote' : 'Store and interrupt batch'}
      onPress={() => { void run(() => simulateAutomaticGps(selected, true)); }} />
    <Action compact secondary disabled={working} label={spanish ? 'Recuperar cola' : 'Recover pending queue'} onPress={() => { void run(recoverSimulatedGps); }} />
    <Text style={typography.eyebrow}>{spanish ? 'Recompensas del atlas de prueba' : 'Test atlas rewards'}</Text>
    <View style={foundation.actions}>{visualAwards.map((id, index) => <Action key={id} compact secondary disabled={working}
      label={['Cork', 'Munster', spanish ? 'Irlanda' : 'Ireland', spanish ? 'Cataluña' : 'Catalonia', spanish ? 'España' : 'Spain'][index]}
      onPress={() => { void run(() => simulateVisualAward(id)); }} />)}</View>
    <Action compact secondary disabled={working} label={spanish ? 'Reiniciar solo la simulación' : 'Reset simulation only'} onPress={() => { void run(async () => {
      const trip = await activeTrip('simulation');
      if (trip) await finishTrip(trip.id, 'simulation');
      await resetProgress();
    }); }} />
    {!!result && <Text accessibilityLiveRegion="polite" style={typography.small}>{result}</Text>}
  </Panel>;
}
