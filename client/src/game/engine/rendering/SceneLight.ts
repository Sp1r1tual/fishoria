import type { TimeOfDayType, WeatherType } from '@/common/types';

type RgbType = [number, number, number];

const SCENE_LIGHT: Record<TimeOfDayType, number> = {
  morning: 0xffecd6,
  day: 0xffffff,
  evening: 0xffc79c,
  night: 0xffffff,
};

const ROD_LIGHT: Record<TimeOfDayType, number> = {
  morning: 0xfff0e0,
  day: 0xffffff,
  evening: 0xffd3b0,
  night: 0x8794ba,
};

const WEATHER_LIGHT: Record<WeatherType, { dim: number; glow: number }> = {
  clear: { dim: 1, glow: 1 },
  cloudy: { dim: 0.85, glow: 0.5 },
  rain: { dim: 0.75, glow: 0.3 },
};

const CHANGE_PER_FRAME = 0.015;
const EPSILON = 0.25;

const toRgb = (color: number): RgbType => [
  (color >> 16) & 0xff,
  (color >> 8) & 0xff,
  color & 0xff,
];

const toHex = ([r, g, b]: RgbType): number =>
  (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);

const getLight = (
  color: number,
  timeOfDay: TimeOfDayType,
  weather: WeatherType,
): RgbType => {
  const { dim, glow } = WEATHER_LIGHT[weather];
  const strength = timeOfDay === 'night' ? 1 : glow;
  return toRgb(color).map(
    (channel) => (255 + (channel - 255) * strength) * dim,
  ) as RgbType;
};

export const getSceneLight = (
  timeOfDay: TimeOfDayType,
  weather: WeatherType,
): RgbType => getLight(SCENE_LIGHT[timeOfDay], timeOfDay, weather);

export class SceneLight {
  private scene: RgbType = [255, 255, 255];
  private rod: RgbType = [255, 255, 255];
  private sceneTarget: RgbType | null = null;
  private rodTarget: RgbType | null = null;

  set(timeOfDay: TimeOfDayType, weather: WeatherType): void {
    const isFirst = this.sceneTarget === null;
    this.sceneTarget = getSceneLight(timeOfDay, weather);
    this.rodTarget = getLight(ROD_LIGHT[timeOfDay], timeOfDay, weather);
    if (isFirst) {
      this.scene = [...this.sceneTarget];
      this.rod = [...this.rodTarget];
    }
  }

  update(dtSeconds: number): void {
    if (!this.sceneTarget || !this.rodTarget) return;
    const share = 1 - Math.pow(1 - CHANGE_PER_FRAME, dtSeconds * 60);
    this.approach(this.scene, this.sceneTarget, share);
    this.approach(this.rod, this.rodTarget, share);
  }

  private approach(current: RgbType, target: RgbType, share: number): void {
    for (let i = 0; i < 3; i++) {
      const diff = target[i] - current[i];
      current[i] =
        Math.abs(diff) < EPSILON ? target[i] : current[i] + diff * share;
    }
  }

  get sceneTint(): number {
    return toHex(this.scene);
  }

  get rodTint(): number {
    return toHex(this.rod);
  }
}
