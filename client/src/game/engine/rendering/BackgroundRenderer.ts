import { Container, Graphics, Texture, type Renderer } from 'pixi.js';

import type { ILakeConfig, TimeOfDayType, WeatherType } from '@/common/types';

import {
  getBackground,
  getLightMap,
  loadBackground,
  type ILightMap,
} from './background-textures';
import { LakePicture } from './LakePicture';
import { getNearBank } from './lake-geometry';
import { getMistStrength, MorningMist } from './MorningMist';
import { SceneLight } from './SceneLight';
import { WaterMirror } from './WaterMirror';

const PICTURE_FADE_SEC = 5;
const UNKNOWN_BRIGHTNESS = 0.3;

const getMirrorAlpha = (rippleScale: number): number =>
  Math.max(0.08, 0.42 - (rippleScale - 6) * 0.17);

export class BackgroundRenderer {
  shoreY = 0;
  /** How many times quicker than usual the light and the picture change. */
  changeSpeed = 1;
  private screen = { width: 1, height: 1 };
  private readonly config: ILakeConfig;
  private readonly waterGfx = new Graphics({ visible: false });
  private readonly obstacleGfx = new Graphics({ visible: false });
  private readonly mirror = new WaterMirror();
  private readonly picture: LakePicture;
  private readonly light = new SceneLight();
  private readonly mist: MorningMist;
  private texture = Texture.EMPTY;
  private lightMap: ILightMap | null = null;
  private oldLightMap: ILightMap | null = null;
  private oldShare = 0;
  private wantedUrl: string | null = null;
  private isNight = false;
  private wasNight = false;
  private weather: WeatherType = 'clear';
  private isDestroyed = false;

  constructor(bgLayer: Container, config: ILakeConfig) {
    this.config = config;
    this.picture = new LakePicture(bgLayer, config, this.mirror);
    bgLayer.addChild(this.waterGfx, this.obstacleGfx);
    this.reflections.alpha = getMirrorAlpha(
      config.environment.waterRippleScale ?? 6,
    );
    this.mist = new MorningMist(bgLayer);
  }

  /** The line of the near shore, from left to right. */
  get nearBank(): number[] {
    return getNearBank(this.config);
  }

  get underwater(): Container {
    return this.mirror.underwater;
  }

  get reflections(): Container {
    return this.mirror.reflections;
  }

  addWave(x: number, y: number, strength: number, delay = 0): void {
    this.picture.waves.add(x, y, strength, delay);
  }

  setPicture(timeOfDay: TimeOfDayType): void {
    const url = this.config.timeOfDayConfig[timeOfDay].bgImageUrl;
    this.wantedUrl = url;

    const texture = getBackground(url);
    if (!texture) {
      loadBackground(url)
        .then(() => {
          if (!this.isDestroyed && this.wantedUrl === url) {
            this.setPicture(timeOfDay);
          }
        })
        .catch((error) =>
          console.warn('[BackgroundRenderer] Failed to load picture:', error),
        );
      return;
    }
    if (texture === this.texture) return;

    const old = this.texture;
    if (old === Texture.EMPTY) this.oldShare = 0;
    // There are only two pictures: back in the middle of a change, the new one
    // is still seen a little, and a start from nothing would be a jump.
    else this.oldShare = this.oldShare > 0 ? 1 - this.oldShare : 1;
    this.texture = texture;
    this.oldLightMap = this.lightMap;
    this.lightMap = getLightMap(texture);
    this.wasNight = this.isNight;
    this.isNight = timeOfDay === 'night';
    this.light.changePicture();
    this.picture.setPictures(texture, old);
  }

  drawBackground(
    W: number,
    H: number,
    timeOfDay: TimeOfDayType,
    weather: WeatherType = 'clear',
  ): void {
    this.weather = weather;

    this.waterGfx.clear();
    const area = this.config.allowedCastArea;
    let waterY = Math.round(this.config.environment.waterBoundaryY * H);
    if (area.type === 'polygon' && area.points) {
      this.waterGfx.poly(area.points.flatMap((p) => [p.x * W, p.y * H]));
      waterY = Math.floor(Math.min(...area.points.map((p) => p.y)) * H);
    } else {
      this.waterGfx.rect(0, waterY, W, H - waterY);
    }
    this.waterGfx.fill({
      color: this.config.timeOfDayConfig[timeOfDay].waterColor,
      alpha: weather === 'rain' ? 0.5 : weather === 'cloudy' ? 0.4 : 0.3,
    });

    this.picture.resize(W, H, waterY);
    this.mirror.resize(W, H, waterY);
    this.mist.resize(W, H, waterY);
    this.shoreY = waterY;
    this.screen = { width: W, height: H };
  }

  /** The picture that is shown now. */
  get shownPicture(): Texture {
    return this.texture;
  }

  /** How much of the night picture is seen, 0–1. */
  get nightShare(): number {
    if (this.isNight) return 1 - this.oldShare;
    return this.wasNight ? this.oldShare : 0;
  }

  /** How bright the sea shines where it is touched, 0–1. */
  get seaGlow(): number {
    return this.config.environment.hasSeaGlow ? this.nightShare : 0;
  }

  /** The light over the picture; the night one is dark as it is. */
  get sceneTint(): number {
    return this.light.getSceneTint(this.oldShare);
  }

  /** The light over everything that is drawn as it looks by day. */
  get rodTint(): number {
    return this.light.rodTint;
  }

  /** How bright the lake is behind a place of the screen, 0–1. */
  getBrightness(x: number, y: number): number {
    const read = (map: ILightMap | null): number => {
      if (!map) return UNKNOWN_BRIGHTNESS;
      const { columns, rows, values } = map;
      const across = (x / this.screen.width) * columns - 0.5;
      const down = (y / this.screen.height) * rows - 0.5;
      const column = Math.max(0, Math.min(columns - 2, Math.floor(across)));
      const row = Math.max(0, Math.min(rows - 2, Math.floor(down)));
      const [h, v] = [across - column, down - row].map((share) =>
        Math.max(0, Math.min(1, share)),
      );
      const i = row * columns + column;
      return (
        (values[i] * (1 - h) + values[i + 1] * h) * (1 - v) +
        (values[i + columns] * (1 - h) + values[i + columns + 1] * h) * v
      );
    };
    const { land } = this.light.look;
    const light = 0.3 * land[0] + 0.59 * land[1] + 0.11 * land[2];
    const now = read(this.lightMap);
    const share = this.oldShare;
    return (
      light *
      (share > 0 ? now * (1 - share) + read(this.oldLightMap) * share : now)
    );
  }

  private updatePictureFade(dtSeconds: number): void {
    if (this.oldShare === 0) return;
    this.oldShare = Math.max(0, this.oldShare - dtSeconds / PICTURE_FADE_SEC);
    if (this.oldShare === 0) {
      this.picture.setPictures(this.texture, Texture.EMPTY);
    }
  }

  update(dtSeconds: number, hour: number): void {
    const changeDt = dtSeconds * this.changeSpeed;
    this.updatePictureFade(changeDt);
    this.light.update(changeDt, hour, this.weather, this.isNight);
    this.picture.update(dtSeconds, {
      weather: this.weather,
      hour,
      isNight: this.isNight,
      nightShare: this.nightShare,
      look: this.light.look,
      oldLook: this.light.oldLook,
      oldShare: this.oldShare,
      seaGlow: this.seaGlow,
      mist: getMistStrength(hour, this.weather),
    });
    this.mist.update(dtSeconds, hour, this.weather);
  }

  /** Right before every frame: there is no use in it for an unseen one. */
  beforeRender(renderer: Renderer): void {
    this.picture.setMirrorSeen(this.mirror.draw(renderer));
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
    this.picture.destroy();
    this.mirror.destroy();
    this.mist.destroy();
  }
}
