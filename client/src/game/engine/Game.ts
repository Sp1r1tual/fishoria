import { Application } from 'pixi.js';

import type { IScene } from '@/common/types';

import { isIOS } from '@/common/utils/device.util';

import BackgroundTimerWorker from './workers/backgroundTimer.worker?worker';

export class Game {
  private app!: Application;
  private currentScene: IScene | null = null;
  private isDestroyed = false;
  private worker: Worker | null = null;
  private handleVisibilityChange: (() => void) | null = null;

  async init(container: HTMLDivElement): Promise<void> {
    this.app = new Application();

    const W = container.clientWidth || window.innerWidth;
    const H = container.clientHeight || window.innerHeight;

    // Phones report a DPR of 3-4: at full density, with antialiasing, the
    // scene draws 9-16x the pixels for little visible gain. iOS keeps 3.
    const maxResolution = isIOS
      ? Math.min(window.devicePixelRatio || 2, 3)
      : Math.min(window.devicePixelRatio || 1, 2);

    await this.app.init({
      width: W,
      height: H,
      backgroundColor: 0x0d1b2a,
      antialias: true,
      resolution: maxResolution,
      autoDensity: true,
      roundPixels: false,
      powerPreference: 'high-performance',
      preference: 'webgl',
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

    this.app.ticker.add((ticker) => {
      if (!document.hidden) {
        this.currentScene?.update(ticker.deltaMS / 1000);
      }
    });

    this.worker = new BackgroundTimerWorker();
    this.worker.onmessage = (e) => {
      if (document.hidden && !this.isDestroyed) {
        this.currentScene?.update(e.data.dt);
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

  resize(width: number, height: number): void {
    if (!this.app?.renderer) return;
    this.app.renderer.resize(width, height);
    this.currentScene?.resize(width, height);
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
