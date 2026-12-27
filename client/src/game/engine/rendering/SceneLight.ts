import type { TimeOfDayType, WeatherType } from '@/common/types';

import { TIME_SYSTEM } from '@/common/configs/game';

type RgbType = [number, number, number];

/** Shares of light: 1 leaves a picture as it is. */
export interface ISceneLook {
  /** Over the shore and everything near. */
  land: RgbType;
  /** Over the sky: overhead and above the shore. */
  zenith: RgbType;
  horizon: RgbType;
  /** Added by the low sun. */
  glow: RgbType;
  /** The colour of low clouds and of rain far away. */
  haze: RgbType;
}

type ClearLookType = Omit<ISceneLook, 'haze'>;

const DAYLIGHT: ClearLookType = {
  land: [1, 1, 1],
  zenith: [1, 1, 1],
  horizon: [1, 1, 1],
  glow: [0, 0, 0],
};

/**
 * The light of a day over the day pictures, by the hour. At its ends it is as
 * dark as the night pictures: one is changed for the other there.
 */
const HOURS: readonly (ClearLookType & { hour: number })[] = [
  {
    hour: 5,
    land: [0.42, 0.46, 0.64],
    zenith: [0.36, 0.42, 0.66],
    horizon: [0.66, 0.58, 0.72],
    glow: [0.08, 0.04, 0.05],
  },
  {
    hour: 6,
    land: [0.86, 0.75, 0.72],
    zenith: [0.7, 0.73, 0.9],
    horizon: [1, 0.84, 0.76],
    glow: [0.16, 0.08, 0.04],
  },
  {
    hour: 7.5,
    land: [1, 0.92, 0.83],
    zenith: [0.9, 0.93, 1],
    horizon: [1, 0.94, 0.86],
    glow: [0.08, 0.05, 0.02],
  },
  { hour: 10, ...DAYLIGHT },
  { hour: 16.5, ...DAYLIGHT },
  {
    hour: 18.5,
    land: [1, 0.88, 0.72],
    zenith: [0.9, 0.9, 0.98],
    horizon: [1, 0.9, 0.76],
    glow: [0.14, 0.08, 0.02],
  },
  {
    hour: 20.2,
    land: [0.92, 0.68, 0.52],
    zenith: [0.68, 0.66, 0.84],
    horizon: [1, 0.76, 0.56],
    glow: [0.36, 0.17, 0.04],
  },
  {
    hour: 21.1,
    land: [0.56, 0.45, 0.5],
    zenith: [0.42, 0.43, 0.66],
    horizon: [0.9, 0.58, 0.54],
    glow: [0.24, 0.08, 0.05],
  },
  {
    hour: 22,
    land: [0.27, 0.3, 0.44],
    zenith: [0.22, 0.28, 0.5],
    horizon: [0.4, 0.38, 0.56],
    glow: [0.03, 0.01, 0.02],
  },
];

const HAZE: Record<'day' | 'night', RgbType> = {
  day: [0.64, 0.69, 0.74],
  night: [0.17, 0.21, 0.31],
};

const NIGHT_ROD: RgbType = [0.53, 0.58, 0.73];

interface IWeatherLight {
  dim: number;
  /** How much colour the light keeps. */
  warmth: number;
  glow: number;
}

const WEATHER_LIGHT: Record<WeatherType, IWeatherLight> = {
  clear: { dim: 1, warmth: 1, glow: 1 },
  cloudy: { dim: 0.86, warmth: 0.55, glow: 0.4 },
  rain: { dim: 0.74, warmth: 0.3, glow: 0.12 },
};

/** An hour that shows each time of the day at its best. */
const TYPICAL_HOUR: Record<TimeOfDayType, number> = {
  morning: 7,
  day: 13,
  evening: 19.2,
  night: 1,
};

const CHANGE_PER_FRAME = 0.015;
const EPSILON = 0.001;

const mixColor = (from: RgbType, to: RgbType, share: number): RgbType => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];

const mixClearLook = (
  from: ClearLookType,
  to: ClearLookType,
  share: number,
): ClearLookType => ({
  land: mixColor(from.land, to.land, share),
  zenith: mixColor(from.zenith, to.zenith, share),
  horizon: mixColor(from.horizon, to.horizon, share),
  glow: mixColor(from.glow, to.glow, share),
});

const mixLook = (
  from: ISceneLook,
  to: ISceneLook,
  share: number,
): ISceneLook => ({
  ...mixClearLook(from, to, share),
  haze: mixColor(from.haze, to.haze, share),
});

const getDistance = (a: ISceneLook, b: ISceneLook): number =>
  Math.max(
    ...(Object.keys(a) as (keyof ISceneLook)[]).flatMap((part) =>
      a[part].map((channel, i) => Math.abs(channel - b[part][i])),
    ),
  );

const toHex = (color: RgbType): number =>
  color.reduce(
    (hex, channel) =>
      (hex << 8) | Math.round(255 * Math.max(0, Math.min(1, channel))),
    0,
  );

const DAY = {
  from: TIME_SYSTEM.morningStart,
  to: TIME_SYSTEM.nightStart - 0.001,
};

const isNightHour = (hour: number): boolean => hour < DAY.from || hour > DAY.to;

function getClearLook(hour: number): ClearLookType {
  // The night pictures are lit as they are.
  if (isNightHour(hour)) return DAYLIGHT;
  const next = HOURS.findIndex((moment) => moment.hour > hour);
  const [from, to] = [HOURS[next - 1], HOURS[next]];
  return mixClearLook(from, to, (hour - from.hour) / (to.hour - from.hour));
}

/** Clouds take the colour of the light away, but not all of its darkness. */
const underClouds = (
  color: RgbType,
  { dim, warmth }: IWeatherLight,
): RgbType => {
  const brightness = 0.3 * color[0] + 0.59 * color[1] + 0.11 * color[2];
  // They hide the glow of the sun, but dusk is blue under them, too.
  const blue = Math.max(0, Math.min(1, (3 * (color[2] - color[0])) / color[2]));
  const kept = warmth + (1 - warmth) * 0.85 * blue;
  return color.map(
    (channel) => (brightness + (channel - brightness) * kept) * dim,
  ) as RgbType;
};

export function getSceneLook(hour: number, weather: WeatherType): ISceneLook {
  const { land, zenith, horizon, glow } = getClearLook(hour);
  const light = WEATHER_LIGHT[weather];
  const shade = underClouds(land, light);
  const haze = HAZE[isNightHour(hour) ? 'night' : 'day'];
  return {
    land: shade,
    zenith: underClouds(zenith, light),
    horizon: underClouds(horizon, light),
    glow: glow.map((channel) => channel * light.glow) as RgbType,
    haze: haze.map((channel, i) => channel * shade[i]) as RgbType,
  };
}

/** One colour for all the picture, 0–255. */
export const getSceneLight = (
  timeOfDay: TimeOfDayType,
  weather: WeatherType,
): RgbType =>
  getSceneLook(TYPICAL_HOUR[timeOfDay], weather).land.map(
    (channel) => channel * 255,
  ) as RgbType;

export class SceneLight {
  /** The light over the picture and over the one that goes away. */
  look: ISceneLook = getSceneLook(TYPICAL_HOUR.day, 'clear');
  oldLook: ISceneLook = this.look;
  private isNight = false;
  private isSet = false;

  /** The new picture is lit for its hour at once: nobody has seen it yet. */
  changePicture(): void {
    this.oldLook = this.look;
    this.isSet = false;
  }

  /** By the picture, not by the clock: the one of the night may come late. */
  update(
    dtSeconds: number,
    hour: number,
    weather: WeatherType,
    isNight: boolean,
  ): void {
    this.isNight = isNight;
    const target = getSceneLook(
      isNight ? 0 : Math.max(DAY.from, Math.min(DAY.to, hour)),
      weather,
    );
    if (!this.isSet) {
      this.isSet = true;
      this.look = target;
      return;
    }
    const share = 1 - Math.pow(1 - CHANGE_PER_FRAME, dtSeconds * 60);
    this.look =
      getDistance(this.look, target) < EPSILON
        ? target
        : mixLook(this.look, target, share);
  }

  /** `oldShare` is how much of the old picture is still seen. */
  getSceneTint(oldShare = 0): number {
    return toHex(mixColor(this.look.land, this.oldLook.land, oldShare));
  }

  /** The rod is near, so it keeps more light than the far shore. */
  get rodTint(): number {
    const [r, g, b] = this.look.land;
    if (this.isNight) {
      return toHex([NIGHT_ROD[0] * r, NIGHT_ROD[1] * g, NIGHT_ROD[2] * b]);
    }
    return toHex([Math.sqrt(r), Math.sqrt(g), Math.sqrt(b)]);
  }
}
