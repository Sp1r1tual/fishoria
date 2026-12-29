import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Container } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GamePhaseType } from '@/common/types';
import { LAKES } from '@/common/configs/game';
import { CastAim } from '@/game/engine/input/CastAim';
import { InputHandler } from '@/game/engine/input/InputHandler';
import { validateCast } from '@/game/domain/mechanics/CastingSystem';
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
  let aim: CastAim;
  const on = {
    cast: vi.fn(),
    castAtAim: vi.fn(),
    hook: vi.fn(),
    reelStart: vi.fn(),
    reelStop: vi.fn(),
    relaxStart: vi.fn(),
    relaxStop: vi.fn(),
  };

  beforeEach(() => {
    Object.values(on).forEach((fn) => fn.mockReset());
    phase = 'reeling';
    canvas = document.createElement('canvas');
    aim = new CastAim(new Container(), LAKES[0]);
    handler = new InputHandler(
      {
        canvas,
        renderer: { width: 100, height: 100 },
      } as unknown as ConstructorParameters<typeof InputHandler>[0],
      aim,
      {
        getPhase: () => phase,
        isSpinning: () => false,
        cast: on.cast,
        castAtAim: on.castAtAim,
        hook: on.hook,
        reel: (isOn) => (isOn ? on.reelStart : on.reelStop)(),
        relax: (isOn) => (isOn ? on.relaxStart : on.relaxStop)(),
        setSpeed: vi.fn(),
        toggleDebug: vi.fn(),
      },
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

  const release = (code: string) =>
    window.dispatchEvent(new KeyboardEvent('keyup', { code }));
  const lead = (code: string, seconds: number) => {
    press(code);
    for (let i = 0; i < seconds * 60; i++) aim.update(1 / 60, 100, 100, true);
    release(code);
    return aim.take(100, 100);
  };

  it('leads the aim over the water with the keys and casts there', () => {
    phase = 'idle';
    const start = aim.take(100, 100);
    expect(lead('ArrowLeft', 0.5).x).toBeLessThan(start.x);
    expect(lead('KeyD', 2).x).toBeGreaterThan(start.x);
    const still = aim.take(100, 100);
    aim.update(1, 100, 100, true);
    expect(aim.take(100, 100)).toEqual(still);

    press('Space');
    expect(on.castAtAim).toHaveBeenCalledTimes(1);
    expect(on.reelStart).not.toHaveBeenCalled();
    expect(on.relaxStart).not.toHaveBeenCalled();
  });

  it.each(LAKES.map((lake) => [lake.id, lake] as const))(
    'does not lead the aim out of the water: %s',
    (_, lake) => {
      phase = 'idle';
      aim = new CastAim(new Container(), lake);
      for (const code of ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']) {
        aim.press(code);
        for (let i = 0; i < 600; i++) aim.update(1 / 60, 100, 100, true);
        aim.release(code);
        const target = validateCast(
          aim.take(100, 100),
          100,
          100,
          lake.allowedCastArea,
          lake.environment.waterBoundaryY,
        );
        expect(target).not.toBeNull();
      }
    },
  );

  it('keeps the keys of the fight for the fight', () => {
    const start = aim.take(100, 100);
    press('ArrowUp');
    expect(on.reelStart).toHaveBeenCalledTimes(1);
    press('ArrowDown');
    expect(on.relaxStart).toHaveBeenCalledTimes(1);
    aim.update(1, 100, 100, true);
    expect(aim.take(100, 100)).toEqual(start);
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
