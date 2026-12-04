// Muntem el hook amb React per provar el cicle de vida dels reintents i els canvis de vista.
import { act, createElement, type ReactNode } from 'react';
import { useAtlasQuery } from '../src/services/useAtlasQuery';
import { useProgressDate } from '../src/services/useProgressDate';
import { dayKey } from '../src/utils/calendar';

type Mount = (container: HTMLElement) => { render: (node: ReactNode) => void; unmount: () => void };
const { JSDOM } = jest.requireActual<typeof import('jsdom')>('jsdom');
const dom = new JSDOM();
const globals = { window: dom.window, document: dom.window.document };
const previous = Object.getOwnPropertyDescriptors(globalThis);
let createRoot: Mount;

beforeAll(() => {
  // El preset natiu defineix window durant la inicialització de Jest.
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  ({ createRoot } = jest.requireActual<{ createRoot: Mount }>('react-dom/client'));
});

afterAll(() => {
  dom.window.close();
  for (const name of Object.keys(globals)) {
    const descriptor = previous[name as keyof typeof previous];
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

function QueryScreen({ label, load, enabled = true }: { label: string; load: () => Promise<string>; enabled?: boolean }) {
  const { data, failed, loading, refresh } = useAtlasQuery(label, load, undefined, enabled);
  return createElement('button', { onClick: refresh }, `${data ?? 'empty'} ${loading ? 'loading' : failed ? 'failed' : 'settled'}`);
}

test('clears the previous error while retrying and keeps a same-view result visible during refresh', async () => {
  let answer!: (value: string) => void;
  const later = () => new Promise<string>((resolve) => { answer = resolve; });
  const load = jest.fn(later).mockImplementationOnce(() => { throw new Error('database'); });
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => { root.render(createElement(QueryScreen, { label: 'map', load })); });
    expect(container.textContent).toBe('empty failed');
    await act(async () => { container.querySelector('button')!.click(); });
    expect(container.textContent).toBe('empty loading');
    await act(async () => { answer('Cork'); });
    expect(container.textContent).toBe('Cork settled');
    await act(async () => { container.querySelector('button')!.click(); });
    expect(container.textContent).toBe('Cork loading');
    await act(async () => { answer('Munster'); });
    expect(container.textContent).toBe('Munster settled');
    expect(load).toHaveBeenCalledTimes(3);
  } finally { await act(async () => { root.unmount(); }); }
});

test('does not open a hidden query or publish the previous filter after a new result', async () => {
  let older!: (value: string) => void;
  const loadOld = jest.fn(() => new Promise<string>((resolve) => { older = resolve; }));
  const loadNew = async () => 'Ireland';
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => { root.render(createElement(QueryScreen, { label: 'old', load: loadOld, enabled: false })); });
    expect(loadOld).not.toHaveBeenCalled();
    await act(async () => { root.render(createElement(QueryScreen, { label: 'old', load: loadOld })); });
    expect(container.textContent).toBe('empty loading');
    await act(async () => { root.render(createElement(QueryScreen, { label: 'new', load: loadNew })); });
    expect(container.textContent).toBe('Ireland settled');
    await act(async () => { older('Old filter'); });
    expect(container.textContent).toBe('Ireland settled');
  } finally { await act(async () => { root.unmount(); }); }
});

test('refreshes an open progress screen at local midnight and catches up on return', async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 58));
  const container = document.createElement('div');
  const root = createRoot(container);
  function Clock({ visible }: { visible: boolean }) {
    return createElement('time', null, dayKey(useProgressDate(visible)));
  }
  try {
    await act(async () => { root.render(createElement(Clock, { visible: true })); });
    await act(async () => { jest.advanceTimersByTime(1_000); });
    expect(container.textContent).toBe('2026-12-31');
    await act(async () => { jest.advanceTimersByTime(1_000); });
    expect(container.textContent).toBe('2027-01-01');
    await act(async () => { root.render(createElement(Clock, { visible: false })); });
    jest.setSystemTime(new Date(2027, 0, 3, 12));
    expect(container.textContent).toBe('2027-01-01');
    await act(async () => { root.render(createElement(Clock, { visible: true })); });
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(container.textContent).toBe('2027-01-03');
  } finally {
    await act(async () => { root.unmount(); });
    jest.useRealTimers();
  }
});
