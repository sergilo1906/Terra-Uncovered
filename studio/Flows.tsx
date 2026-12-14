// Fluxos navegables de benvinguda, permisos i records. Totes les accions són de mostra.
import { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { Badge, Button, Card, Checkbox, Choices, Divider, Field, ListItem, Progress, SectionHeader, Toggle, Type } from '../src/components/v2/Primitives';
import { BrandEmblem, DiscoveryCard, StateBlock, Toast } from '../src/components/v2/Surfaces';
import { useDesignTheme, type ThemePreference } from '../src/design/ThemeContext';
import { type IconNameV2 } from '../src/design/icons';
import { mapPaletteV2, motionV2, radiusV2, spaceV2 } from '../src/design/tokens';
import { chart } from './Atlas';
import type { Copy } from './copy';

export type Flow = 'welcome' | 'permissions' | 'recent' | 'camera' | 'import' | 'memory' | 'memoryText' |
  'settings' | 'catalog' | 'search' | 'territory' | 'history';
type FlowProps = { t: Copy; close: () => void };

function Illustration({ reveal = false, label }: { reveal?: boolean; label: string }) {
  const { reducedMotion } = useDesignTheme();
  const [mist] = useState(() => new Animated.Value(reveal ? 0.72 : 0));
  useEffect(() => {
    const animation = Animated.timing(mist, { toValue: 0, duration: reveal && !reducedMotion ? motionV2.duration.reveal : 0, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [mist, reducedMotion, reveal]);
  return <View style={styles.illustration} accessible accessibilityRole="image" accessibilityLabel={label}>
    <Image source={chart} resizeMode="cover" style={styles.image} accessible={false} />
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: mapPaletteV2.unknownFogDeep, opacity: mist }]} />
  </View>;
}

const permissionKeys = ['allowDenied', 'approximate', 'disabledGps', 'find', 'error', 'offline'] as const;
function PermissionChoice({ t, onChoose }: { t: Copy; onChoose: () => void }) {
  const [state, setState] = useState<(typeof permissionKeys)[number]>('allowDenied');
  const explanation = { allowDenied: t.allowDeniedCopy, approximate: t.approximateCopy, disabledGps: t.disabledGpsCopy,
    find: t.gpsWait, error: t.errorCopy, offline: t.offlineCopy };
  return <>
    <Choices label={t.whyGps} value={state} onChange={setState} options={permissionKeys.map((value) => ({ value, label: t[value] }))} />
    <StateBlock title={t[state]} detail={explanation[state]} kind={state === 'find' ? 'loading' : state === 'error' ? 'error' : state === 'offline' ? 'offline' : 'permission'}
      action={t.previewLocation} onAction={onChoose} />
  </>;
}

export function WelcomeFlow({ t, close, finish }: FlowProps & { finish: (auto: boolean) => void }) {
  const [step, setStep] = useState(0);
  const [alternatives, showAlternatives] = useState(false);
  return <>
    {step === 0 && <>
      <View style={{ alignItems: 'center', gap: spaceV2.md }}><BrandEmblem size={104} />
        <Type variant="display" header style={{ textAlign: 'center' }}>{t.title}</Type>
        <Type tone="textSecondary" style={{ textAlign: 'center' }}>{t.welcome}</Type></View>
      <Illustration label={t.memoriesArt} /><Button label={t.begin} onPress={() => setStep(1)} />
    </>}
    {step === 1 && <>
      <StateBlock kind="permission" title={t.whyGps} detail={t.gpsCopy} action={t.whileUsing} onAction={() => setStep(2)} />
      {alternatives && <PermissionChoice t={t} onChoose={() => setStep(3)} />}
      <Button label={t.reference} variant="quiet" selected={alternatives} onPress={() => showAlternatives(!alternatives)} />
    </>}
    {step === 2 && <StateBlock kind="loading" title={t.find} detail={t.gpsWait} action={t.previewLocation} onAction={() => setStep(3)} />}
    {step === 3 && <>
      <Illustration reveal label={t.first} />
      <DiscoveryCard title={t.first} label={t.place} icon="pin" detail={t.firstCopy} action={t.next} onPress={() => setStep(4)} />
    </>}
    {step === 4 && <>
      <StateBlock kind="permission" icon="locate" title={t.auto} detail={t.autoCopy} action={t.activate} onAction={() => finish(true)} />
      <Button label={t.later} variant="secondary" onPress={() => finish(false)} />
    </>}
    {step > 0 && <Button label={t.back} variant="quiet" onPress={() => setStep(step - 1)} />}
    {step < 4 && <Button label={t.skip} variant="quiet" onPress={close} />}
  </>;
}

export function Updates({ t, close, empty }: FlowProps & { empty?: boolean }) {
  const [event, setEvent] = useState(empty ? '6' : '0');
  const labels = t.discoveryLabels.split('|');
  const copy = [t.recentCopy, t.placeDetails, 'Portugal', t.coast, t.rankNext, t.collection];
  const icons: IconNameV2[] = ['trail', 'pin', 'stamp', 'territory', 'trophy', 'check'];
  const index = Number(event);
  return <>
    <Choices label={t.recent} value={event} onChange={setEvent} options={labels.map((label, i) => ({ label, value: String(i) }))} />
    {index === 6 ? <StateBlock title={t.recentEmpty} detail={t.emptyCopy} />
      : index < 2 ? <Badge label={copy[index]} tone="success" icon={icons[index]} />
        : <DiscoveryCard title={copy[index]} detail={index === 2 ? t.passport : index === 3 ? t.area : t.identity}
          label={labels[index]} action={t.mapOpen} icon={icons[index]} onPress={close} />}
  </>;
}

export type SamplePhoto = { note: string; hasLocation: boolean; attached: boolean };
export function CameraFlow({ t, close, save }: FlowProps & { save: (photo: SamplePhoto) => void }) {
  const [captured, setCaptured] = useState(false);
  const [location, includeLocation] = useState(true);
  const [attach, setAttach] = useState(true);
  const [note, setNote] = useState('');
  return <>
    <Illustration label={t.memoriesArt} />
    {captured ? <>
      <SectionHeader title={t.photoReview} />
      <Badge label={location ? t.photoLocation : t.photoNoLocation} icon={location ? 'locate' : 'lock'} />
      <Toggle label={t.whyGps} value={location} onChange={includeLocation} />
      <Toggle label={t.attachPhoto} value={attach} onChange={setAttach} />
      <Field label={t.notes} value={note} onChangeText={setNote} multiline maxLength={240} placeholder={t.notesPlaceholder} />
      <Button label={t.savePhoto} onPress={() => save({ note: note.trim(), hasLocation: location, attached: attach })} icon="check" />
      <Button label={t.discard} variant="quiet" onPress={close} />
    </> : <><Type>{t.cameraCopy}</Type><Button label={t.shutter} icon="camera" onPress={() => setCaptured(true)} /></>}
  </>;
}

export function ImportFlow({ t, close, imported, setImported }: FlowProps & {
  imported: number[]; setImported: (value: number[]) => void;
}) {
  const [step, setStep] = useState(0);
  const [selection, setSelection] = useState([true, true]);
  const [before] = useState(imported);
  return <>
    {step === 0 && <StateBlock kind="permission" icon="photo" title={t.importConsent} detail={t.importCopy} action={t.next} onAction={() => setStep(1)} />}
    {step === 1 && <><Progress label={t.importProgress} value={.6} />
      <StateBlock kind="loading" title={t.importProgress} detail={t.facts} action={t.importReview} onAction={() => setStep(2)} /></>}
    {step === 2 && <>
      <Illustration label={t.memoriesArt} />
      <SectionHeader title={t.importReview} /><Badge label={t.history} icon="calendar" />
      {[t.memory, t.memory2].map((title, index) => <Checkbox key={title} label={title} value={selection[index]}
        onChange={(value) => setSelection((prior) => prior.map((selected, i) => i === index ? value : selected))} />)}
      <Button label={t.confirm} disabled={selection.every((value) => !value)} onPress={() => {
        setImported([...new Set([...imported, ...selection.flatMap((chosen, index) => chosen ? [index] : [])])]);
        setStep(3);
      }} />
    </>}
    {step === 3 && <Toast label={t.imported} tone="success" closeLabel={t.close} dismiss={close} />}
    {step === 3 ? <Button label={t.undo} variant="secondary" onPress={() => { setImported(before); close(); }} />
      : <Button label={t.cancel} variant="quiet" onPress={close} />}
  </>;
}

export function StateFlow({ t, close, kind }: FlowProps & { kind: 'permissions' | 'catalog' }) {
  const [step, setStep] = useState(0);
  if (kind === 'permissions') return <PermissionChoice t={t} onChoose={close} />;
  return step === 0 ? <StateBlock title={t.catalog} detail={t.catalogCopy} kind="error" action={t.retry} onAction={() => setStep(1)} />
    : <><Progress label={t.downloading} value={.65} />
      <StateBlock title={t.downloading} detail={t.facts} action={t.cancel} onAction={() => setStep(0)} kind="loading" /></>;
}

export function DetailFlow({ t, close, kind, place, saved, toggle }: FlowProps & {
  kind: 'memory' | 'memoryText' | 'territory'; place: number; saved: boolean; toggle: () => void;
}) {
  const title = kind === 'territory' ? [t.place, t.place2, t.place3][place] : kind === 'memory' ? t.memory : t.memory2;
  const detail = kind === 'territory' ? [t.placeDetails, t.place2details, t.place3details][place]
    : kind === 'memory' ? t.memoryDates : t.memoryDates2;
  return <>
    {kind !== 'memoryText' && <Illustration label={t.memoriesArt} />}
    <SectionHeader title={title} /><Type tone="textSecondary">{detail}</Type>
    <Divider /><Type>{kind === 'territory' ? t.aim : t.memoryNotes}</Type>
    {kind === 'territory' && <Button label={saved ? t.unbookmark : t.bookmark} variant="secondary" icon="pin" selected={saved} onPress={toggle} />}
    <Button label={t.mapOpen} onPress={close} icon="map" />
  </>;
}

export function SettingsFlow({ t, modeLabels, limitMotion, setLimitMotion }: {
  t: Copy; modeLabels: string[]; limitMotion: boolean; setLimitMotion: (value: boolean) => void;
}) {
  const { preference, setPreference } = useDesignTheme();
  const [section, setSection] = useState(4);
  const headings = t.levelNames.split('|'), details = t.settingsDetails.split('|');
  return <>
    <Card editorial><SectionHeader title={headings[section]} /><Type>{details[section]}</Type>
      {section === 4 && <>
        <Choices label={t.theme} value={preference} onChange={setPreference}
          options={(['system', 'light', 'dark'] as ThemePreference[]).map((value, i) => ({ value, label: modeLabels[i] }))} />
        <Toggle label={t.motion} value={limitMotion} onChange={setLimitMotion} />
      </>}
    </Card>
    {headings.map((title, index) => <ListItem key={title} title={title} icon="settings" selected={section === index} onPress={() => setSection(index)} />)}
  </>;
}

const styles = StyleSheet.create({
  illustration: { borderRadius: radiusV2.md, overflow: 'hidden', aspectRatio: 1.65, backgroundColor: mapPaletteV2.ocean },
  image: { width: '100%', height: '100%' },
});
