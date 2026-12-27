import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GamePhaseType } from '@/common/types';
import { InputHandler } from '@/game/engine/input/InputHandler';
import { useDialog } from '@/hooks/ui/useDialog';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

const press = (code: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    code,
    key: code === 'Space' ? ' ' : code,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
};

describe('InputHandler', () => {
  let phase: GamePhaseType;
  let handler: InputHandler;
  let canvas: HTMLCanvasElement;
  const on = {
    cast: vi.fn(),
    hook: vi.fn(),
    reelStart: vi.fn(),
    reelStop: vi.fn(),
    relaxStart: vi.fn(),
    relaxStop: vi.fn(),
    reset: vi.fn(),
  };

  beforeEach(() => {
    Object.values(on).forEach((fn) => fn.mockReset());
    phase = 'reeling';
    canvas = document.createElement('canvas');
    handler = new InputHandler(
      canvas,
      { renderer: { width: 100, height: 100 } } as ConstructorParameters<
        typeof InputHandler
      >[1],
      on.cast,
      on.hook,
      on.reelStart,
      on.reelStop,
      on.relaxStart,
      on.relaxStop,
      on.reset,
      vi.fn(),
      vi.fn(),
      () => phase,
      () => false,
    );
  });

  afterEach(() => {
    handler.destroy();
    document.body.innerHTML = '';
  });

  it.each<[GamePhaseType, number]>([
    ['idle', 1],
    ['waiting', 1],
    ['bite', 0],
    ['reeling', 0],
  ])('a tap on the water in the phase "%s" casts %i times', (now, casts) => {
    phase = now;
    canvas.dispatchEvent(new PointerEvent('pointerup'));
    expect(on.cast).toHaveBeenCalledTimes(casts);
  });

  it('hooks the fish and starts reeling on a bite', () => {
    phase = 'bite';
    press('Space');
    expect(on.hook).toHaveBeenCalledTimes(1);
    expect(on.reelStart).toHaveBeenCalledTimes(1);
  });

  it('keeps a held Space away from the focused HUD button', () => {
    expect(press('Space').defaultPrevented).toBe(true);
    expect(press('Space', { repeat: true }).defaultPrevented).toBe(true);
    expect(on.reelStart).toHaveBeenCalledTimes(1);
  });

  it('ignores keys while the player types or a dialog is open', () => {
    document.body.innerHTML = '<input />';
    document.querySelector('input')?.focus();
    expect(press('Space').defaultPrevented).toBe(false);

    document.body.innerHTML = '<div aria-modal="true"></div>';
    expect(press('Space').defaultPrevented).toBe(false);
    expect(on.reelStart).not.toHaveBeenCalled();
  });

  it('leaves browser shortcuts alone', () => {
    press('KeyW', { ctrlKey: true });
    expect(on.reelStart).not.toHaveBeenCalled();
  });

  it('lets go of the reel when the window loses focus', () => {
    window.dispatchEvent(new Event('blur'));
    expect(on.reelStop).toHaveBeenCalled();
    expect(on.relaxStop).toHaveBeenCalled();
  });
});

describe('useDialog', () => {
  let root: Root;
  const game = vi.fn();

  function Dialog({ onClose }: { onClose?: () => void }): ReactNode {
    const ref = useDialog<HTMLDivElement>(true, onClose);
    return <div ref={ref} role="dialog" tabIndex={-1} />;
  }

  const open = async (onClose?: () => void) => {
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<Dialog onClose={onClose} />));
  };

  beforeEach(() => {
    game.mockReset();
    window.addEventListener('keydown', game);
  });
  afterEach(async () => {
    window.removeEventListener('keydown', game);
    await act(async () => root.unmount());
    document.body.innerHTML = '';
  });

  it('closes on Escape without the game seeing it', async () => {
    const onClose = vi.fn();
    await open(onClose);
    press('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(game).not.toHaveBeenCalled();
  });

  it('keeps Escape from the game when the dialog needs an answer', async () => {
    await open();
    press('Escape');
    expect(game).not.toHaveBeenCalled();
  });
});
