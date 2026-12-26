import { Application, Assets, Container } from 'pixi.js';

import type { ILakeConfig, TimeOfDayType, WeatherType } from '@/common/types';

import { TimeManager } from '@/game/managers/TimeManager';

import { BirdsEffect } from './effects/BirdsEffect';
import { WeatherLayer, type IRainLook } from './effects/WeatherLayer';
import { BackgroundRenderer } from './rendering/BackgroundRenderer';
import {
  releaseBackgrounds,
  retainBackgrounds,
} from './rendering/background-textures';

export interface ILakeViewLook {
  width: number;
  height: number;
  maxFps: number;
  rain: IRainLook;
}

export class LakeView {
  private readonly app = new Application();
  private readonly config: ILakeConfig;
  private readonly look: ILakeViewLook;
  private readonly pictures: string[];
  private background: BackgroundRenderer | null = null;
  private weatherLayer: WeatherLayer | null = null;
  private birds: BirdsEffect | null = null;
  private weather: WeatherType;
  private timeOfDay: TimeOfDayType = TimeManager.getTimeOfDay();
  private isVisible = true;
  private isDestroyed = false;

  constructor(config: ILakeConfig, weather: WeatherType, look: ILakeViewLook) {
    this.config = config;
    this.look = look;
    this.weather = weather;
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
        }),
        Assets.load(this.picture),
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
    app.stage.addChild(layer);
    this.background = new BackgroundRenderer(layer, this.config);
    this.background.setBackgroundTexture(this.picture);
    this.weatherLayer = new WeatherLayer(app.stage, app, this.look.rain);
    this.weatherLayer.setWeather(this.weather);
    this.birds = new BirdsEffect(
      layer,
      this.background.reflections,
      this.config.environment.birds ?? [],
      (x, y) => this.background?.addWave(x, y, 0.3),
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
    this.weatherLayer?.setWeather(weather);
    this.draw();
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

  private get picture(): string {
    return this.config.timeOfDayConfig[this.timeOfDay].bgImageUrl;
  }

  private draw(): void {
    this.background?.drawBackground(
      this.look.width,
      this.look.height,
      this.timeOfDay,
      this.weather,
    );
  }

  private update(dt: number): void {
    const { background } = this;
    if (!background) return;

    const timeOfDay = TimeManager.getTimeOfDay();
    if (timeOfDay !== this.timeOfDay) {
      this.timeOfDay = timeOfDay;
      background.setBackgroundTexture(this.picture);
      this.draw();
    }

    const now = TimeManager.getTime('game');
    background.update(dt, now.getUTCHours() + now.getUTCMinutes() / 60);
    this.weatherLayer?.update(dt, timeOfDay);
    this.birds?.update(
      dt,
      {
        width: this.look.width,
        height: this.look.height,
        shoreY: background.shoreY,
      },
      this.weather !== 'rain' && timeOfDay !== 'night',
      background.sceneTint,
    );
  }

  private release(): void {
    this.birds?.destroy();
    this.weatherLayer?.destroy();
    this.background?.destroy();
    this.background = null;
    if (this.app.renderer) {
      this.app.canvas.remove();
      this.app.destroy(false);
    }
    releaseBackgrounds(this.pictures);
  }
}
