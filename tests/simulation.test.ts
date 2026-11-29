// Exercita els vuit escenaris del simulador amb el mateix motor de descobriment.
import { scenarioLabels, simulatedRoute, type SimulationScenario } from '../src/development/simulationRoute';
import { exploreFix } from '../src/exploration/engine';
import { placesAt } from '../src/exploration/places';
import type { Fix } from '../src/types/exploration';

function replay(scenario: SimulationScenario) {
  const fixes = simulatedRoute(30_000, scenario);
  let anchor: Fix | null = null;
  let previous: Fix | null = null;
  return fixes.map((fix) => {
    const discovery = exploreFix(anchor, fix, previous);
    if (!discovery) throw Error(`Invalid sample in ${scenario}`);
    if (discovery.stroke) anchor = fix;
    previous = fix;
    return discovery;
  });
}

test.each(Object.keys(scenarioLabels) as SimulationScenario[])('%s produces valid 40 m footprints', (scenario) => {
  const strokes = replay(scenario).flatMap(({ stroke }) => stroke ? [stroke] : []);
  expect(strokes.length).toBeGreaterThan(3);
  expect(strokes.every(({ radius }) => radius === 40)).toBe(true);
});

test('crosses the stored country boundaries and keeps signal loss and long journeys disconnected', () => {
  const countries = simulatedRoute(30_000, 'border').flatMap((fix) => placesAt(fix).filter(({ kind }) => kind === 'country'));
  expect(new Set(countries.map(({ nameEn }) => nameEn))).toEqual(new Set(['France', 'Spain']));
  expect(replay('tunnel').filter(({ stroke }) => stroke && !stroke.from)).toHaveLength(2);
  expect(replay('distance').filter(({ stroke }) => stroke && !stroke.from)).toHaveLength(3);
});

test('the repeated scenario awards the same set of cells as the single urban route', () => {
  expect(new Set(replay('repeat').flatMap(({ cells }) => cells))).toEqual(new Set(replay('urban').flatMap(({ cells }) => cells)));
});
