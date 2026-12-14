/** @jest-environment node */
// Comprova l'ordre de la barra i els enllaços antics amb l'arbre de rutes del projecte.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { getRoutes } from 'expo-router/build/getRoutesCore';
import type { RequireContext } from 'expo-router/build/types';
import type { ReactElement } from 'react';
import { fieldTabRows } from '../src/components/FieldTabBar';
import FieldLayout, { unstable_settings } from '../app/(field)/_layout';
import JournalRoute from '../app/journal';
import ProgressRoute from '../app/progress';
import StatsRoute from '../app/stats';
import { JournalEntryScreen } from '../src/screens/JournalScreen';
import { useAtlasSession } from '../src/services/ExplorationProvider';
import { mapRouteRecord } from '../src/utils/routeParams';

jest.mock('react-native', () => ({ StyleSheet: { create: (styles: unknown) => styles }, View: 'View' }));
jest.mock('expo-router', () => ({
  Redirect: () => null, Tabs: Object.assign(() => null, { Screen: () => null }), useLocalSearchParams: jest.fn(),
}));
jest.mock('../src/components/v2/Primitives', () => ({ Icon: () => null, Type: () => null }));
jest.mock('../src/design/tokens', () => ({ iconSizesV2: {}, layoutV2: {}, radiusV2: {}, spaceV2: {}, strokeV2: {}, motionV2: { duration: { instant: 0, fast: 160 } } }));
jest.mock('../src/design/ThemeContext', () => ({ useDesignTheme: jest.fn(() => ({ colors: {}, reducedMotion: false })) }));
jest.mock('../src/services/ExplorationProvider', () => ({ useAtlasSession: jest.fn() }));
jest.mock('../src/screens/JournalScreen', () => ({ JournalEntryScreen: () => null }));

type Tab = ReactElement<{ name: string; options: { title: string; tabBarAccessibilityLabel: string } }>;
type Bar = ReactElement<{ children: Tab[]; backBehavior: string; detachInactiveScreens: boolean; screenOptions: { freezeOnBlur: boolean; animation: string } }>;

function readBar(lang: 'es' | 'en') {
  jest.mocked(useAtlasSession).mockReturnValue({ lang } as ReturnType<typeof useAtlasSession>);
  return FieldLayout() as Bar;
}

function routeFiles(directory: string, prefix = './'): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? routeFiles(join(directory, entry.name), prefix + entry.name + '/')
    : /\.[jt]sx?$/.test(entry.name) ? [prefix + entry.name] : []);
}

test('renders exactly five translated tabs in the same order as the product', () => {
  const es = readBar('es');
  const en = readBar('en');
  expect(es.props.children.map(({ props }) => props.name))
    .toEqual(['explore', 'discover', 'memories', 'passport', 'profile']);
  expect(es.props.children.map(({ props }) => props.options.title))
    .toEqual(['Mapa', 'Explorar', 'Recuerdos', 'Pasaporte', 'Perfil']);
  expect(en.props.children.map(({ props }) => props.options.title))
    .toEqual(['Map', 'Explore', 'Memories', 'Passport', 'Profile']);
  expect(unstable_settings.initialRouteName).toBe('explore');
  expect(es.props.backBehavior).toBe('history');
  expect(es.props.detachInactiveScreens).toBe(false);
  expect(es.props.screenOptions.freezeOnBlur).toBe(true);
});

test('uses two rows instead of hiding names with enlarged text or narrow safe areas', () => {
  expect(fieldTabRows(320, 1).map((row) => row.length)).toEqual([5]);
  expect(fieldTabRows(390, 2).map((row) => row.length)).toEqual([3, 2]);
  expect(fieldTabRows(306, 1).flat().map(({ route }) => route)).toEqual(readBar('en').props.children.map(({ props }) => props.name));
  for (const { props } of readBar('es').props.children) expect(props.options.tabBarAccessibilityLabel).toBe(props.options.title);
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
    .toEqual(readBar('en').props.children.map(({ props }) => props.name).sort());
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

test('returns from a focused map to the real place, territory or read-only journal entry', () => {
  expect(mapRouteRecord('place', 'cork-market', 'IRL'))
    .toEqual({ pathname: '/places', params: { placeId: 'cork-market', country: 'IRL' } });
  expect(mapRouteRecord('territory', 'country:IRL', undefined))
    .toEqual({ pathname: '/territories', params: { id: 'country:IRL' } });
  expect(mapRouteRecord('journey', '73', undefined))
    .toEqual({ pathname: '/journal', params: { openTrip: '73', edit: '0' } });
  for (const invalid of ['', ['73'], '0', '-1', '9007199254740993']) {
    expect(mapRouteRecord('journey', invalid, undefined)).toBeUndefined();
  }
  expect(mapRouteRecord('/settings', '73', undefined)).toBeUndefined();
});
