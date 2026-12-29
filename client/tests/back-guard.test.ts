import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';

type StateType = Record<string, unknown> | null;

/** The history of a tab: `back` answers at once, not a moment later. */
const entries: StateType[] = [];
let place = 0;
const hasLeft = () => place < 0;

const back = () => {
  place--;
  if (hasLeft()) return;
  window.dispatchEvent(
    new PopStateEvent('popstate', { state: entries[place] }),
  );
};
/** The router does this when the player opens another page. */
const open = (state: StateType) => {
  entries.splice(++place, Infinity, state);
};

const onEscape = vi.fn();
const listen = (e: KeyboardEvent) => e.key === 'Escape' && onEscape();
let holdBack: () => () => void;
let onListen: MockInstance<typeof window.addEventListener>;

beforeEach(async () => {
  vi.resetModules();
  entries.splice(0, Infinity, { idx: 0 });
  place = 0;
  onEscape.mockReset();
  vi.stubGlobal('history', {
    get state() {
      return entries[place];
    },
    pushState: open,
    back,
  });
  window.addEventListener('keydown', listen);
  onListen = vi.spyOn(window, 'addEventListener');
  ({ holdBack } = await import('@/common/utils/back-guard.util'));
});

afterEach(() => {
  // Every test has a guard of its own.
  for (const [type, listener] of onListen.mock.calls)
    window.removeEventListener(type, listener);
  onListen.mockRestore();
  window.removeEventListener('keydown', listen);
  vi.unstubAllGlobals();
});

describe('the way back of a phone', () => {
  it('works as Escape while a lake or a window is open', () => {
    holdBack();
    back();
    back();
    expect(onEscape).toHaveBeenCalledTimes(2);
    expect(hasLeft()).toBe(false);
  });

  it('leaves the page at once when there is nothing to close', () => {
    const release = holdBack();
    release();
    back();
    expect(onEscape).not.toHaveBeenCalled();
    expect(hasLeft()).toBe(true);
  });

  it('adds one entry, however many windows are open', () => {
    const release = holdBack();
    holdBack();
    release();
    holdBack();
    expect(entries).toHaveLength(2);
    expect(entries[1]).toMatchObject({ idx: 0 });
  });

  it('comes to the page before from another one', () => {
    holdBack()();
    open({ idx: 1 });
    back();
    expect(onEscape).not.toHaveBeenCalled();
    expect(entries[place]).toMatchObject({ idx: 0 });
  });

  it('does not skip a page opened after a window was closed', () => {
    holdBack()();
    open({ idx: 1, key: 'help' });
    open({ idx: 2, key: 'guide' });
    back();
    expect(entries[place]).toMatchObject({ key: 'help' });
  });
});
