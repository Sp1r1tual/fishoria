import type { Application } from 'pixi.js';

import type { GamePhaseType } from '@/common/types';

import type { CastAim } from './CastAim';

const GAME_KEYS = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'Digit1',
  'Digit2',
  'Digit3',
]);

const isKeyboardBusy = (e: KeyboardEvent): boolean =>
  (e.target instanceof Element &&
    e.target.closest('input, textarea, select') !== null) ||
  document.querySelector('[aria-modal="true"]') !== null;

export class InputHandler {
  private castClickBound: (e: MouseEvent | TouchEvent) => void;
  private keyDownBound: (e: KeyboardEvent) => void;
  private keyUpBound: (e: KeyboardEvent) => void;
  private blurBound: () => void;
  private touchEndBound: ((e: TouchEvent) => void) | null = null;
  private canvas: HTMLCanvasElement;

  constructor(
    canvas: HTMLCanvasElement,
    app: Application,
    onCast: (pixel: { x: number; y: number }) => void,
    onHook: () => void,
    onReelingStart: () => void,
    onReelingStop: () => void,
    onRelaxStart: () => void,
    onRelaxStop: () => void,
    onToggleDebug: () => void,
    onSpeedChange: (speed: 1 | 2 | 3) => void,
    getPhase: () => GamePhaseType,
    getIsSpinning: () => boolean,
    aim: CastAim,
    onCastAtAim: () => void,
  ) {
    this.canvas = canvas;

    this.castClickBound = (e: MouseEvent | PointerEvent | TouchEvent) => {
      const phase = getPhase();
      if (
        phase === 'bite' ||
        phase === 'reeling' ||
        phase === 'caught' ||
        phase === 'broken' ||
        phase === 'escaped'
      )
        return;
      aim.hide();
      const rect = canvas.getBoundingClientRect();
      let cx: number, cy: number;
      if (
        e instanceof MouseEvent ||
        (window.PointerEvent && e instanceof PointerEvent)
      ) {
        cx = e.clientX - rect.left;
        cy = e.clientY - rect.top;
      } else {
        const touch =
          (e as TouchEvent).changedTouches?.[0] ??
          (e as TouchEvent).touches?.[0];
        if (!touch) return;
        cx = touch.clientX - rect.left;
        cy = touch.clientY - rect.top;
      }
      const scaleX = app.renderer.width / rect.width;
      const scaleY = app.renderer.height / rect.height;
      onCast({ x: cx * scaleX, y: cy * scaleY });
    };

    this.keyDownBound = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isKeyboardBusy(e)) return;

      // Before the repeat check: a held Space must not press the HUD button
      // that was clicked last and still has focus.
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;

      const phase = getPhase();

      const debugKeys = ['`', "'", 'ё', 'Ё'];
      if (debugKeys.includes(e.key)) {
        onToggleDebug();
        return;
      }
      if (phase === 'idle') {
        if (aim.press(e.code)) return;
        if (e.code === 'Space') {
          onCastAtAim();
          return;
        }
      }
      if (e.code === 'Space') {
        if (phase === 'bite') {
          onHook();
          onReelingStart();
        } else if (phase === 'reeling') onReelingStart();
        else if (phase === 'waiting') {
          if (getIsSpinning()) onReelingStart();
          else onHook();
        }
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (phase === 'bite') {
          onHook();
          onReelingStart();
        } else if (phase === 'waiting') {
          if (getIsSpinning()) onReelingStart();
          else onHook();
        } else {
          onReelingStart();
          onRelaxStop();
        }
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        onRelaxStart();
        onReelingStop();
      }
      if (e.code === 'Digit1') onSpeedChange(1);
      if (e.code === 'Digit2') onSpeedChange(2);
      if (e.code === 'Digit3') onSpeedChange(3);
    };

    this.keyUpBound = (e: KeyboardEvent) => {
      aim.release(e.code);
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space')
        onReelingStop();
      if (e.code === 'ArrowDown' || e.code === 'KeyS') onRelaxStop();
    };

    // The keyup of a key held while switching windows never arrives here.
    this.blurBound = () => {
      aim.releaseAll();
      onReelingStop();
      onRelaxStop();
    };

    if (window.PointerEvent) {
      canvas.addEventListener(
        'pointerup',
        this.castClickBound as EventListener,
      );
    } else {
      this.touchEndBound = (e: TouchEvent) => {
        this.castClickBound(e);
        e.preventDefault();
      };
      canvas.addEventListener('touchend', this.touchEndBound as EventListener, {
        passive: false,
      });
      canvas.addEventListener('click', this.castClickBound as EventListener);
    }
    window.addEventListener('keydown', this.keyDownBound);
    window.addEventListener('keyup', this.keyUpBound);
    window.addEventListener('blur', this.blurBound);
  }

  destroy(): void {
    if (window.PointerEvent) {
      this.canvas.removeEventListener(
        'pointerup',
        this.castClickBound as EventListener,
      );
    } else {
      if (this.touchEndBound) {
        this.canvas.removeEventListener(
          'touchend',
          this.touchEndBound as EventListener,
        );
      }
      this.canvas.removeEventListener(
        'click',
        this.castClickBound as EventListener,
      );
    }
    window.removeEventListener('keydown', this.keyDownBound);
    window.removeEventListener('keyup', this.keyUpBound);
    window.removeEventListener('blur', this.blurBound);
  }
}
