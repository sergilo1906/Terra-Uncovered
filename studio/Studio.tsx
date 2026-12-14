// Navegació pròpia del prototip. No importem ni el router ni els proveïdors del producte.
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { DesignThemeProvider, useDesignTheme } from '../src/design/ThemeContext';
import { type IconNameV2 } from '../src/design/icons';
import { roomyLayout } from '../src/design/accessibility';
import { elevationV2, layoutV2, radiusV2, spaceV2 } from '../src/design/tokens';
import { Button, Choices, Icon, IconButton, Type } from '../src/components/v2/Primitives';
import { BrandEmblem, Overlay, Toast } from '../src/components/v2/Surfaces';
import { designV2Copy } from '../src/i18n/designV2';
import type { Language } from '../src/i18n/strings';
import { Atlas, variants, type MapVariant } from './Atlas';
import { CameraFlow, DetailFlow, ImportFlow, SettingsFlow, StateFlow, Updates, WelcomeFlow, type Flow, type SamplePhoto } from './Flows';
import { Gallery } from './Gallery';
import { Explore, Memories, Profile, Passport } from './Pages';
import { studioCopy } from './copy';

const tabs = ['map', 'explore', 'memories', 'passport', 'profile'] as const;
type Tab = (typeof tabs)[number];
const controls: Record<Tab, IconNameV2> = { map: 'map', explore: 'compass', memories: 'album', passport: 'stamp', profile: 'profile' };

export function Studio() {
  const [limit, setLimit] = useState(false);
  const [scale, setScale] = useState('100');
  return <SafeAreaProvider><DesignThemeProvider initialPreference="light" overrideReducedMotion={limit} previewScale={Number(scale) / 100}>
    <Workspace limit={limit} setLimit={setLimit} scale={scale} setScale={setScale} />
  </DesignThemeProvider></SafeAreaProvider>;
}

function Workspace({ limit, setLimit, scale, setScale }: {
  limit: boolean; setLimit: (value: boolean) => void; scale: string; setScale: (value: string) => void;
}) {
  const { colors, isDark } = useDesignTheme();
  const { width, fontScale } = useWindowDimensions();
  const [lang, setLang] = useState<Language>('es');
  const [tab, select] = useState<Tab>('map');
  const [variant, setVariant] = useState<MapVariant>('clean');
  const [gallery, showGallery] = useState(false);
  const [menu, showMenu] = useState(false);
  const [floating, setFloating] = useState(false);
  const [flow, open] = useState<Flow>();
  const [favorites, setFavorites] = useState<number[]>([]);
  const [place, setPlace] = useState(0);
  const [imported, setImported] = useState<number[]>([]);
  const [photo, setPhoto] = useState<SamplePhoto>();
  const [first, setFirst] = useState(false);
  const [filterFocus, setFilterFocus] = useState(false);
  const [saved, showSaved] = useState(false);
  const t = studioCopy[lang];
  const ui = designV2Copy[lang];
  const themes = [ui.systemMode, ui.lightMode, ui.darkMode];
  const simpleTabWidth = roomyLayout(width, fontScale * Number(scale) / 100);
  const close = () => open(undefined);
  const mapOf = (next: MapVariant) => { select('map'); setVariant(next); close(); };
  const flowTitle: Record<Flow, string> = { camera: t.camera, catalog: t.catalog, history: t.history, import: t.importTitle,
    memory: t.memory, memoryText: t.memory2, permissions: t.whyGps, recent: t.recent, search: t.search,
    settings: t.settings, territory: t.aboutMap, welcome: t.setup };

  function trigger(next: Flow) {
    if (next === 'search') { select('explore'); setFilterFocus(true); return; }
    if (next === 'history') { mapOf('history'); return; }
    open(next);
  }
  function showPlace(id: number) {
    setPlace(id); setVariant('territory'); select('map'); open('territory');
  }

  return <SafeAreaView style={[styles.root, { backgroundColor: colors.bgPrimary }]}>
    <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
    <View style={[styles.header, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}>
      <BrandEmblem size={simpleTabWidth ? 36 : 28} />
      <View style={styles.brand}><Type variant={simpleTabWidth ? 'titleSecondary' : 'body'} header>Terra Uncovered</Type>
        <Type variant={simpleTabWidth ? 'bodySecondary' : 'label'} tone="textSecondary">{t.demo}</Type></View>
      <IconButton icon="settings" label={t.reference} onPress={() => showMenu(true)} />
    </View>
    {gallery ? <Gallery t={t} themes={themes} stamps={ui.stampStates} setScale={setScale} /> : <>
      {tab === 'map' && <Atlas copy={t} variant={variant} setVariant={setVariant} open={trigger} first={first} />}
      {tab === 'explore' && <Explore t={t} open={trigger} choose={showPlace} favorites={favorites} searchOnOpen={filterFocus} />}
      {tab === 'memories' && <Memories t={t} open={trigger} imported={imported} photo={photo} />}
      {tab === 'passport' && <Passport t={t} stamps={ui.stampStates} open={trigger} />}
      {tab === 'profile' && <Profile t={t} open={trigger} />}
      <View style={[styles.bar, { backgroundColor: colors.tabBarBg, borderColor: colors.tabBarBorder },
        floating && { margin: spaceV2.sm, borderWidth: 1, borderRadius: radiusV2.lg, boxShadow: elevationV2.float }]}>
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={!simpleTabWidth}
          accessibilityRole="tablist" contentContainerStyle={{ flexGrow: 1 }}>
          {tabs.map((key) => <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: key === tab }}
            accessibilityLabel={ui.tabs[key]} onPress={() => { select(key); setFilterFocus(false); setFirst(false); }}
            style={({ pressed }) => [styles.tab, simpleTabWidth ? { flex: 1 } : { minWidth: 105 },
              { backgroundColor: pressed || key === tab ? colors.surfacePressed : 'transparent' }]}>
            <View style={[styles.tabMark, { backgroundColor: key === tab ? colors.interactive : 'transparent' }]} />
            <Icon name={controls[key]} color={key === tab ? colors.interactive : colors.textSecondary} />
            <Type variant="label" style={{ textAlign: 'center' }}>
              {ui.tabs[key]}</Type>
          </Pressable>)}
        </ScrollView>
      </View>
    </>}
    {saved && <Toast label={t.pressed} tone="success" closeLabel={t.close} dismiss={() => showSaved(false)} />}
    {menu && <Overlay title={t.reference} closeLabel={t.close} onClose={() => showMenu(false)} sheet>
      <Choices label={t.prototype} value={gallery ? 'gallery' : 'prototype'} onChange={(next) => { showGallery(next === 'gallery'); showMenu(false); }}
        options={[{ value: 'prototype', label: t.prototype }, { value: 'gallery', label: t.gallery }]} />
      <Choices label={t.demo} value={lang} onChange={setLang} options={[{ value: 'es', label: 'Español' }, { value: 'en', label: 'English' }]} />
      <Choices label={t.tabsMap} value={variant} onChange={(value) => {
        showGallery(false); setFirst(false); mapOf(value); showMenu(false);
      }} options={variants.map((value, i) => ({ value, label: t.modes.split('|')[i] }))} />
      <Choices label={ui.studioTitle} value={floating ? 'floating' : 'integrated'} onChange={(value) => setFloating(value === 'floating')}
        options={t.navVariants.split('|').map((label, index) => ({ value: index ? 'floating' : 'integrated', label }))} />
      <Button label={t.setup} icon="compass" onPress={() => { showMenu(false); open('welcome'); }} />
      <Button label={t.settings} icon="settings" variant="secondary" onPress={() => { showMenu(false); open('settings'); }} />
    </Overlay>}
    {flow && <Overlay key={flow} title={flowTitle[flow]} closeLabel={t.close} onClose={close} sheet={flow !== 'welcome' && flow !== 'camera'}>
      {flow === 'settings' && <SettingsFlow t={t} modeLabels={themes} limitMotion={limit} setLimitMotion={setLimit} />}
      {flow === 'welcome' && <WelcomeFlow t={t} close={() => mapOf('clean')} finish={(auto) => { showGallery(false); setFirst(true); mapOf(auto ? 'follow' : 'clean'); }} />}
      {flow === 'recent' && <Updates t={t} close={close} />}
      {flow === 'camera' && <CameraFlow t={t} close={close} save={(sample) => { setPhoto(sample); select('memories'); showSaved(true); close(); }} />}
      {flow === 'import' && <ImportFlow t={t} close={close} imported={imported} setImported={setImported} />}
      {(flow === 'permissions' || flow === 'catalog') && <StateFlow t={t} close={close} kind={flow} />}
      {(flow === 'memory' || flow === 'memoryText' || flow === 'territory') &&
        <DetailFlow t={t} kind={flow} place={place} saved={favorites.includes(place)} close={() => mapOf(flow === 'territory' ? 'territory' : 'history')}
          toggle={() => setFavorites((previous) => previous.includes(place) ? previous.filter((id) => id !== place) : [...previous, place])} />}
    </Overlay>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spaceV2.lg, paddingVertical: spaceV2.sm,
    gap: spaceV2.md, borderBottomWidth: StyleSheet.hairlineWidth },
  brand: { flex: 1, minWidth: 0 },
  bar: { borderTopWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  tab: { minHeight: layoutV2.touchMin, alignItems: 'center', justifyContent: 'center', paddingVertical: spaceV2.sm, paddingHorizontal: 2, gap: 4 },
  tabMark: { width: 18, height: 2, borderRadius: radiusV2.pill },
});
