import {
  GlProgram,
  Mesh,
  Shader,
  Texture,
  UniformGroup,
  type Container,
  type Geometry,
  type Renderer,
} from 'pixi.js';

import type { ILakeConfig, WeatherType } from '@/common/types';

import { createLakeGeometry } from './lake-geometry';
import {
  SHORE_FRAGMENT,
  SHORE_VERTEX,
  WATER_FRAGMENT,
  WATER_VERTEX,
} from './lake-shaders';
import { createRippleTexture } from './ripple-texture';
import type { ISceneLook } from './SceneLight';
import { smoothstep } from './sprite-sheet';
import type { WaterMirror } from './WaterMirror';
import { WaterWake } from './WaterWake';
import { MAX_WAVES, WaterWaves } from './WaterWaves';

export interface ILakeState {
  weather: WeatherType;
  hour: number;
  isNight: boolean;
  /** How much of the night picture is seen, 0–1. */
  nightShare: number;
  look: ISceneLook;
  oldLook: ISceneLook;
  /** How much of the old picture is still seen, 0–1. */
  oldShare: number;
  /** How bright the sea shines where it is touched, 0–1. */
  seaGlow: number;
  mist: number;
}

interface IWeatherLook {
  waves: number;
  sparkles: number;
  /** How much colour is lost, 0–1. */
  grey: number;
  /** How much of the sky the low clouds hide. */
  overcast: number;
  /** How thick the air over the far shore is. */
  haze: number;
  /** How many crests the wind breaks on a sea. */
  foam: number;
  /** How deep the shadows of the clouds on the shore are. */
  shadows: number;
}

const WEATHER: Record<WeatherType, IWeatherLook> = {
  clear: {
    waves: 1,
    sparkles: 1,
    grey: 0,
    overcast: 0,
    haze: 0,
    foam: 0.25,
    shadows: 0.28,
  },
  cloudy: {
    waves: 1.15,
    sparkles: 0.15,
    grey: 0.24,
    overcast: 0.66,
    haze: 0.16,
    foam: 0.65,
    shadows: 0.2,
  },
  rain: {
    waves: 1.25,
    sparkles: 0.05,
    grey: 0.36,
    overcast: 0.8,
    haze: 0.42,
    foam: 0.9,
    shadows: 0,
  },
};
const WEATHER_KEYS = Object.keys(WEATHER.clear) as (keyof IWeatherLook)[];
const WEATHER_CHANGE_PER_SEC = 0.35;

const WAVE_PX = 0.56;
/** Higher waves are longer, too. */
const CALM_RIPPLES = 6;
const REFERENCE_WATER_HEIGHT = 300;

/** In shares of the ripple picture per second, at the wave speed of 1. */
const DRIFT = {
  big: [0.016, 0.058],
  small: [-0.045, 0.088],
  gust: [0.006, 0.004],
  overcast: [0.006, 0.003],
  billows: [0.0016, 0.0009],
};

/** The wind takes them so far, in shares of the width, and then back. */
const CLOUDS = { way: 0.014, sec: 110 };

/** Radians per second: a shadow crosses the lake in a minute or two. */
const SHADOW_PACE = 0.055;
const HIGH_SUN = { rises: [7, 9.5], sets: [16.5, 19] } as const;

const NIGHT_SHINE = 0.3;
const NIGHT_SPARKLES = 0.7;
const BEAMS = 0.3;

/** It stands in the sky for some time after a rain, while the sun is high. */
const RAINBOW = {
  hours: { from: 7, to: 17 },
  sec: { comes: 5, bright: 22, fades: 75, gone: 110 },
  light: 0.13,
};

const createShader = (
  name: string,
  vertex: string,
  fragment: string,
  resources: Record<string, unknown>,
): Shader =>
  new Shader({
    glProgram: GlProgram.from({
      vertex,
      fragment,
      name,
      // Half floats cannot hold the pixels of a big screen.
      preferredFragmentPrecision: 'highp',
    }),
    resources,
  });

const vec = (size: 2 | 3 | 4) => ({
  value: new Float32Array(size),
  type: `vec${size}<f32>` as const,
});

export class LakePicture {
  readonly waves = new WaterWaves();
  /** Only where a pointer sails: the water of the game costs no more. */
  readonly wake: WaterWake | null;
  private readonly ripples = createRippleTexture();
  private readonly geometry: { water: Geometry; shore: Geometry };
  private readonly shaders: { water: Shader; shore: Shader };
  private readonly meshes: Mesh<Geometry, Shader>[];

  private readonly light = new UniformGroup({
    uOldShare: { value: 0, type: 'f32' },
    uLand: vec(4),
    uZenith: vec(4),
    uHorizon: vec(4),
    uOldLand: vec(3),
    uOldZenith: vec(3),
    uOldHorizon: vec(3),
    uGlow: vec(4),
    uHaze: vec(4),
    uPlace: vec(2),
    uShadow: vec(2),
  });
  private readonly shore = new UniformGroup({
    uClouds: vec(4),
    uOvercast: vec(2),
    uBeams: vec(2),
    uRainbow: vec(2),
  });
  private readonly water = new UniformGroup({
    uWater: vec(4),
    uMotion: vec(4),
    uDrift: vec(4),
    uGust: vec(2),
    uShine: vec(3),
    uSeaGlow: { value: 0, type: 'f32' },
    uFoam: { value: 0, type: 'f32' },
    uWaves: { ...vec(4), size: MAX_WAVES },
    uWaveKinds: { ...vec(4), size: MAX_WAVES },
  });

  private readonly rippleScale: number;
  private readonly waveSpeed: number;
  private readonly isSea: boolean;
  private readonly sunX: number;
  private readonly horizonY: number;
  private weather: IWeatherLook | null = null;
  private time = Math.random() * 1000;
  private wasRaining = false;
  private sinceRainSec = Infinity;

  constructor(
    parent: Container,
    config: ILakeConfig,
    mirror: WaterMirror,
    hasWake = false,
  ) {
    const {
      waterRippleScale = CALM_RIPPLES,
      waveSpeed,
      isSea = false,
      sky,
    } = config.environment;
    this.rippleScale = waterRippleScale;
    this.waveSpeed = waveSpeed;
    this.isSea = isSea;
    this.sunX = sky.sunX;
    this.horizonY = Math.max(...sky.skyline);
    this.water.uniforms.uWaves = this.waves.data;
    this.water.uniforms.uWaveKinds = this.waves.kinds;
    this.wake = hasWake ? new WaterWake() : null;

    const pictures = {
      uPicture: Texture.EMPTY.source,
      uOldPicture: Texture.EMPTY.source,
      uRipples: this.ripples.source,
      light: this.light,
    };
    this.geometry = createLakeGeometry(config);
    this.shaders = {
      shore: createShader('lake-shore', SHORE_VERTEX, SHORE_FRAGMENT, {
        ...pictures,
        shore: this.shore,
      }),
      water: createShader(
        hasWake ? 'lake-water-wake' : 'lake-water',
        WATER_VERTEX,
        hasWake ? `#define HAS_WAKE\n${WATER_FRAGMENT}` : WATER_FRAGMENT,
        {
          ...pictures,
          uMirror: mirror.source,
          water: this.water,
          ...(this.wake && { uWake: this.wake.source }),
        },
      ),
    };
    this.meshes = (['shore', 'water'] as const).map(
      (part) =>
        new Mesh({
          geometry: this.geometry[part],
          shader: this.shaders[part],
        }),
    );
    parent.addChild(...this.meshes);
  }

  setPictures(current: Texture, old: Texture): void {
    for (const { resources } of Object.values(this.shaders)) {
      resources.uPicture = current.source;
      resources.uOldPicture = old.source;
    }
  }

  resize(width: number, height: number, waterTop: number): void {
    for (const mesh of this.meshes) mesh.scale.set(width, height);
    const waterHeight = Math.max(1, height - waterTop);
    const scale = Math.max(
      0.5,
      Math.min(1.5, waterHeight / REFERENCE_WATER_HEIGHT),
    );
    this.water.uniforms.uWater.set([waterTop, waterHeight, width, scale]);
    this.wake?.resize({ top: waterTop, height: waterHeight, width });
    const { uHorizon, uPlace } = this.light.uniforms;
    uHorizon[3] = this.horizonY;
    uPlace[0] = waterTop / height;
    this.shore.uniforms.uRainbow[1] = width / height;
  }

  drawWake(renderer: Renderer): void {
    if (!this.wake?.draw(renderer)) return;
    this.shaders.water.resources.uWake = this.wake.source;
  }

  setMirrorSeen(isSeen: boolean): void {
    this.water.uniforms.uMotion[3] = isSeen ? 1 : 0;
  }

  update(dt: number, state: ILakeState): void {
    const { isNight, look, oldLook, oldShare } = state;
    this.time += dt;
    this.waves.update(dt);
    this.wake?.update(dt);
    const weather = this.updateWeather(dt, state.weather);

    const light = this.light.uniforms;
    light.uOldShare = oldShare;
    light.uPlace[1] = isNight ? 1 : 0;
    light.uLand.set([...look.land, weather.grey]);
    light.uZenith.set([...look.zenith, weather.overcast]);
    light.uHorizon.set(look.horizon);
    light.uOldLand.set(oldLook.land);
    light.uOldZenith.set(oldLook.zenith);
    light.uOldHorizon.set(oldLook.horizon);
    light.uGlow.set([...look.glow, this.sunX]);
    light.uHaze.set([...look.haze, weather.haze]);
    const { rises, sets } = HIGH_SUN;
    light.uShadow.set([
      isNight
        ? 0
        : weather.shadows *
          smoothstep(rises[0], rises[1], state.hour) *
          (1 - smoothstep(sets[0], sets[1], state.hour)),
      (this.time * SHADOW_PACE) % (Math.PI * 20),
    ]);

    const { time } = this;
    const shore = this.shore.uniforms;
    const way = ([x, y]: number[]) => [(time * x) % 1, (time * y) % 1];
    shore.uClouds.set([
      CLOUDS.way * Math.sin((time / CLOUDS.sec) * Math.PI * 2),
      ...way(DRIFT.billows),
      // The stars have to stay where they are.
      1 - state.nightShare,
    ]);
    shore.uOvercast.set(way(DRIFT.overcast));
    const hasBeams = state.weather === 'clear' && !isNight;
    shore.uBeams.set([hasBeams ? state.mist * BEAMS : 0, time]);
    shore.uRainbow[0] = this.updateRainbow(dt, state);

    const water = this.water.uniforms;
    water.uSeaGlow = state.seaGlow;
    water.uMotion[0] =
      ((this.rippleScale + CALM_RIPPLES) / 2) * WAVE_PX * weather.waves;
    water.uMotion[1] = Math.pow(CALM_RIPPLES / this.rippleScale, 1.6);
    water.uMotion[2] = weather.sparkles * (isNight ? NIGHT_SPARKLES : 1);
    water.uFoam = this.isSea ? weather.foam : 0;
    const wave = ([x, y]: number[]) =>
      way([x * this.waveSpeed, y * this.waveSpeed]);
    water.uDrift.set([...wave(DRIFT.big), ...wave(DRIFT.small)]);
    water.uGust.set(wave(DRIFT.gust));
    water.uShine.set(
      look.horizon.map((channel, i) =>
        isNight ? channel * NIGHT_SHINE : channel + look.glow[i],
      ),
    );
  }

  private updateRainbow(dt: number, { weather, hour, isNight }: ILakeState) {
    const { hours, sec, light } = RAINBOW;
    const isRaining = weather === 'rain';
    this.sinceRainSec += dt;
    if (this.wasRaining && !isRaining) this.sinceRainSec = 0;
    this.wasRaining = isRaining;
    if (isRaining || isNight || hour < hours.from || hour > hours.to) return 0;
    return (
      light *
      smoothstep(sec.comes, sec.bright, this.sinceRainSec) *
      (1 - smoothstep(sec.fades, sec.gone, this.sinceRainSec))
    );
  }

  private updateWeather(dt: number, type: WeatherType): IWeatherLook {
    const target = WEATHER[type];
    const weather = (this.weather ??= { ...target });
    const share = 1 - Math.pow(1 - WEATHER_CHANGE_PER_SEC, dt);
    for (const key of WEATHER_KEYS) {
      weather[key] += (target[key] - weather[key]) * share;
    }
    return weather;
  }

  destroy(): void {
    for (const mesh of this.meshes) mesh.destroy();
    for (const geometry of Object.values(this.geometry)) geometry.destroy(true);
    for (const shader of Object.values(this.shaders)) shader.destroy();
    this.ripples.destroy(true);
    this.wake?.destroy();
  }
}
