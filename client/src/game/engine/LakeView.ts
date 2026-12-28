import { Application, Container } from 'pixi.js';

import type { ILakeConfig, TimeOfDayType, WeatherType } from '@/common/types';

import { TimeManager } from '@/game/managers/TimeManager';

import { BirdsEffect } from './effects/BirdsEffect';
import { LakeNature } from './effects/LakeNature';
import { BackgroundRenderer } from './rendering/BackgroundRenderer';
import {
  loadBackground,
  releaseBackgrounds,
  retainBackgrounds,
} from './rendering/background-textures';

export interface ILakeViewLook {
  width: number;
  height: number;
  maxFps: number;
  /** For a canvas that is shown smaller than it is. */
  rainScale: number;
  /** Always this hour, whatever the clock of the game. See `setHour`. */
  hour?: number;
  /** The pointer leaves a wake: see `sail`. */
  hasWake?: boolean;
}

const HOUR_SPEED = 2.6;

/** The clock never goes so far in a frame: somebody winds it, in hours. */
const WOUND_HOURS = 0.05;
const WINDING = { speed: 7, seconds: 1.5 };

export class LakeView {
  private readonly app = new Application();
  private readonly config: ILakeConfig;
  private readonly look: ILakeViewLook;
  private readonly pictures: string[];
  private background: BackgroundRenderer | null = null;
  private nature: LakeNature | null = null;
  private birds: BirdsEffect | null = null;
  private weather: WeatherType;
  private timeOfDay: TimeOfDayType;
  private hour: number | null;
  private wantedHour = 0;
  private shownHour: number | null = null;
  private windingLeft = 0;
  private isVisible = true;
  private isDestroyed = false;

  constructor(config: ILakeConfig, weather: WeatherType, look: ILakeViewLook) {
    this.config = config;
    this.look = look;
    this.weather = weather;
    this.hour = look.hour ?? null;
    this.wantedHour = look.hour ?? 0;
    this.timeOfDay = TimeManager.getTimeOfDayAt(Math.floor(this.passTime(0)));
    this.pictures = [
      ...new Set(
        Object.values(config.timeOfDayConfig).map((time) => time.bgImageUrl),
      ),
    ];
  }

  async start(): Promise<HTMLCanvasElement | null> {
    retainBackgrounds(this.pictures);
    const { app } = this;
    try {
      await Promise.all([
        app.init({
          width: this.look.width,
          height: this.look.height,
          backgroundColor: 0x0d1b2a,
          antialias: true,
          preference: 'webgl',
          autoStart: false,
          // Nothing here is pressed. Else Pixi measures the page at every move
          // of the pointer, wherever it is.
          eventFeatures: {
            move: false,
            globalMove: false,
            click: false,
            wheel: false,
          },
        }),
        loadBackground(this.picture),
      ]);
    } catch (error) {
      this.isDestroyed = true;
      this.release();
      throw error;
    }
    if (this.isDestroyed) {
      this.release();
      return null;
    }

    const layer = new Container();
    const air = new Container();
    app.stage.addChild(layer, air);
    this.background = new BackgroundRenderer(
      layer,
      this.config,
      this.look.hasWake,
    );
    this.background.setPicture(this.timeOfDay);
    this.nature = new LakeNature(
      { far: layer, near: air },
      this.background,
      this.config,
      this.look.width,
      this.look.rainScale,
    );
    this.birds = new BirdsEffect(
      layer,
      this.background.reflections,
      this.config.environment.birds ?? [],
      (x, y) => this.background?.addWave(x, y, 0.3),
      (x, y) => this.background?.getBrightness(x, y) ?? 0,
    );
    this.draw();

    app.ticker.maxFPS = this.look.maxFps;
    app.ticker.add(({ deltaMS }) => this.update(deltaMS / 1000));
    if (this.isVisible) app.start();
    return app.canvas;
  }

  setWeather(weather: WeatherType): void {
    if (weather === this.weather) return;
    this.weather = weather;
    this.draw();
  }

  /** The time goes on to this hour, never back. */
  setHour(hour: number): void {
    this.wantedHour = hour;
  }

  /** Something has touched the water; the place is in shares of the view. */
  touch(x: number, y: number, strength: number): void {
    const { width, height } = this.look;
    const { background } = this;
    if (!background || y * height <= background.shoreY) return;
    background.addWave(x * width, y * height, strength);
  }

  sail(x: number, y: number): void {
    const place = { x: x * this.look.width, y: y * this.look.height };
    const { background } = this;
    background?.leadBoat(place.y > background.shoreY ? place : null);
  }

  setVisible(isVisible: boolean): void {
    this.isVisible = isVisible;
    if (!this.background) return;
    if (isVisible) this.app.start();
    else this.app.stop();
  }

  destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    if (this.background) this.release();
  }

  private passTime(dt: number): number {
    if (this.hour === null) {
      const now = TimeManager.getTime('game');
      return now.getUTCHours() + now.getUTCMinutes() / 60;
    }
    const left = (this.wantedHour - this.hour + 24) % 24;
    this.hour = (this.hour + Math.min(left, HOUR_SPEED * dt)) % 24;
    return this.hour;
  }

  private followWinding(dt: number, hour: number): void {
    const { background, shownHour } = this;
    if (!background || this.hour !== null) return;
    this.shownHour = hour;
    this.windingLeft =
      shownHour !== null && Math.abs(hour - shownHour) > WOUND_HOURS
        ? WINDING.seconds
        : Math.max(0, this.windingLeft - dt);
    background.changeSpeed = this.windingLeft > 0 ? WINDING.speed : 1;
  }

  private get picture(): string {
    return this.config.timeOfDayConfig[this.timeOfDay].bgImageUrl;
  }

  private draw(): void {
    const { width, height } = this.look;
    this.background?.drawBackground(
      width,
      height,
      this.timeOfDay,
      this.weather,
    );
    this.nature?.resize(width, height);
  }

  private update(dt: number): void {
    const { background } = this;
    if (!background) return;

    const hour = this.passTime(dt);
    const timeOfDay = TimeManager.getTimeOfDayAt(Math.floor(hour));
    if (timeOfDay !== this.timeOfDay) {
      this.timeOfDay = timeOfDay;
      background.setPicture(timeOfDay);
      this.draw();
    }

    this.followWinding(dt, hour);
    background.update(dt, hour);
    this.nature?.update(dt, hour, this.weather);
    this.birds?.update(
      dt,
      {
        width: this.look.width,
        height: this.look.height,
        shoreY: background.shoreY,
      },
      this.weather !== 'rain' && timeOfDay !== 'night',
      background.rodTint,
    );
    background.beforeRender(this.app.renderer);
  }

  private release(): void {
    this.birds?.destroy();
    this.nature?.destroy();
    this.background?.destroy();
    this.background = null;
    if (this.app.renderer) {
      this.app.canvas.remove();
      this.app.destroy(false);
    }
    releaseBackgrounds(this.pictures);
  }
}
