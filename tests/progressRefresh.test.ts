// Comprovem que una ràfega d'avisos conserva l'última lectura i la separació entre bases.
import { queueProgressRefresh } from '../src/services/progressRefresh';

test('reads at most once concurrently and reflects commits and scope changes in the trailing read', async () => {
  let releaseRead!: () => void;
  const gate = new Promise<void>((resolve) => { releaseRead = resolve; });
  let scope = 'real';
  let revision = 1;
  const applied: string[] = [];
  const read = jest.fn(async () => {
    const snapshot = { scope, revision };
    if (revision === 1) await gate;
    if (snapshot.scope === scope && snapshot.revision === revision) applied.push(scope + revision);
  });
  const enqueue = queueProgressRefresh();
  const refresh = () => enqueue(read);
  const initial = refresh();
  await Promise.resolve();
  scope = 'simulation';
  revision++;
  const pending = refresh();
  scope = 'real';
  revision++;
  expect(refresh()).toBe(pending);
  expect(refresh()).toBe(pending);
  expect(read).toHaveBeenCalledTimes(1);
  releaseRead();
  await Promise.all([initial, pending]);
  expect(read).toHaveBeenCalledTimes(2);
  expect(applied).toEqual(['real3']);
});

test('continues a queued refresh after a failure and accepts subsequent work', async () => {
  const read = jest.fn(async () => undefined).mockRejectedValueOnce(new Error('read failure'));
  const enqueue = queueProgressRefresh();
  const refresh = () => enqueue(read);
  const initial = refresh();
  const queued = refresh();
  await expect(initial).rejects.toThrow('read failure');
  await queued;
  await refresh();
  expect(read).toHaveBeenCalledTimes(3);
});
