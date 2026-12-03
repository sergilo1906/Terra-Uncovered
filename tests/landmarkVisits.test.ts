// Fem servir lectures conegudes per comprovar el temps acumulat sense tocar dades personals.
import type { Approach } from '../src/landmarks/catalog';
import { canConfirmVisit, nextCandidate, type VisitCandidate } from '../src/landmarks/visit';
import type { Fix } from '../src/types/exploration';

const session = 2_000;
const monument = { dwell: 180_000, elevation: 12, category: 'architecture' as const };
const city = { dwell: 600_000, elevation: null, category: 'city' as const };
const ground = { latitude: 51.898, longitude: -8.474, accuracy: 6, speed: 0 };

function sample(previous: VisitCandidate | undefined, offset: number, approach: Approach = 'inside',
  extra: Partial<Fix> = {}, rule: Parameters<typeof nextCandidate>[4] = monument, startedAt = session) {
  return nextCandidate(previous, { ...ground, timestamp: session + offset, ...extra }, startedAt, approach, rule);
}

function stay(elapsed: number, start = 0, previous?: VisitCandidate, rule: Parameters<typeof nextCandidate>[4] = monument) {
  for (let offset = start; offset <= start + elapsed; offset += 10_000) previous = sample(previous, offset, 'inside', {}, rule);
  if (!previous) throw new Error('Missing visit candidate');
  return previous;
}

test('una visita valida tres minuts comprovats i una ciutat en requereix deu', () => {
  expect(canConfirmVisit(stay(170_000), monument.dwell)).toBe(false);
  expect(canConfirmVisit(stay(180_000), monument.dwell)).toBe(true);
  expect(canConfirmVisit(stay(590_000, 0, undefined, city), city.dwell)).toBe(false);
  expect(canConfirmVisit(stay(600_000, 0, undefined, city), city.dwell)).toBe(true);
});

test('el marge incert, la carretera, el sobrevol i el GPS imprecís no creen una visita', () => {
  expect(sample(undefined, 0, 'uncertain')).toBeUndefined();
  expect(sample(undefined, 0, 'outside')).toBeUndefined();
  expect(sample(undefined, 0, 'inside', { accuracy: 23 })).toBeUndefined();
  expect(sample(undefined, 0, 'inside', { speed: 14 })).toBeUndefined();
  expect(sample(undefined, 0, 'inside', { altitude: 300, altitudeAccuracy: 12 })).toBeUndefined();
  expect(sample(undefined, 0, 'inside', {}, { ...monument, dwell: 0 })).toBeUndefined();
  expect(sample(stay(0), 10_000, 'inside', { longitude: -8.46, speed: null })?.state).toBe('uncertain');
});

test('rebutja coordenades impossibles, dates no enteres i requisits de visita invàlids', () => {
  for (const extra of [{ latitude: 91 }, { latitude: -91 }, { longitude: 181 },
    { longitude: -181 }, { timestamp: session + 0.5 }, { timestamp: NaN }, { timestamp: -1 }, { timestamp: Infinity },
    { speed: NaN }]) {
    expect(sample(undefined, 0, 'inside', extra)).toBeUndefined();
  }
  for (const dwell of [-1, Infinity, NaN]) {
    expect(sample(undefined, 0, 'inside', {}, { ...monument, dwell })).toBeUndefined();
  }
  const valid = stay(190_000);
  for (const dwell of [NaN, -1, Infinity]) expect(canConfirmVisit({ ...valid, dwell }, monument.dwell)).toBe(false);
  expect(canConfirmVisit(valid, -1)).toBe(false);
});

test('acredita una estada anterior separada i manté el marge entre visites', () => {
  const earlier = stay(180_000);
  expect(canConfirmVisit(earlier, monument.dwell, earlier.sample_at + 3_600_000, earlier.sample_at + 1_800_000)).toBe(true);
  expect(canConfirmVisit(earlier, monument.dwell, earlier.sample_at + 3_600_000, earlier.sample_at + 1_799_999)).toBe(false);
});

test('reiniciar, perdre senyal o repetir una mostra no afegeix temps sense evidència', () => {
  const before = JSON.parse(JSON.stringify(stay(60_000))) as VisitCandidate;
  expect(sample(before, 60_000)).toBeUndefined();
  expect(sample(before, 70_000)?.dwell).toBe(70_000);
  expect(sample(before, 105_000)?.dwell).toBe(60_000);
  expect(sample(before, 140_000)?.dwell).toBe(0);
  expect(sample(before, 70_000, 'inside', {}, monument, session + 65_000)?.dwell).toBe(0);
});

test('una segona visita exigeix sortir i respectar el temps mínim entre visites', () => {
  const visit = { ...stay(180_000), counted: 1 };
  const inPlace = stay(180_000, 2_100_000, visit);
  expect(canConfirmVisit(inPlace, monument.dwell, visit.sample_at)).toBe(false);
  const outside = sample(visit, 190_000, 'outside');
  expect(outside?.dwell).toBe(0);
  expect(canConfirmVisit(stay(180_000, 200_000, outside), monument.dwell, visit.sample_at)).toBe(false);
  expect(canConfirmVisit(stay(180_000, 2_100_000, outside), monument.dwell, visit.sample_at)).toBe(true);
});
