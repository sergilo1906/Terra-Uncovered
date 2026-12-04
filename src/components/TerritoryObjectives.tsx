// El progrés d'objectius surt del mateix motor que concedeix els desbloquejos.
import { StyleSheet, Text, View } from 'react-native';
import { discoveryWords } from '../i18n/discovery';
import { experience } from '../i18n/experience';
import type { Language } from '../i18n/strings';
import { unlockWords } from '../i18n/unlocks';
import type { TerritoryProgress } from '../services/discoverAtlas';
import type { UnlockMethod } from '../unlock/rules';
import { formatKilometers, formatNumber, type Units } from '../utils/format';
import { AtlasProgress } from './AtlasFields';
import { FieldIcon, type FieldIconName } from './FieldIcon';
import { palette, radius, space, typography } from './theme';

export function nextObjective(data: TerritoryProgress, lang: Language, units: Units) {
  if (!data.nearest || !data.remaining && !data.totalZones) return;
  const words = experience[lang];
  const info = unlockWords[lang];
  const copy = discoveryWords[lang];
  const remaining = data.remaining;
  const distance = (mm: number) => formatKilometers(mm / 1_000, lang, units);
  const count = (n: number) => formatNumber(n, lang);
  if (data.nearest === 'adventurer' && remaining) {
    const missing = [
      remaining.landmarks ? copy.missingLandmark(count(remaining.landmarks)) : '',
      remaining.subdivisions ? copy.missingSubdivision(count(remaining.subdivisions)) : '',
    ];
    return missing.filter(Boolean).join(' · ');
  }
  const references = data.references.map((place) => place[lang]).join(', ');
  if (data.nearest === 'explorer' && remaining) return [remaining.explorerMm ? `${info.newKm} · ${distance(remaining.explorerMm)}` : '',
    references && `${remaining.reference ? words.namedReference : words.visitedReference} · ${references}`].filter(Boolean).join(' · ');
  if (data.nearest === 'traveler' && remaining) return `${info.newKm} · ${distance(remaining.travelerMm)}`;
  const zones = data.nearest === 'zone-capital' ? data.requiredZones ?? data.totalZones : data.totalZones;
  return [`${words.zones} · ${count(data.ownZones)} / ${count(zones)}`,
    data.nearest === 'zone-capital' && !data.capitals.length && references
      ? `${words.namedReference} · ${references}` : ''].filter(Boolean).join(' · ');
}

const icons: Record<UnlockMethod, FieldIconName> = {
  adventurer: 'badge', explorer: 'sun', traveler: 'trail', 'zone-capital': 'globe', 'all-zones': 'territory',
};

export function TerritoryObjectives({ data, lang, units, brief = false }: { data: TerritoryProgress; lang: Language; units: Units; brief?: boolean }) {
  const words = experience[lang];
  const copy = unlockWords[lang];
  const guidance = discoveryWords[lang];
  const distance = (mm: number) => formatKilometers(mm / 1_000, lang, units);
  const number = (value: number) => formatNumber(value, lang);
  const methods = brief && data.saved
    ? data.methods.filter(({ method }) => method !== data.saved?.method)
    : data.methods;
  return <View style={styles.methods}>
    {!data.saved && methods.filter((entry) => entry.available).length > 1 && <Text style={typography.small}>{guidance.differentMethods}</Text>}
    {!data.saved && data.nearest && <View style={styles.next}>
      <Text style={typography.eyebrow}>{words.nearestMethod}</Text>
      <Text style={typography.subheading}>{copy[data.nearest]}</Text>
      <Text style={typography.body}>{nextObjective(data, lang, units)}</Text>
      <AtlasProgress value={data.percent / 100} label={words.ownProgress} />
    </View>}
    {methods.map(({ method, complete, available, percent }) => {
      const rules = data.rules;
      let details: string[] = [];
      if (method === 'adventurer' && rules) details = available
        ? [`${number(data.landmarks.length)} / ${number(rules.landmarkCount)} · ${copy.landmarks}`,
          ...(rules.subdivisions > 1 ? [`${copy.spread} · ${number(data.subdivisions)} / ${number(rules.subdivisions)}`] : [])]
        : [data.catalogReady ? guidance.missingLandmarks : words.noSites];
      if (method === 'explorer' && rules) details = available
        ? [`${data.capitals.length ? words.visitedReference : words.namedReference} · ${data.references.map((place) => place[lang]).join(', ')}`,
          `${distance(data.mm)} / ${distance(rules.explorerMm)}`, ...(!complete && data.remaining?.explorerMm
            ? [`${copy.newKm} · ${distance(data.remaining.explorerMm)}`] : [])] : [words.noReference];
      if (method === 'traveler' && rules) details = [`${distance(data.mm)} / ${distance(rules.travelerMm)}`,
        ...(!complete && data.remaining?.travelerMm ? [`${copy.newKm} · ${distance(data.remaining.travelerMm)}`] : [])];
      if (method === 'zone-capital') details = available
        ? [`${words.zones} · ${number(data.ownZones)} / ${number(data.requiredZones ?? 0)}`,
          `${data.capitals.length ? words.visitedReference : words.namedReference} · ${data.references.map((place) => place[lang]).join(', ')}`]
        : [copy.unavailable];
      if (method === 'all-zones') details = available
        ? [`${words.zones} · ${number(data.ownZones)} / ${number(data.totalZones)}`] : [copy.unavailable];
      return <View key={method} style={styles.method}>
        <FieldIcon name={complete ? 'check' : icons[method]} size={20} color={complete ? palette.moss : palette.rust} />
        <View style={styles.copy}>
          <Text style={typography.label}>{copy[method]}{complete ? ` · ${words.ownProgress}` : available && !data.saved ? ` · ${number(percent)} %` : ''}</Text>
          {details.map((line) => <Text key={line} style={typography.small}>{line}</Text>)}
        </View>
      </View>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  methods: { gap: space.sm },
  next: { gap: space.sm, backgroundColor: palette.background, borderLeftWidth: 3, borderColor: palette.rust,
    borderRadius: radius.small, padding: space.md },
  method: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
  copy: { flex: 1, gap: space.xs },
});
