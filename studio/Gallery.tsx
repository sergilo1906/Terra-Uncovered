// Banc visual per provar estils, controls i comportament sense dades personals.
import { useState } from 'react';
import { View } from 'react-native';
import { useDesignTheme } from '../src/design/ThemeContext';
import { iconCatalogV2, type IconNameV2 } from '../src/design/icons';
import { layoutV2, radiusV2, spaceV2, typographyV2, type TypographyScale } from '../src/design/tokens';
import { Badge, Button, Checkbox, Choices, Divider, Field, Icon, IconButton, ListItem, Metric, Progress, SectionHeader, Toggle, Type } from '../src/components/v2/Primitives';
import { AchievementCard, BrandEmblem, MemoryCard, Overlay, PassportStamp, StateBlock, Toast, TrackingIndicator } from '../src/components/v2/Surfaces';
import { Page, ScreenTitle, s } from './Pages';
import type { Copy } from './copy';

const samplePhoto = require('./art/memory-coast.jpg');

export function Gallery({ t, stamps, themes, setScale }: {
  t: Copy; stamps: Record<'visited' | 'unlocked' | 'historical' | 'pending' | 'completed', string>;
  themes: string[]; setScale: (value: string) => void;
}) {
  const { colors, preference, setPreference, previewScale } = useDesignTheme();
  const [switched, setSwitched] = useState(true);
  const [checked, setChecked] = useState(false);
  const [radio, setRadio] = useState('1');
  const [value, setValue] = useState('');
  const [toast, showToast] = useState(false);
  const [panel, setPanel] = useState<'sheet' | 'modal'>();
  const [status, setStatus] = useState('userNew');
  const states = ['userNew', 'noTracks', 'noPhotos', 'noMemories', 'noStamps', 'find', 'disabledGps', 'allowDenied', 'offline', 'catalog', 'downloading', 'error', 'processing'] as const;
  const state = states.find((key) => key === status) ?? 'userNew';
  return <Page>
    <ScreenTitle title={t.gallery} />
    <Choices label={t.theme} value={preference} onChange={setPreference}
      options={(['system', 'light', 'dark'] as const).map((value, i) => ({ value, label: themes[i] }))} />
    <Choices label={t.typography} value={String(previewScale * 100)} onChange={setScale}
      options={['100', '150', '200'].map((value) => ({ value, label: value + '%' }))} />
    <Divider />
    <SectionHeader title={t.palette} />
    <View style={s.wrap}>
      {(['bgPrimary', 'surfaceElevated', 'textPrimary', 'actionPrimary', 'accentEditorial', 'info'] as const).map((role) =>
        <View key={role} style={{ gap: spaceV2.xs }}>
          <View style={{ minWidth: layoutV2.touchMin, height: spaceV2.xxxl, borderRadius: radiusV2.sm,
            borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors[role] }} />
          <Type variant="label">{colors[role]}</Type>
        </View>)}
    </View>
    <SectionHeader title={t.typography} />
    <View style={s.wrap}>{([24, 48, 120] as const).map((size) => <BrandEmblem key={size} size={size} />)}</View>
    {(Object.keys(typographyV2) as (keyof TypographyScale)[]).map((variant) => <Type key={variant} variant={variant}>{t.coast}</Type>)}
    <SectionHeader title={t.spacing} />
    <View style={s.wrap}>{[spaceV2.xs, spaceV2.sm, spaceV2.md, spaceV2.lg, spaceV2.xl, spaceV2.xxl, spaceV2.xxxl, layoutV2.touchMin].map((size) =>
      <View key={size} style={{ gap: spaceV2.sm, alignItems: 'center' }}>
        <View style={{ width: size, height: size, backgroundColor: colors.progressTrack }} />
        <Type variant="label">{size}</Type>
      </View>)}</View>
    <SectionHeader title={t.icons} />
    <View style={s.wrap}>{(Object.keys(iconCatalogV2) as IconNameV2[]).map((name) =>
      <View key={name} style={{ padding: spaceV2.sm }}><Icon name={name} /></View>)}</View>
    <SectionHeader title={t.controls} />
    <View style={s.wrap}>
      <Button icon="trail" label={t.next} onPress={() => showToast(true)} />
      <Button label={t.disabled} disabled onPress={() => showToast(true)} />
      <Button label={t.sync} pending onPress={() => showToast(true)} />
      <IconButton icon="camera" label={t.camera} floating onPress={() => showToast(true)} />
      <Button label={t.sheet} variant="secondary" onPress={() => setPanel('sheet')} />
      <Button label={t.modal} variant="quiet" onPress={() => setPanel('modal')} />
    </View>
    <Toggle label={t.auto} value={switched} onChange={setSwitched} />
    <Checkbox label={t.option} value={checked} onChange={setChecked} />
    <Choices label={t.navVariants.replace('|', ' / ')} value={radio} onChange={setRadio} radio
      options={t.navVariants.split('|').map((label, index) => ({ label, value: String(index) }))} />
    <Field label={t.searchSite} search value={value} onChangeText={setValue} error={value.length > 12 ? t.errorCopy : undefined} />
    <Toggle label={t.autoCopy} value={false} onChange={setSwitched} disabled />
    <ListItem title={t.aboutMap} detail={t.approximateCopy} icon="map" onPress={() => setPanel('sheet')} />
    <Metric label={t.area} value="2,4 km²" prominent />
    <MemoryCard title={t.memory} details={t.memoryDates} image={samplePhoto} action={t.memoryDetails} onPress={() => setPanel('sheet')} />
    <AchievementCard title={t.achievement} summary={t.aim} progress={.6} state={stamps.pending} />
    <Progress label={t.collection} value={.6} /><Progress label={t.collection} value={.75} ring />
    <Badge label={t.allowDenied} tone="error" icon="warning" />
    <TrackingIndicator label={t.follow} state="active" />
    <TrackingIndicator label={t.approximate} state="issue" />
    <View style={s.wrap}>{Object.entries(stamps).map(([state, label]) => <PassportStamp key={state}
      state={state as keyof typeof stamps} name={t.place} label={label} emblem="compass" />)}</View>
    <SectionHeader title={t.reference} />
    <Choices label={t.reference} value={status} onChange={setStatus} options={states.map((value) => ({ value, label: t[value] }))} />
    <StateBlock title={t[state]} detail={state === 'offline' ? t.offlineCopy : state === 'error' ? t.errorCopy
      : state === 'allowDenied' ? t.allowDeniedCopy : state === 'disabledGps' ? t.disabledGpsCopy
      : state === 'catalog' ? t.catalogCopy : t.emptyCopy}
      kind={['find', 'downloading', 'processing'].includes(state) ? 'loading' : ['error', 'catalog'].includes(state) ? 'error'
        : state === 'offline' ? 'offline' : ['allowDenied', 'disabledGps'].includes(state) ? 'permission' : 'empty'}
      action={t.retry} onAction={() => showToast(true)} />
    {toast && <Toast label={t.pressed} tone="success" closeLabel={t.close} dismiss={() => showToast(false)} />}
    {panel && <Overlay title={t[panel]} closeLabel={t.close} onClose={() => setPanel(undefined)} sheet={panel === 'sheet'}>
      <Type>{t.option}</Type>
    </Overlay>}
  </Page>;
}
