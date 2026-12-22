import {
  Container,
  Graphics,
  Assets,
  Sprite,
  DisplacementFilter,
  Texture,
} from 'pixi.js';

import type { ILakeConfig, TimeOfDayType, WeatherType } from '@/common/types';

import { SceneLight } from './SceneLight';

import { isTablet, isMobile } from '@/game/utils/ScreenUtils';

/** Day turns into night over this time, about a minute and a half of game. */
const PICTURE_FADE_SEC = 5;

function createDisplacementTexture(size = 256): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2d context');
  const imageData = ctx.createImageData(size, size);
  const data = imageData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;

      const f = (2 * Math.PI) / size;
      const v =
        128 +
        30 * Math.sin(x * f * 2 + y * f * 1) +
        20 * Math.cos(x * f * 3 - y * f * 2) +
        15 * Math.sin((x + y) * f * 4) +
        10 * Math.cos(x * f * 6) * Math.sin(y * f * 5);

      const clamped = Math.max(0, Math.min(255, Math.round(v)));
      data[idx] = clamped;
      data[idx + 1] = clamped;
      data[idx + 2] = clamped;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return Texture.from(canvas);
}

export class BackgroundRenderer {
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
  private displacementSprite: Sprite | null = null;
  private displacementFilter: DisplacementFilter | null = null;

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

    bgLayer.addChild(this.bgSprite);
    bgLayer.addChild(this.oldBgSprite);
    bgLayer.addChild(this.waterContainer);
    bgLayer.addChild(this.waterGfx);
    bgLayer.addChild(this.waterMaskGfx);
    bgLayer.addChild(this.obstacleGfx);

    try {
      const tex = createDisplacementTexture(256);
      tex.source.addressMode = 'repeat';
      this.displacementSprite = new Sprite(tex);
      this.displacementSprite.texture.source.addressMode = 'repeat';
      this.displacementFilter = new DisplacementFilter({
        sprite: this.displacementSprite,
        scale: this.config.environment.waterRippleScale ?? 6,
      });
      this.displacementFilter.padding = 2;

      this.displacementFilter.resolution = Math.min(
        window.devicePixelRatio || 1,
        2,
      );
      this.waterContainer.filters = [this.displacementFilter];
      bgLayer.addChild(this.displacementSprite);
    } catch (e) {
      console.warn(
        '[BackgroundRenderer] Failed to create displacement filter:',
        e,
      );
    }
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

    this.light.set(timeOfDay, weather);
    this.applyLight();

    this.waterGfx.clear();
    this.waterMaskGfx.clear();
    const area = this.config.allowedCastArea;
    if (area.type === 'polygon' && area.points) {
      const polyPoints = area.points.flatMap((p) => [p.x * W, p.y * H]);
      this.waterGfx.poly(polyPoints);
      this.waterMaskGfx.poly(polyPoints);
    } else {
      const waterY = Math.round(this.config.environment.waterBoundaryY * H);
      const waterH = H - waterY;
      this.waterGfx.rect(0, waterY, W, waterH);
      this.waterMaskGfx.rect(0, waterY, W, waterH);
    }

    this.waterMaskGfx.fill({ color: 0xffffff, alpha: 1 });

    const waterAlpha =
      weather === 'rain' ? 0.5 : weather === 'cloudy' ? 0.4 : 0.3;
    this.waterGfx.fill({ color: tod.waterColor, alpha: waterAlpha });

    if (this.displacementFilter) {
      const baseScale = this.config.environment.waterRippleScale ?? 6;
      let waveScale = baseScale;
      if (isMobile(W)) {
        waveScale = baseScale * 0.75;
      } else if (isTablet(W)) {
        waveScale = baseScale * 0.95;
      }
      this.displacementFilter.scale.set(waveScale);
    }
  }

  private applyLight(): void {
    const tint = this.light.sceneTint;
    this.bgSprite.tint = tint;
    this.waterBgSprite.tint = tint;
    this.oldBgSprite.tint = tint;
    this.oldWaterSprite.tint = tint;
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

  public update(dtSeconds: number): void {
    const dt = dtSeconds * 60;

    this.light.update(dtSeconds);
    this.applyLight();
    this.updatePictureFade(dtSeconds);

    if (this.displacementSprite) {
      this.displacementSprite.x += 0.3 * dt;
      this.displacementSprite.y += 0.15 * dt;
      // Wrap coordinates to prevent float precision degradation over time
      // 256 matches the displacement texture size for seamless tiling
      if (this.displacementSprite.x > 256) this.displacementSprite.x -= 256;
      if (this.displacementSprite.y > 256) this.displacementSprite.y -= 256;
    }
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
    this.displacementFilter?.destroy();
    this.displacementSprite?.destroy({ texture: true, textureSource: true });
    this.displacementFilter = null;
    this.displacementSprite = null;
  }
}
