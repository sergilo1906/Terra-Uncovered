/** @jest-environment node */
// Comprova l'ordre de la barra i els enllaços antics amb l'arbre de rutes del projecte.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { getRoutes } from 'expo-router/build/getRoutesCore';
import type { RequireContext } from 'expo-router/build/types';
import type { ReactElement } from 'react';
import { useWindowDimensions } from 'react-native';
import FieldLayout, { unstable_settings } from '../app/(field)/_layout';
import JournalRoute from '../app/journal';
import ProgressRoute from '../app/progress';
import StatsRoute from '../app/stats';
import { JournalEntryScreen } from '../src/screens/JournalScreen';
import { useAtlasSession } from '../src/services/ExplorationProvider';

jest.mock('react-native', () => ({ StyleSheet: { create: (styles: unknown) => styles }, useWindowDimensions: jest.fn(), View: 'View' }));
jest.mock('expo-router', () => ({
  Redirect: () => null, Tabs: Object.assign(() => null, { Screen: () => null }), useLocalSearchParams: jest.fn(),
}));
jest.mock('../src/components/FieldIcon', () => ({ FieldIcon: () => null }));
jest.mock('../src/components/theme', () => ({ atlasTabBar: {}, dimensions: { touch: 48 }, palette: {} }));
jest.mock('../src/components/useReducedMotion', () => ({ useReducedMotion: () => false }));
jest.mock('../src/services/ExplorationProvider', () => ({ useAtlasSession: jest.fn() }));
jest.mock('../src/screens/JournalScreen', () => ({ JournalEntryScreen: () => null }));

type Tab = ReactElement<{ name: string; options: { title: string; tabBarAccessibilityLabel: string } }>;
type Bar = ReactElement<{ children: Tab[]; backBehavior: string; screenOptions: { tabBarShowLabel: boolean } }>;

function readBar(lang: 'es' | 'en', width: number, fontScale: number) {
  jest.mocked(useAtlasSession).mockReturnValue({ lang } as ReturnType<typeof useAtlasSession>);
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 800, fontScale, scale: 1 });
  return FieldLayout() as Bar;
}

function routeFiles(directory: string, prefix = './'): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? routeFiles(join(directory, entry.name), prefix + entry.name + '/')
    : /\.[jt]sx?$/.test(entry.name) ? [prefix + entry.name] : []);
}

test('renders exactly five translated tabs in the same order as the product', () => {
  const es = readBar('es', 360, 1);
  const en = readBar('en', 360, 1);
  expect(es.props.children.map(({ props }) => props.name))
    .toEqual(['explore', 'discover', 'memories', 'passport', 'profile']);
  expect(es.props.children.map(({ props }) => props.options.title))
    .toEqual(['Mapa', 'Explorar', 'Recuerdos', 'Pasaporte', 'Perfil']);
  expect(en.props.children.map(({ props }) => props.options.title))
    .toEqual(['Map', 'Explore', 'Memories', 'Passport', 'Profile']);
  expect(unstable_settings.initialRouteName).toBe('explore');
  expect(es.props.backBehavior).toBe('history');
});

test('keeps the accessible names at compact widths and large text sizes', () => {
  const wide = readBar('es', 390, 1);
  const compact = readBar('es', 320, 2);
  expect(wide.props.screenOptions.tabBarShowLabel).toBe(true);
  expect(compact.props.screenOptions.tabBarShowLabel).toBe(false);
  for (const { props } of compact.props.children) expect(props.options.tabBarAccessibilityLabel).toBe(props.options.title);
});

test('matches the five tab entries to the actual route tree and retains secondary paths', () => {
  const context = Object.assign(() => ({}), {
    keys: () => routeFiles(join(__dirname, '../app')), id: 'app', resolve: (key: string) => key,
  }) as RequireContext;
  const root = getRoutes(context, {
    skipGenerated: true, importMode: 'lazy', ignoreEntryPoints: true,
    getSystemRoute: () => { throw new Error('Unexpected generated route'); },
  });
  const primary = root?.children.find(({ route }) => route === '(field)');
  expect(primary?.children.map(({ route }) => route).sort())
    .toEqual(readBar('en', 390, 1).props.children.map(({ props }) => props.name).sort());
  expect(root?.children.map(({ route }) => route)).toEqual(expect.arrayContaining([
    'index', 'journal', 'history', 'places', 'territories', 'summary/[id]', 'settings', 'achievements', 'progress', 'stats',
  ]));
});

test('redirects old unqualified journal and statistics links to their tab', () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  expect(JournalRoute()).toMatchObject({ type: Redirect, props: { href: '/memories' } });
  for (const route of [ProgressRoute, StatsRoute]) {
    expect(route()).toMatchObject({ type: Redirect, props: { href: '/profile' } });
  }
});

test('keeps the expedition identifier and distinguishes opening a record from editing notes', () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ openTrip: '73' });
  expect(JournalRoute()).toMatchObject({ type: JournalEntryScreen, props: { openTrip: '73', edit: undefined } });
  jest.mocked(useLocalSearchParams).mockReturnValue({ openTrip: '73', edit: '0' });
  expect(JournalRoute()).toMatchObject({ type: JournalEntryScreen, props: { openTrip: '73', edit: '0' } });
});
