import type { Application } from 'pixi.js';

import type {
  GamePhaseType,
  IScreenPoint,
  RetrieveSpeedType,
} from '@/common/types';

import type { CastAim } from './CastAim';

const SPEED_KEYS: Partial<Record<string, RetrieveSpeedType>> = {
  Digit1: 'slow',
  Digit2: 'normal',
  Digit3: 'fast',
};
const PULL_KEYS = ['ArrowUp', 'KeyW'];
const RELAX_KEYS = ['ArrowDown', 'KeyS'];
const DEBUG_KEYS = ['`', "'", 'ё', 'Ё'];

const GAME_KEYS = new Set([
  'Space',
  ...PULL_KEYS,
  ...RELAX_KEYS,
  'ArrowLeft',
  'ArrowRight',
  'KeyA',
  'KeyD',
  ...Object.keys(SPEED_KEYS),
]);

const CAST_PHASES: GamePhaseType[] = ['idle', 'waiting', 'snagged'];

const isKeyboardBusy = (e: KeyboardEvent): boolean =>
  (e.target instanceof Element &&
    e.target.closest('input, textarea, select') !== null) ||
  document.querySelector('[aria-modal="true"]') !== null;

export interface IInputActions {
  getPhase: () => GamePhaseType;
  isSpinning: () => boolean;
  cast: (place: IScreenPoint) => void;
  castAtAim: () => void;
  hook: () => void;
  reel: (isOn: boolean) => void;
  relax: (isOn: boolean) => void;
  setSpeed: (speed: RetrieveSpeedType) => void;
  toggleDebug: () => void;
}

export class InputHandler {
  private readonly app: Application;
  private readonly aim: CastAim;
  private readonly actions: IInputActions;

  constructor(app: Application, aim: CastAim, actions: IInputActions) {
    this.app = app;
    this.aim = aim;
    this.actions = actions;

    app.canvas.addEventListener('pointerup', this.handleTap);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private readonly handleTap = (e: PointerEvent): void => {
    if (!CAST_PHASES.includes(this.actions.getPhase())) return;
    this.aim.hide();
    const { canvas, renderer } = this.app;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    this.actions.cast({
      x: (e.clientX - left) * (renderer.width / width),
      y: (e.clientY - top) * (renderer.height / height),
    });
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isKeyboardBusy(e)) return;

    // Before the repeat check: a held Space must not press the HUD button
    // that was clicked last and still has focus.
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;

    const { actions, aim } = this;
    if (DEBUG_KEYS.includes(e.key)) {
      actions.toggleDebug();
      return;
    }

    const phase = actions.getPhase();
    if (phase === 'idle') {
      if (aim.press(e.code)) return;
      if (e.code === 'Space') {
        actions.castAtAim();
        return;
      }
    }

    if (e.code === 'Space' || PULL_KEYS.includes(e.code)) {
      this.pull(phase, e.code);
    }
    if (RELAX_KEYS.includes(e.code)) {
      actions.relax(true);
      actions.reel(false);
    }
    const speed = SPEED_KEYS[e.code];
    if (speed) actions.setSpeed(speed);
  };

  private pull(phase: GamePhaseType, key: string): void {
    const { actions } = this;
    if (phase === 'bite') {
      actions.hook();
      actions.reel(true);
    } else if (phase === 'waiting') {
      if (actions.isSpinning()) actions.reel(true);
      else actions.hook();
    } else if (PULL_KEYS.includes(key)) {
      actions.reel(true);
      actions.relax(false);
    } else if (phase === 'reeling') {
      actions.reel(true);
    }
  }

  private readonly handleKeyUp = ({ code }: KeyboardEvent): void => {
    this.aim.release(code);
    if (code === 'Space' || PULL_KEYS.includes(code)) this.actions.reel(false);
    if (RELAX_KEYS.includes(code)) this.actions.relax(false);
  };

  /** The keyup of a key held while switching windows never arrives here. */
  private readonly handleBlur = (): void => {
    this.aim.releaseAll();
    this.actions.reel(false);
    this.actions.relax(false);
  };

  destroy(): void {
    this.app.canvas.removeEventListener('pointerup', this.handleTap);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
