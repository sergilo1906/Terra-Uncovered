// Reproduïm com MapLibre elimina els fills buits abans de reconciliar el rumb.
import { Children, type ReactElement, type ReactNode } from 'react';
import { AtlasPositionLayer } from '../src/maps/AtlasPositionLayer';

jest.mock('@maplibre/maplibre-react-native', () => ({ GeoJSONSource: 'GeoJSONSource', Layer: 'Layer' }));
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useMemo: (read: () => unknown) => read(),
}));

function layers(stale: boolean, bearing?: number) {
  const fix = { longitude: -8.47, latitude: 51.90, accuracy: 10, timestamp: 1000 };
  const rendered = AtlasPositionLayer.type({ fix, stale, approximate: false, bearing }) as ReactElement<{ children: ReactNode }>;
  const source = Children.toArray(rendered.props.children)
    .find((child) => (child as ReactElement<{ id: string }>).props.id === 'exploration-position') as ReactElement<{ children: ReactNode }>;
  return new Map(
    (Children.toArray(source.props.children).filter(Boolean) as ReactElement<{ id: string }>[])
      .map((layer) => [layer.props.id, layer.key]),
  );
}

test('retains the MapLibre position layer keys when the course appears and is removed', () => {
  const stationary = layers(false);
  const moving = layers(false, 90);
  const remembered = layers(true);
  expect(stationary.has('atlas-gps-course')).toBe(false);
  expect(moving.has('atlas-gps-course')).toBe(true);
  expect(remembered.has('atlas-gps-course')).toBe(false);
  for (const id of ['atlas-gps-contrast', 'atlas-gps-seal', 'atlas-gps-mark']) {
    expect(stationary.get(id)).toContain(id);
    expect(moving.get(id)).toBe(stationary.get(id));
    if (id !== 'atlas-gps-mark') expect(remembered.get(id)).toBe(stationary.get(id));
  }
});
