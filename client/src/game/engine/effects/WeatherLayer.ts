import { Container, Graphics, Application } from 'pixi.js';

import type { WeatherType } from '@/common/types';

import { isMobile } from '@/game/utils/ScreenUtils';

interface IRainDrop {
  x: number;
  y: number;
  vy: number;
  vx: number;
  length: number;
  active: boolean;
}

interface IScreenDroplet {
  x: number;
  y: number;
  r: number;
  alpha: number;
  targetAlpha: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface IMeteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
  active: boolean;
}

export interface IRainLook {
  width: number;
  alpha: number;
  dropletScale: number;
}

const DEFAULT_RAIN: IRainLook = { width: 1, alpha: 0.4, dropletScale: 1 };

const getTintAlpha = (weather: WeatherType | null): number =>
  weather === 'rain' || weather === 'cloudy' ? 0.07 : 0;

export class WeatherLayer {
  private container: Container;
  private rainGfx: Graphics;
  private dropletsGfx: Graphics;
  private overlayGfx: Graphics;
  private app: Application;
  private readonly rainLook: IRainLook;

  private rainDrops: IRainDrop[] = [];
  private screenDroplets: IScreenDroplet[] = [];
  private meteors: IMeteor[] = [];
  private ambientGfx: Graphics;
  private weatherType: WeatherType | null = null;
  private currentTintAlpha = 0;

  private readonly MAX_RAIN_DROPS = 180;
  private readonly MAX_SCREEN_DROPLETS = 12;

  constructor(parent: Container, app: Application, rainLook = DEFAULT_RAIN) {
    this.app = app;
    this.rainLook = rainLook;
    this.container = new Container();
    this.container.zIndex = 1000;

    this.rainGfx = new Graphics();
    this.dropletsGfx = new Graphics();
    this.overlayGfx = new Graphics();
    this.ambientGfx = new Graphics();

    this.container.addChild(this.ambientGfx);
    this.container.addChild(this.overlayGfx);
    this.container.addChild(this.rainGfx);
    this.container.addChild(this.dropletsGfx);

    parent.sortableChildren = true;
    parent.addChild(this.container);

    this.initRain();
  }

  private initRain() {
    for (let i = 0; i < this.MAX_RAIN_DROPS; i++) {
      this.rainDrops.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        length: 0,
        active: false,
      });
    }

    for (let i = 0; i < this.MAX_SCREEN_DROPLETS; i++) {
      this.screenDroplets.push({
        x: 0,
        y: 0,
        r: 0,
        alpha: 0,
        targetAlpha: 0,
        life: 0,
        maxLife: 0,
        active: false,
      });
    }
  }

  private resetRainDrop(drop: IRainDrop, randomY = false): void {
    const W = this.app.renderer.width;
    const H = this.app.renderer.height > 0 ? this.app.renderer.height : 1000;
    const isSmall = isMobile(W);

    const startY = randomY ? Math.random() * H : -(Math.random() * H) - 50;

    const speedScale = isSmall ? 0.6 : 1.0;
    const lengthScale = isSmall ? 0.5 : 1.0;

    drop.x = Math.random() * W;
    drop.y = startY;
    drop.vx = (-1 - Math.random() * 1.5) * speedScale;
    drop.vy = (12 + Math.random() * 6) * speedScale;
    drop.length = (15 + Math.random() * 20) * lengthScale;
    drop.active = true;
  }

  private spawnScreenDroplet(): void {
    const W = this.app.renderer.width;
    const H = this.app.renderer.height;

    const d = this.screenDroplets.find((sd) => !sd.active);
    if (!d) return;

    const maxLife = 80 + Math.random() * 80;
    d.x = Math.random() * W;
    d.y = Math.random() * H;
    d.r = (1.5 + Math.random() * 2.5) * this.rainLook.dropletScale;
    d.alpha = 0;
    d.targetAlpha = 0.1 + Math.random() * 0.2;
    d.life = maxLife;
    d.maxLife = maxLife;
    d.active = true;
  }

  public setWeather(type: WeatherType) {
    const isFirst = this.weatherType === null;
    this.weatherType = type;
    if (!isFirst) return;

    // The scene opens in the middle of the weather, not at its beginning.
    this.currentTintAlpha = getTintAlpha(type);
    if (type === 'rain') {
      this.rainDrops.forEach((drop) => this.resetRainDrop(drop, true));
    }
  }

  private spawnMeteor(W: number) {
    let m = this.meteors.find((met) => !met.active);
    if (!m) {
      m = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0,
        length: 0,
        active: false,
      };
      this.meteors.push(m);
    }

    m.x = Math.random() * W;
    m.y = -50;
    m.vx = -15 + Math.random() * 30;
    m.vy = 10 + Math.random() * 15;
    m.life = 1.0;
    m.maxLife = 1.0;
    m.length = 80 + Math.random() * 100;
    m.active = true;
  }

  public update(dtSeconds: number, timeOfDay: string = 'day') {
    const dt = dtSeconds * 60;
    const W = this.app.renderer.width;
    const H = this.app.renderer.height;

    const hasVisibleDrops = this.rainDrops.some(
      (d) => d.active && d.y > -50 && d.y < H,
    );

    if (this.weatherType === 'rain' || hasVisibleDrops) {
      this.rainGfx.clear();
      this.rainGfx.setStrokeStyle({
        color: 0x94a3b8,
        width: this.rainLook.width,
        alpha: this.rainLook.alpha,
      });

      const maxVisibleDrops = isMobile(W) ? 70 : this.MAX_RAIN_DROPS;

      for (
        let i = 0;
        i < Math.min(this.rainDrops.length, maxVisibleDrops);
        i++
      ) {
        const drop = this.rainDrops[i];
        if (!drop.active) {
          if (this.weatherType === 'rain') {
            this.resetRainDrop(drop);
          } else {
            continue;
          }
        }

        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;

        if (drop.y > 0 && drop.y < H) {
          this.rainGfx.moveTo(drop.x, drop.y);
          this.rainGfx.lineTo(drop.x + drop.vx * 2, drop.y + drop.length);
        }

        if (drop.y > H) {
          if (this.weatherType === 'rain') {
            this.resetRainDrop(drop);
          } else {
            drop.y = -100;
            drop.active = false;
          }
        }
        if (drop.x < 0) drop.x = W;
      }
      this.rainGfx.stroke();
    } else {
      this.rainGfx.clear();
    }

    if (this.weatherType === 'rain' && Math.random() < 0.02 * dt) {
      this.spawnScreenDroplet();
    }

    this.dropletsGfx.clear();

    for (const d of this.screenDroplets) {
      if (!d.active) continue;

      d.life -= dt;

      if (d.life > d.maxLife * 0.7) {
        d.alpha += (d.targetAlpha - d.alpha) * (1 - Math.pow(0.9, dt));
      } else {
        d.y += d.r * 0.15 * dt;
        d.x += (Math.random() - 0.5) * dt * 0.1;

        if (d.life < d.maxLife * 0.4) {
          d.alpha *= Math.pow(0.92, dt);
        }
      }

      if (d.life <= 0 || d.alpha < 0.01) {
        d.active = false;
        continue;
      }

      this.dropletsGfx.circle(d.x, d.y, d.r);
      this.dropletsGfx.fill({ color: 0xffffff, alpha: d.alpha });

      this.dropletsGfx.circle(d.x - d.r / 3, d.y - d.r / 3, d.r / 4);
      this.dropletsGfx.fill({ color: 0xffffff, alpha: d.alpha * 1.5 });
    }

    const targetTintAlpha = getTintAlpha(this.weatherType);

    const lerpSpeed = 0.02;
    this.currentTintAlpha +=
      (targetTintAlpha - this.currentTintAlpha) * lerpSpeed * dt;

    if (this.currentTintAlpha > 0.001) {
      this.overlayGfx.clear();
      this.overlayGfx.rect(0, 0, W, H);
      this.overlayGfx.fill({ color: 0x0f172a, alpha: this.currentTintAlpha });
    } else {
      this.overlayGfx.clear();
    }

    this.ambientGfx.clear();

    if (
      timeOfDay === 'night' &&
      this.weatherType === 'clear' &&
      Math.random() < 0.0005 * dt
    ) {
      this.spawnMeteor(W);
    }

    for (const m of this.meteors) {
      if (!m.active) continue;

      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt * 0.02;

      this.ambientGfx.moveTo(m.x, m.y);
      this.ambientGfx.lineTo(m.x - m.vx * 4.5, m.y - m.vy * 4.5);

      const alpha = m.life * Math.max(0, 1 - Math.max(0, m.y) / (H * 0.2));
      this.ambientGfx.stroke({ width: 2, color: 0xfffbea, alpha });

      if (m.life <= 0 || m.y > H * 0.2) {
        m.active = false;
      }
    }
  }

  public resize() {
    for (const d of this.screenDroplets) d.active = false;
  }

  public destroy() {
    this.container.destroy({ children: true });
  }
}
