import { NineSliceSprite, type Container } from 'pixi.js';

import type { TimeOfDayType, WeatherType } from '@/common/types';

import { getRenderScale, isTablet } from '@/game/utils/ScreenUtils';

import { createFrameTexture, FRAME_CORNER } from '../rendering/frame-texture';

const COLOR = [251, 191, 36] as const;
const OVERPULLED_TINT = 0xff3b30;
const DEPTH = { tablet: 210, desktop: 315 };
const FLASH_MS = 200;

const WEATHER_DIM: Partial<Record<WeatherType, number>> = {
  rain: 0.75,
  cloudy: 0.85,
};

interface IStrikeHintView {
  isBite: boolean;
  isFight: boolean;
  /** How near the tackle is to breaking while the player pulls too hard. */
  strain: number;
  interest: number;
  timeOfDay: TimeOfDayType;
  weather: WeatherType;
}

/** The glow along the edges of the screen: strike now, or pull less. */
export class StrikeHint {
  private readonly frame = new NineSliceSprite({
    texture: createFrameTexture(COLOR),
    leftWidth: FRAME_CORNER,
    topHeight: FRAME_CORNER,
    rightWidth: FRAME_CORNER,
    bottomHeight: FRAME_CORNER,
  });
  private pulsePhase = 0;
  private flashedAt = 0;

  constructor(parent: Container) {
    parent.addChild(this.frame);
  }

  resize(W: number, H: number): void {
    const depth =
      (isTablet(W) ? DEPTH.tablet : DEPTH.desktop) * getRenderScale(W) ** 2;
    const scale = depth / FRAME_CORNER;

    this.frame.scale.set(scale);
    this.frame.setSize(W / scale, H / scale);
    this.frame.visible = false;
    this.frame.alpha = 0;
  }

  flash(): void {
    this.flashedAt = Date.now();
  }

  update(deltaTime: number, view: IStrikeHintView): void {
    const { isBite, isFight, strain, interest, timeOfDay, weather } = view;
    const { frame } = this;

    if (isFight && strain > 0) frame.tint = OVERPULLED_TINT;
    else if (!isFight) frame.tint = 0xffffff;

    const dim = (timeOfDay === 'night' ? 0.5 : 1) * (WEATHER_DIM[weather] ?? 1);
    const flash = Math.exp(-(Date.now() - this.flashedAt) / FLASH_MS) * 0.6;

    const pulseSec = 2.0 - interest * 1.65;
    this.pulsePhase += ((2 * Math.PI) / pulseSec) * deltaTime;
    const wave = (Math.sin(this.pulsePhase) + 1) / 2;
    const pulse = wave * wave * (3 - 2 * wave);

    const targetAlpha =
      (isBite ? (0.2 + pulse * 0.4) * dim : 0) +
      flash * dim +
      (strain > 0 ? 0.25 + strain * 0.6 : 0);

    frame.visible = targetAlpha >= 0.01 || frame.alpha >= 0.01;
    if (!frame.visible) return;

    frame.alpha +=
      (targetAlpha - frame.alpha) * (1 - Math.pow(0.95, deltaTime * 60));
  }

  destroy(): void {
    this.frame.destroy({ texture: true, textureSource: true });
  }
}
