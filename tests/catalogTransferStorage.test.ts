// Simula el pont de fitxers i HTTPS per provar els reintents sense descarregar paquets.
const saved = new Map<string, string>();
const files = new Map<string, Uint8Array>();
let freeBytes = 40_000_000;
const receive = jest.fn();
const install = jest.fn();
const validBytes = Uint8Array.of(1, 2, 3, 4);
const address = 'https://example.test/USA.db';

class TestDirectory {
  readonly uri: string;
  constructor(root: string, name: string) { this.uri = root + '/' + name; }
  get exists() { return true; }
  create() {}
}

class TestFile {
  readonly uri: string;
  constructor(root: TestDirectory, name: string) { this.uri = root.uri + '/' + name; }
  get exists() { return files.has(this.uri); }
  get size() { return files.get(this.uri)?.length ?? 0; }
  create() { files.set(this.uri, new Uint8Array()); }
  delete() { files.delete(this.uri); }
  open() {
    return {
      close: () => undefined,
      writeBytes: async (bytes: Uint8Array) => {
        const prior = files.get(this.uri) ?? new Uint8Array();
        files.set(this.uri, Uint8Array.from([...prior, ...bytes]));
      },
    };
  }
}

jest.doMock('expo-file-system', () => ({
  Directory: TestDirectory, File: TestFile, Paths: { cache: 'temporary', get availableDiskSpace() { return freeBytes; } },
}));
jest.doMock('expo-crypto', () => ({ randomUUID: () => '71058cff-e111-4a30-8010-76abc0000001' }));
jest.doMock('expo/fetch', () => ({ fetch: receive }));
jest.doMock('expo-sqlite', () => ({
  openDatabaseAsync: async () => ({
    execAsync: async () => undefined,
    getAllAsync: async () => [...saved].map(([id, data]) => ({ id, data })),
    runAsync: async (sql: string, id: string, data?: string) => {
      if (sql.startsWith('INSERT') && data) saved.set(id, data);
      else saved.delete(id);
    },
  }),
}));
jest.doMock('../src/geography/catalog', () => ({
  catalogManifest: () => ({ packs: { USA: { file: 'USA.db', sha256: 'fixture', bytes: validBytes.length } } }),
  packageStatus: () => 'available', installPackage: install,
}));

function moduleUnderTest() {
  return jest.requireActual<typeof import('../src/geography/download')>('../src/geography/download');
}

function response(bytes: Uint8Array) {
  let sent = false;
  return {
    ok: true, headers: { get: () => null }, body: { getReader: () => ({
      async read() {
        if (sent) return { done: true };
        sent = true;
        return { done: false, value: bytes };
      },
      cancel: async () => undefined,
    }) },
  };
}

beforeEach(() => {
  jest.resetModules();
  saved.clear();
  files.clear();
  receive.mockReset();
  install.mockReset();
  freeBytes = 40_000_000;
});

test('deduplicates requests for the same package and counts progress from actual bytes', async () => {
  const { downloadGeographicPack, catalogTransfers } = moduleUnderTest();
  receive.mockResolvedValue(response(validBytes));
  const progress = jest.fn();
  const first = downloadGeographicPack('USA', address, 'geography', { mode: 'manual', progress });
  expect(downloadGeographicPack('USA', address)).toBe(first);
  await first;
  expect(receive).toHaveBeenCalledTimes(1);
  expect(install).toHaveBeenCalledTimes(1);
  expect(progress).toHaveBeenCalledWith(4, 4);
  expect(catalogTransfers()).toEqual([]);
  expect(saved.size).toBe(0);
  expect(files.size).toBe(0);
});

test('after restarting, only the incomplete job downloads again and complete bytes are verified directly', async () => {
  const { downloadGeographicPack, manualCatalogTransfers } = moduleUnderTest();
  const id = '71058cff-e111-4a30-8010-76abc000000a';
  saved.set('geography:USA', JSON.stringify({ code: 'USA', id, kind: 'geography', mode: 'manual', hash: 'fixture',
    state: 'downloading', total: 4, received: 3, retryAt: 0, failures: 0 }));
  files.set(`temporary/terra-catalog-transfers/${id}.part`, validBytes);
  expect(await manualCatalogTransfers()).toMatchObject([{ state: 'waiting', received: 0 }]);
  await downloadGeographicPack('USA', address, 'geography', { mode: 'manual' });
  expect(receive).not.toHaveBeenCalled();
  expect(install).toHaveBeenCalledTimes(1);
  expect(saved.size).toBe(0);
});

test('keeps a failed job and discards short or rejected files without promoting any package', async () => {
  const { downloadGeographicPack, catalogTransfers } = moduleUnderTest();
  receive.mockResolvedValueOnce(response(validBytes.subarray(0, 2)));
  await expect(downloadGeographicPack('USA', address)).rejects.toThrow('Incomplete catalog');
  expect(install).not.toHaveBeenCalled();
  expect(catalogTransfers()).toMatchObject([{ state: 'failed', failures: 1 }]);
  expect(files.size).toBe(0);
  receive.mockImplementation(async () => response(validBytes));
  install.mockRejectedValueOnce(Error('Incorrect geographic package hash.'));
  await expect(downloadGeographicPack('USA', address)).rejects.toThrow('package hash');
  install.mockRejectedValueOnce(Error('Corrupt catalog.'));
  await expect(downloadGeographicPack('USA', address)).rejects.toThrow('Corrupt catalog');
  expect(saved.size).toBe(1);
  expect(files.size).toBe(0);
});

test('avoids a network write if storage is full and remembers a cancellation after reopening', async () => {
  const { downloadGeographicPack, catalogTransfers, cancelCatalogTransfer } = moduleUnderTest();
  freeBytes = 50;
  await expect(downloadGeographicPack('USA', address)).rejects.toThrow('storageFull');
  expect(receive).not.toHaveBeenCalled();
  expect(catalogTransfers()).toMatchObject([{ problem: 'storageFull' }]);
  await cancelCatalogTransfer('USA', 'geography');
  jest.resetModules();
  expect(await moduleUnderTest().automaticCatalogAllowed('USA', 'geography')).toBe(false);
});

test('cancels validation and persists the cancellation without leaving a partial file', async () => {
  const { downloadGeographicPack, cancelCatalogTransfer, catalogTransfers, automaticCatalogAllowed } = moduleUnderTest();
  receive.mockResolvedValue(response(validBytes));
  let verifying!: () => void;
  const entered = new Promise<void>((resolve) => { verifying = resolve; });
  install.mockImplementation((_code, _file, _kind, signal: AbortSignal) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Catalog interrupted.')), { once: true });
    verifying();
  }));
  const download = expect(downloadGeographicPack('USA', address)).rejects.toThrow('Catalog interrupted.');
  await entered;
  expect(catalogTransfers()).toMatchObject([{ state: 'checking' }]);
  await cancelCatalogTransfer('USA', 'geography');
  await download;
  expect(catalogTransfers()).toMatchObject([{ state: 'cancelled' }]);
  expect(await automaticCatalogAllowed('USA', 'geography')).toBe(false);
  expect(files.size).toBe(0);
});

test('resumes verification from complete bytes after a session is interrupted', async () => {
  const { downloadGeographicPack, catalogTransfers } = moduleUnderTest();
  receive.mockResolvedValue(response(validBytes));
  const controller = new AbortController();
  install.mockImplementationOnce(() => {
    controller.abort();
    throw new Error('Catalog interrupted.');
  });
  await expect(downloadGeographicPack('USA', address, 'geography', { signal: controller.signal })).rejects.toThrow('Catalog interrupted.');
  expect(catalogTransfers()).toMatchObject([{ state: 'waiting' }]);
  expect(files.size).toBe(1);
  await downloadGeographicPack('USA', address);
  expect(receive).toHaveBeenCalledTimes(1);
  expect(files.size).toBe(0);
});
