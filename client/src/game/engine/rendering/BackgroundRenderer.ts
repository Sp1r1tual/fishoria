import {
  Assets,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Texture,
} from 'pixi.js';

import type { ILakeConfig, TimeOfDayType, WeatherType } from '@/common/types';

import { MorningMist } from './MorningMist';
import { SceneLight } from './SceneLight';
import { WaterFilter } from './WaterFilter';

/** Day turns into night over this time, about a minute and a half of game. */
const PICTURE_FADE_SEC = 5;

/**
 * How well the water mirrors what flies over it: a calm lake (its
 * `waterRippleScale` is 6) is a mirror, the sea (8) is hardly one.
 */
const getMirrorAlpha = (rippleScale: number): number =>
  Math.max(0.08, 0.42 - (rippleScale - 6) * 0.17);

/** The cast area stops just short of the sides, the water does not. */
const toWaterX = (x: number): number => (x <= 0.02 ? 0 : x >= 0.98 ? 1 : x);

export class BackgroundRenderer {
  /** What is under the water: the waves bend it. */
  readonly underwater = new Container();
  /** Reflections of what is over the water: the waves bend them. */
  readonly reflections = new Container();
  /** Where the water meets the far shore, px. */
  shoreY = 0;
  private bgSprite: Sprite;
  private waterGfx: Graphics;
  private obstacleGfx: Graphics;
  private config: ILakeConfig;
  private light = new SceneLight();
  private width = 0;
  private height = 0;
  private wantedUrl: string | null = null;
  private isDestroyed = false;

  private waterContainer: Container;
  private waterBgSprite: Sprite;
  /** The previous picture, fading out over the new one. */
  private oldBgSprite: Sprite;
  private oldWaterSprite: Sprite;
  private waterMaskGfx: Graphics;
  private waterFilter: WaterFilter;
  private mist: MorningMist;
  private weather: WeatherType = 'clear';

  constructor(bgLayer: Container, config: ILakeConfig) {
    this.config = config;
    this.bgSprite = new Sprite();
    this.waterContainer = new Container();
    this.waterBgSprite = new Sprite();
    this.oldBgSprite = new Sprite();
    this.oldWaterSprite = new Sprite();
    this.oldBgSprite.visible = false;
    this.oldWaterSprite.visible = false;
    this.waterGfx = new Graphics();
    this.waterMaskGfx = new Graphics();
    this.obstacleGfx = new Graphics();
    this.waterGfx.visible = false;
    this.obstacleGfx.visible = false;

    this.waterContainer.mask = this.waterMaskGfx;
    this.waterContainer.addChild(this.waterBgSprite);
    this.waterContainer.addChild(this.oldWaterSprite);
    this.waterContainer.addChild(this.underwater);
    this.waterContainer.addChild(this.reflections);

    bgLayer.addChild(this.bgSprite);
    bgLayer.addChild(this.oldBgSprite);
    bgLayer.addChild(this.waterContainer);
    bgLayer.addChild(this.waterGfx);
    bgLayer.addChild(this.waterMaskGfx);
    bgLayer.addChild(this.obstacleGfx);

    const rippleScale = this.config.environment.waterRippleScale ?? 6;
    this.reflections.alpha = getMirrorAlpha(rippleScale);
    this.waterFilter = new WaterFilter(rippleScale);
    this.waterContainer.filters = [this.waterFilter];
    this.mist = new MorningMist(bgLayer);
  }

  /**
   * Rings run from this place; `strength` 0–1, from a touch to a splash,
   * `delay` – seconds until they start.
   */
  addWave(x: number, y: number, strength: number, delay = 0): void {
    this.waterFilter.waves.add(x, y, strength, delay);
  }

  setBackgroundTexture(url: string): void {
    this.wantedUrl = url;

    if (!Assets.cache.has(url)) {
      // Still loading (it starts after the first picture), or it failed.
      Assets.load(url)
        .then(() => {
          if (!this.isDestroyed && this.wantedUrl === url) {
            this.setBackgroundTexture(url);
          }
        })
        .catch((error) =>
          console.warn('[BackgroundRenderer] Failed to load picture:', error),
        );
      return;
    }

    const tex: Texture = Assets.get(url);
    const old = this.bgSprite.texture;
    if (tex === old) return;

    if (old !== Texture.EMPTY) {
      for (const sprite of [this.oldBgSprite, this.oldWaterSprite]) {
        sprite.texture = old;
        sprite.alpha = 1;
        sprite.visible = true;
      }
    }
    this.bgSprite.texture = tex;
    this.waterBgSprite.texture = tex;
    this.fitPictures();
  }

  private fitPictures(): void {
    if (!this.width || !this.height) return;
    for (const sprite of [
      this.bgSprite,
      this.waterBgSprite,
      this.oldBgSprite,
      this.oldWaterSprite,
    ]) {
      sprite.setSize(this.width, this.height);
    }
  }

  drawBackground(
    W: number,
    H: number,
    timeOfDay: TimeOfDayType,
    weather: WeatherType = 'clear',
  ): void {
    const tod = this.config.timeOfDayConfig[timeOfDay];
    this.width = W;
    this.height = H;
    this.fitPictures();

    this.weather = weather;
    this.light.set(timeOfDay, weather);
    this.applyLight();
    this.waterFilter.setConditions(timeOfDay, weather);

    this.waterGfx.clear();
    this.waterMaskGfx.clear();
    const area = this.config.allowedCastArea;
    let waterY = Math.round(this.config.environment.waterBoundaryY * H);
    if (area.type === 'polygon' && area.points) {
      this.waterGfx.poly(area.points.flatMap((p) => [p.x * W, p.y * H]));
      this.waterMaskGfx.poly(
        area.points.flatMap((p) => [toWaterX(p.x) * W, p.y * H]),
      );
      waterY = Math.floor(Math.min(...area.points.map((p) => p.y)) * H);
    } else {
      const waterH = H - waterY;
      this.waterGfx.rect(0, waterY, W, waterH);
      this.waterMaskGfx.rect(0, waterY, W, waterH);
    }

    this.waterMaskGfx.fill({ color: 0xffffff, alpha: 1 });

    const waterAlpha =
      weather === 'rain' ? 0.5 : weather === 'cloudy' ? 0.4 : 0.3;
    this.waterGfx.fill({ color: tod.waterColor, alpha: waterAlpha });

    // Only the water goes through the shader, not the sky above it.
    this.waterContainer.filterArea = new Rectangle(0, waterY, W, H - waterY);
    this.waterFilter.setArea(waterY, W, H - waterY);
    this.mist.resize(W, H, waterY);
    this.shoreY = waterY;
  }

  private applyLight(): void {
    const tint = this.light.sceneTint;
    this.bgSprite.tint = tint;
    this.waterBgSprite.tint = tint;
    this.oldBgSprite.tint = tint;
    this.oldWaterSprite.tint = tint;
  }

  /** The light over the lake now. */
  get sceneTint(): number {
    return this.light.sceneTint;
  }

  /** The light that falls on the rod now. */
  get rodTint(): number {
    return this.light.rodTint;
  }

  private updatePictureFade(dtSeconds: number): void {
    if (!this.oldBgSprite.visible) return;
    const alpha = this.oldBgSprite.alpha - dtSeconds / PICTURE_FADE_SEC;
    for (const sprite of [this.oldBgSprite, this.oldWaterSprite]) {
      sprite.alpha = Math.max(0, alpha);
      if (alpha <= 0) {
        sprite.visible = false;
        sprite.texture = Texture.EMPTY;
      }
    }
  }

  /** `hour`: of the game, with its fraction. */
  public update(dtSeconds: number, hour: number): void {
    this.light.update(dtSeconds);
    this.applyLight();
    this.updatePictureFade(dtSeconds);
    this.waterFilter.update(dtSeconds, this.light.sceneTint);
    this.mist.update(dtSeconds, hour, this.weather);
  }

  drawObstacles(W: number, H: number): void {
    this.obstacleGfx.clear();
    for (const obs of this.config.obstacles) {
      if (obs.type === 'circle' && obs.radius != null) {
        this.obstacleGfx.circle(
          obs.position.x * W,
          obs.position.y * H,
          obs.radius * W,
        );
        this.obstacleGfx.fill({ color: 0x2d5a3d, alpha: 0.3 });
        this.obstacleGfx.stroke({ color: 0x4a8a5a, width: 2, alpha: 0.8 });
      }
    }
  }

  setDebugVisible(visible: boolean): void {
    this.waterGfx.visible = visible;
    this.obstacleGfx.visible = visible;
  }

  destroy(): void {
    this.isDestroyed = true;
    this.waterContainer.filters = [];
    this.waterFilter.destroy();
    this.mist.destroy();
  }
}
