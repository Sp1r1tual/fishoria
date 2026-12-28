import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SnagMinigame } from '@/components/UI/SnagMinigame/SnagMinigame';
import { ToastItem } from '@/components/UI/Toast/ToastItem';
import uiReducer, { addToast } from '@/store/slices/uiSlice';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

vi.mock('@/hooks/audio/useSoundEffect', () => ({
  useClickSound: () => () => {},
  useDingSound: () => () => {},
  useAchievementSound: () => () => {},
}));

let root: Root;

const render = (node: ReactNode) => act(() => root.render(node));

const pressSpace = (init: KeyboardEventInit = {}) =>
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        code: 'Space',
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );
  });

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('SnagMinigame', () => {
  it('does not take a Space still held from reeling for a pull', () => {
    const onComplete = vi.fn();
    render(<SnagMinigame onComplete={onComplete} />);

    pressSpace({ repeat: true });
    pressSpace({ repeat: true });
    wait(5000);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('does not take a Space meant for the reel for a pull', () => {
    const onComplete = vi.fn();
    render(<SnagMinigame onComplete={onComplete} />);

    wait(300);
    pressSpace();
    wait(5000);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('reports a miss once, after the result was shown', () => {
    const onComplete = vi.fn();
    render(<SnagMinigame onComplete={onComplete} />);

    // The mark has gone past the green zone by now.
    wait(1400);
    pressSpace();
    wait(1000);
    render(<SnagMinigame onComplete={(success) => onComplete(success)} />);
    wait(300);
    expect(onComplete.mock.calls).toEqual([[false]]);
  });

  it('reports nothing after it is gone', () => {
    const onComplete = vi.fn();
    render(<SnagMinigame onComplete={onComplete} />);
    wait(800);
    pressSpace();
    render(null);
    wait(5000);
    expect(onComplete).not.toHaveBeenCalled();
  });
});

describe('ToastItem', () => {
  it('leaves even when the browser plays no transitions', () => {
    const store = configureStore({ reducer: { ui: uiReducer } });
    store.dispatch(addToast({ message: 'Hi', type: 'info', duration: 1000 }));
    const [toast] = store.getState().ui.toasts;
    render(
      <Provider store={store}>
        <ToastItem {...toast} />
      </Provider>,
    );

    wait(900);
    expect(store.getState().ui.toasts).toHaveLength(1);
    wait(200);
    wait(300);
    expect(store.getState().ui.toasts).toHaveLength(0);
  });
});
