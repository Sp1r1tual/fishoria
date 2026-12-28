import { Application, UPDATE_PRIORITY } from 'pixi.js';

import type { IScene } from '@/common/types';

import { isIOS } from '@/common/utils/device.util';

import { DensityKeeper } from './DensityKeeper';
import BackgroundTimerWorker from './workers/backgroundTimer.worker?worker';

/**
 * Screens of 120 Hz and faster get every second or third frame: a quiet lake
 * looks the same, and a phone stays cool. 90 Hz stays whole, as half of it
 * would jerk. Pixi's own `maxFPS` would drop the frames unevenly.
 */
const MIN_FRAME_MS = 9.5;
const COVERED_FRAME_MS = 50;

/** The first frames build shaders and send pictures to the video chip. */
const SETTLED = { frames: 4, frameMs: 45, longestWaitMs: 1500 };

const MAX_BACKGROUND_STEP_SEC = 0.1;
/**
 * The longest background gap that is still simulated. Browsers wake a
 * hidden page's timers once a second, or once a minute after a while:
 * all of that is game time (bites happen, the notification tells of them).
 */
const MAX_BACKGROUND_CATCHUP_SEC = 65;

export class Game {
  private app!: Application;
  private container: HTMLElement | null = null;
  private currentScene: IScene | null = null;
  private isDestroyed = false;
  private isReady = false;
  private isCovered = false;
  private frameId = 0;
  private frameTimer: ReturnType<typeof setTimeout> | undefined;
  private lastFrameAt = 0;
  private onFrame: ((frameMs: number) => void) | null = null;
  private fullDensity = 1;
  private readonly density = new DensityKeeper();
  private worker: Worker | null = null;
  private handleVisibilityChange: (() => void) | null = null;

  async init(container: HTMLDivElement): Promise<void> {
    this.app = new Application();
    this.container = container;

    const W = container.clientWidth || window.innerWidth;
    const H = container.clientHeight || window.innerHeight;

    // Phones report a DPR of 3-4: at full density, with antialiasing, the
    // scene draws 9-16x the pixels for little visible gain. iOS keeps 3.
    this.fullDensity = isIOS
      ? Math.min(window.devicePixelRatio || 2, 3)
      : Math.min(window.devicePixelRatio || 1, 2);

    await this.app.init({
      width: W,
      height: H,
      backgroundColor: 0x0d1b2a,
      antialias: true,
      resolution: this.fullDensity,
      autoDensity: true,
      roundPixels: false,
      powerPreference: 'high-performance',
      preference: 'webgl',
      autoStart: false,
      // The scene listens to the pointer itself. Else Pixi measures the page
      // at every move of it, wherever it is.
      eventFeatures: { move: false, globalMove: false },
    });

    if (this.isDestroyed) {
      this.app.destroy(false);
      return;
    }

    this.app.canvas.style.display = 'block';
    this.app.canvas.style.width = '100%';
    this.app.canvas.style.height = '100%';
    this.app.canvas.style.border = 'none';
    this.app.canvas.style.outline = 'none';
    this.app.canvas.style.margin = '0';
    container.appendChild(this.app.canvas);

    this.isReady = true;
    this.app.ticker.remove(this.app.render, this.app);
    this.applyCover();
    this.requestFrame();

    this.app.ticker.add((ticker) => {
      if (!document.hidden) {
        this.currentScene?.update(ticker.deltaMS / 1000);
      }
    });

    this.worker = new BackgroundTimerWorker();
    this.worker.onmessage = (e: MessageEvent<{ dt: number }>) => {
      if (!document.hidden || this.isDestroyed) return;

      // A hidden tab ticks every 100 ms, less often when the browser
      // throttles it: every gap is simulated in steps like the visible
      // ticker's, never in one huge step that would break the line or
      // teleport the fish. A longer gap is a frozen page (iOS, a sleeping
      // laptop): skipped, as the ticker does.
      let remaining =
        e.data.dt > MAX_BACKGROUND_CATCHUP_SEC
          ? MAX_BACKGROUND_STEP_SEC
          : e.data.dt;
      while (remaining > 0 && this.currentScene) {
        const step = Math.min(remaining, MAX_BACKGROUND_STEP_SEC);
        this.currentScene.update(step);
        remaining -= step;
      }
    };

    this.handleVisibilityChange = () => {
      if (document.hidden) {
        this.worker?.postMessage('start');
      } else {
        this.worker?.postMessage('stop');
      }
    };
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  /** Something opaque lies over the lake: its time goes on, unseen. */
  setCovered(isCovered: boolean): void {
    if (this.isCovered === isCovered) return;
    this.isCovered = isCovered;
    this.applyCover();
    if (isCovered || !this.isReady || this.isDestroyed) return;
    // The phone has been turned: what is opened now has to be drawn already.
    const { clientWidth, clientHeight } = this.container ?? {};
    if (clientWidth && clientHeight) this.resize(clientWidth, clientHeight);
    this.renderFrame();
  }

  private applyCover(): void {
    if (!this.isReady || this.isDestroyed) return;
    const { ticker } = this.app;
    ticker.remove(this.renderFrame);
    if (!this.isCovered)
      ticker.add(this.renderFrame, null, UPDATE_PRIORITY.LOW);
  }

  private readonly renderFrame = (): void => {
    this.currentScene?.beforeRender();
    this.app.render();
  };

  private readonly requestFrame = (): void => {
    this.frameId = requestAnimationFrame(this.runFrame);
  };

  private readonly runFrame = (now: number): void => {
    if (this.isCovered) {
      this.frameTimer = setTimeout(this.requestFrame, COVERED_FRAME_MS);
    } else {
      this.requestFrame();
    }
    const frameMs = now - this.lastFrameAt;
    if (frameMs < MIN_FRAME_MS) return;
    this.lastFrameAt = now;
    if (this.currentScene && !this.isCovered) this.keepUp(frameMs);
    this.app.ticker.update(now);
    this.onFrame?.(frameMs);
  };

  private keepUp(frameMs: number): void {
    if (this.fullDensity <= 1) return;
    const share = this.density.measure(frameMs);
    if (share === null) return;
    const { renderer } = this.app;
    renderer.resize(
      renderer.screen.width,
      renderer.screen.height,
      Math.max(1, this.fullDensity * share),
    );
  }

  async loadScene(scene: IScene): Promise<void> {
    if (this.currentScene) {
      this.currentScene.destroy();
      this.app.stage.removeChildren();
      this.currentScene = null;
    }
    await scene.init(this.app.stage, this.app);

    // destroy() ran while the scene was loading: do not leave it running
    // (with its keyboard listeners) on a dead game.
    if (this.isDestroyed) {
      try {
        scene.destroy();
      } catch {
        void 0;
      }
      return;
    }

    this.currentScene = scene;
  }

  /** Resolves when the scene runs smoothly, or when it is time to show it. */
  settle(): Promise<void> {
    if (this.isCovered || document.hidden) return Promise.resolve();
    return new Promise((resolve) => {
      let smooth = 0;
      const finish = () => {
        clearTimeout(timer);
        this.onFrame = null;
        resolve();
      };
      const timer = setTimeout(finish, SETTLED.longestWaitMs);
      this.onFrame = (frameMs) => {
        smooth = frameMs < SETTLED.frameMs ? smooth + 1 : 0;
        if (smooth >= SETTLED.frames) finish();
      };
    });
  }

  resize(width: number, height: number): void {
    if (!this.app?.renderer) return;
    const { screen } = this.app.renderer;
    if (screen.width === width && screen.height === height) return;
    this.app.renderer.resize(width, height);
    this.currentScene?.resize(width, height);
    // A new size wipes the canvas: it must not be shown empty.
    if (this.currentScene && !this.isCovered) this.renderFrame();
  }

  get canvas(): HTMLCanvasElement | undefined {
    return this.app?.canvas;
  }
  get width(): number {
    return this.app?.renderer?.width ?? 0;
  }
  get height(): number {
    return this.app?.renderer?.height ?? 0;
  }

  destroy(): void {
    this.isDestroyed = true;
    clearTimeout(this.frameTimer);
    cancelAnimationFrame(this.frameId);
    if (this.handleVisibilityChange) {
      document.removeEventListener(
        'visibilitychange',
        this.handleVisibilityChange,
      );
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.currentScene?.destroy();
    this.currentScene = null;
    try {
      if (this.app?.renderer && this.app.canvas) {
        this.app.canvas.remove();
      }
    } catch {
      void 0;
    }
    try {
      if (this.app && this.app.renderer) {
        this.app.destroy(false);
      }
    } catch {
      void 0;
    }
  }
}
