// Exercita el gestor amb cues i permisos controlats des de la prova.
import { NetworkStateType } from 'expo-network';
import { database } from '../src/database/database';
import { pendingLandmarkCatalogs, replayLandmarkCountry } from '../src/database/landmarkVisits';
import { pendingCatalogs, replayCountry } from '../src/database/territoryQueue';
import { packageStatus } from '../src/geography/catalog';
import { workOnCatalogs } from '../src/geography/automaticCatalogs';
import { catalogAddress } from '../src/geography/distribution';
import { downloadGeographicPack, manualCatalogTransfers } from '../src/geography/download';
import { catalogNetworkAllowed } from '../src/geography/useCatalogDownloads';

jest.mock('../src/database/database', () => ({ database: jest.fn() }));
jest.mock('../src/database/preferences', () => ({ savePreference: jest.fn() }));
jest.mock('../src/database/landmarkVisits', () => ({ pendingLandmarkCatalogs: jest.fn(), replayLandmarkCountry: jest.fn() }));
jest.mock('../src/database/territoryQueue', () => ({ pendingCatalogs: jest.fn(), replayCountry: jest.fn() }));
jest.mock('../src/database/unlocks', () => ({ processUnlocks: jest.fn() }));
jest.mock('../src/geography/catalog', () => ({ packageStatus: jest.fn(),
  catalogManifest: () => ({ packs: { USA: { file: 'USA.db', bytes: 10, sha256: 'test' } } }) }));
jest.mock('../src/geography/download', () => ({
  downloadGeographicPack: jest.fn(), automaticCatalogAllowed: async () => true, manualCatalogTransfers: jest.fn(async () => []),
}));

test('only allows mobile data with opt-in and uses an immutable public address', () => {
  expect(catalogNetworkAllowed('off', NetworkStateType.WIFI, true, true)).toBe(false);
  expect(catalogNetworkAllowed('invalid' as 'wifi', NetworkStateType.WIFI, true, true)).toBe(false);
  expect(catalogNetworkAllowed('wifi', NetworkStateType.CELLULAR, true, true)).toBe(false);
  expect(catalogNetworkAllowed('wifi', NetworkStateType.WIFI, true, false)).toBe(false);
  expect(catalogNetworkAllowed('any', NetworkStateType.CELLULAR, true, true)).toBe(true);
  expect(catalogAddress('geography', 'USA', 'USA.db')).toMatch(/\/[a-f0-9]{40}\/catalogs\/geography\/USA\.db$/);
  expect(catalogAddress('geography', 'USA', '../USA.db')).toBeUndefined();
});

test('recovers an installed package and downloads the other package once after consent', async () => {
  const db = { getAllAsync: jest.fn().mockResolvedValue([]) } as unknown as Awaited<ReturnType<typeof database>>;
  jest.mocked(database).mockResolvedValue(db);
  jest.mocked(pendingCatalogs).mockResolvedValue([{ country: 'USA', points: 1 }]);
  jest.mocked(pendingLandmarkCatalogs).mockResolvedValue([]);
  jest.mocked(packageStatus).mockImplementation((_, kind) => kind === 'landmarks' ? 'available' : 'installed');
  jest.mocked(downloadGeographicPack).mockResolvedValue(undefined);
  const controller = new AbortController();
  await workOnCatalogs(controller.signal, async () => false);
  expect(downloadGeographicPack).not.toHaveBeenCalled();
  expect(replayCountry).toHaveBeenCalledWith('USA', false);
  const first = workOnCatalogs(controller.signal, async () => true);
  const second = workOnCatalogs(controller.signal, async () => true);
  expect(first).toBe(second);
  await first;
  expect(downloadGeographicPack).toHaveBeenCalledTimes(1);
  expect(downloadGeographicPack).toHaveBeenCalledWith('USA', catalogAddress('landmarks', 'USA', 'USA.db'), 'landmarks', expect.any(Object));
  expect(replayLandmarkCountry).toHaveBeenCalledWith('USA', false);
});

test('does not start catalog transfers after cancellation during a network check', async () => {
  jest.clearAllMocks();
  const db = { getAllAsync: jest.fn().mockResolvedValue([]) } as unknown as Awaited<ReturnType<typeof database>>;
  jest.mocked(database).mockResolvedValue(db);
  jest.mocked(pendingCatalogs).mockResolvedValue([{ country: 'USA', points: 1 }]);
  jest.mocked(pendingLandmarkCatalogs).mockResolvedValue([]);
  jest.mocked(packageStatus).mockReturnValue('available');
  const controller = new AbortController();
  await workOnCatalogs(controller.signal, async () => {
    controller.abort();
    return true;
  });
  expect(downloadGeographicPack).not.toHaveBeenCalled();
  expect(replayCountry).not.toHaveBeenCalled();
  expect(replayLandmarkCountry).not.toHaveBeenCalled();
});

test('does not open the database for an already cancelled catalog session', async () => {
  jest.clearAllMocks();
  const controller = new AbortController();
  controller.abort();
  await expect(workOnCatalogs(controller.signal, async () => true)).resolves.toBe(false);
  expect(database).not.toHaveBeenCalled();
});

test('does not read the manual queue if its network check cancels the session', async () => {
  jest.clearAllMocks();
  const controller = new AbortController();
  await expect(workOnCatalogs(controller.signal, async () => false, async () => {
    controller.abort();
    return true;
  })).resolves.toBe(false);
  expect(manualCatalogTransfers).not.toHaveBeenCalled();
  expect(database).not.toHaveBeenCalled();
});
