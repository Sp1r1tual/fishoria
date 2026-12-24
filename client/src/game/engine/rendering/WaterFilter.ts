import { defaultFilterVert, Filter, GlProgram } from 'pixi.js';

import { MAX_WAVES, WaterWaves } from './WaterWaves';

import type { TimeOfDayType, WeatherType } from '@/common/types';

/**
 * Living water made of a still picture. The reflections are bent by small
 * waves lying in perspective, long at the shore and fine at the horizon, by
 * rings from everything that touches the water, and by drops of rain.
 */
const fragment = `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uInputClamp;

uniform vec4 uWater;     // top, height, width of the water, scale of the screen
uniform vec4 uMotion;    // time, height of the waves, rain, glitter
uniform vec3 uGlitter;   // colour of the light on the water
uniform vec4 uWaves[${MAX_WAVES}];     // place, age, power
uniform vec4 uWaveKinds[${MAX_WAVES}]; // size, turn

const float TAU = 6.2831853;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// One set of waves: its slope along the direction it runs.
// Waves finer than the pixels are left out: they would only flicker.
vec2 wave(vec2 place, float perPixel, vec2 dir, float k, float speed) {
  float seen = 1.0 - smoothstep(0.45, 1.5, k * perPixel);
  return dir * cos(dot(place, dir) * k + uMotion.x * speed) * seen;
}

vec2 rain(vec2 place, float size, float perPixel) {
  vec2 cell = place * size;
  vec2 id = floor(cell);
  float clock = uMotion.x * 1.3 + hash(id) * 7.0;
  float age = fract(clock);
  vec2 seed = id + floor(clock) * 0.37;
  vec2 drop = vec2(hash(seed + 3.1), hash(seed + 7.7)) * 0.4 + 0.3;
  vec2 way = fract(cell) - drop;
  float dist = length(way);
  float ring = dist - age * 0.28;
  float seen = 1.0 - smoothstep(0.12, 0.4, perPixel * size);
  return way / max(dist, 0.001) * sin(ring * 55.0) *
    exp(-ring * ring * 900.0) * (1.0 - age) * seen;
}

// The rings around one splash: their slope, and how far they move what the
// water mirrors, px. On deep water long waves run faster than short ones, so
// the train stretches on its way: a wide ring leads, finer and finer ones
// follow it, and in the middle the water is calm again.
vec4 rings(vec2 spot, vec4 splash, vec4 kind) {
  float mid = clamp(
    ((spot.y + splash.y) * 0.5 - uWater.x) / uWater.y, 0.0, 1.0);
  vec2 size = uWater.w * kind.x * (0.58 + 0.42 * mid) *
    vec2(1.0, 0.32 + 0.15 * mid);
  vec2 way = (spot - splash.xy) / size;
  float away = length(way);
  float time = splash.z * inversesqrt(kind.x);
  if (away > time * 56.0 + 8.0 || away < time * 18.0) return vec4(0.0);

  float dist = max(away - 3.0, 0.5);
  float phase = 600.0 * time * time / dist;
  float k = phase / dist;
  float train = smoothstep(0.20, 0.34, k) * (1.0 - smoothstep(0.50, 1.20, k));

  // Rings finer than the pixels are left out.
  vec2 dir = way / max(away, 0.001);
  float wide = TAU / k * mix(size.x, size.y, abs(dir.y));
  float seen = smoothstep(1.2, 3.0, wide);
  // Nothing falls into the water evenly on all sides.
  float even = 0.78 + 0.22 * sin(dot(dir, vec2(2.3, 3.4)) + kind.y);

  vec2 slope = dir * sin(phase) * train * seen * even * splash.w /
    (1.0 + away * 0.008);
  // A tilted water mirrors another height of the shore, but the same place. A
  // short wave moves it less than its own length, or the picture falls apart.
  return vec4(slope, slope * vec2(0.3, 1.0) * min(wide, 15.0 * uWater.w));
}

void main(void) {
  vec2 pos = vTextureCoord * uInputSize.xy + vec2(0.0, uWater.x);
  float scale = uWater.w;

  // 0 at the horizon, 1 at the shore; then the distance to this place.
  float near = clamp((pos.y - uWater.x) / uWater.y, 0.0, 1.0);
  float dist = 1.0 / (near + 0.22);
  vec2 place = vec2((pos.x - uWater.z * 0.5) / uWater.y * dist * 0.67, dist);
  float perPixel = dist * dist / uWater.y;

  // All the speeds have two decimals: see TIME_WRAP.
  vec2 slope =
    wave(place, perPixel, vec2(0.29, 0.96), 17.0, 1.05) * 0.40 +
    wave(place, perPixel, vec2(-0.42, 0.91), 27.0, 1.37) * 0.32 +
    wave(place, perPixel, vec2(0.68, 0.73), 41.0, 1.72) * 0.26 +
    wave(place, perPixel, vec2(-0.80, 0.60), 62.0, 2.13) * 0.20 +
    wave(place, perPixel, vec2(0.10, 0.99), 95.0, 2.68) * 0.16;

  // Breaths of wind: rippled patches wander over calmer water.
  float gust = sin(place.x * 2.1 + place.y * 1.3 + uMotion.x * 0.19) *
    sin(place.x * -1.2 + place.y * 2.4 + uMotion.x * 0.13);
  slope *= 0.75 + 0.5 * gust;

  vec2 bend = slope * vec2(0.5, 1.0) * uMotion.y;
  float shade = slope.y * 0.045 * uMotion.y;

  if (uMotion.z > 0.01) {
    vec2 drops = rain(place, 9.0, perPixel) + rain(place + 3.7, 14.0, perPixel);
    bend += drops * 4.0 * uMotion.z;
    shade += (drops.y - drops.x * 0.4) * 0.30 * uMotion.z;
  }
  bend *= scale * (0.12 + 0.88 * near);

  // The rings ride on the waves, so they are never drawn with compasses.
  vec2 spot = pos + bend * 0.8;
  vec4 ring = vec4(0.0);
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    if (uWaves[i].w <= 0.0) break;
    ring += rings(spot, uWaves[i], uWaveKinds[i]);
  }
  bend += ring.zw;

  // Past the edge of the picture the water mirrors itself: no smears there.
  vec2 uv = vTextureCoord + bend * uInputSize.zw;
  uv = uInputClamp.zw - abs(uInputClamp.zw - uv);
  uv = uInputClamp.xy + abs(uv - uInputClamp.xy);
  vec4 color = texture(uTexture, uv);

  // The sun plays where fine waves cross on the back of a big one, and only
  // where the water already mirrors something bright.
  float fine = wave(place, perPixel, vec2(0.24, 0.97), 149.0, 2.31).y *
    wave(place, perPixel, vec2(-0.31, 0.95), 187.0, 3.07).y;
  float glitter = smoothstep(0.35, 0.85, fine) *
    smoothstep(0.1, 0.8, slope.y + ring.y) * uMotion.w;
  // The far side of a ring mirrors the bright sky at the horizon, the near one
  // lets the eye into the depth.
  color.rgb *= 1.0 + shade + ring.y * 0.75 + glitter * 0.35;
  // On dark water it is the near side that catches the sky above the trees.
  float dark = 1.0 - dot(color.rgb, vec3(0.299, 0.587, 0.114));
  float sky = max(-ring.y, 0.0) + abs(ring.x) * 0.3;
  color.rgb += uGlitter * sky * dark * dark * 1.1 * color.a;
  finalColor = color;
}
`;

/**
 * The time starts again here, unseen: the speeds in the shader have two
 * decimals, so each of its waves has made a whole number of turns.
 */
const TIME_WRAP = Math.PI * 200;

/** `waves`: height against a clear day, `glitter`: sun on the waves. */
const WEATHER_WATER: Record<
  WeatherType,
  { waves: number; rain: number; glitter: number }
> = {
  clear: { waves: 1, rain: 0, glitter: 1 },
  cloudy: { waves: 1.25, rain: 0, glitter: 0.35 },
  rain: { waves: 1.35, rain: 1, glitter: 0.1 },
};

interface IWaterWeather {
  waves: number;
  rain: number;
  glitter: number;
  /** Brightness of the light on the rings. */
  light: number;
}

/** Share of the way to the new weather covered in a second. */
const WEATHER_CHANGE_PER_SEC = 0.35;
/** The moon lights the rings less than the sun. */
const NIGHT_LIGHT = 0.3;
/** Height of the waves in pixels for `waterRippleScale` 1. */
const WAVE_PX = 0.75;
const REFERENCE_WATER_HEIGHT = 300;

export class WaterFilter extends Filter {
  readonly waves = new WaterWaves();
  private readonly rippleScale: number;
  private weather: IWaterWeather | null = null;
  private targetWeather: IWaterWeather = { ...WEATHER_WATER.clear, light: 1 };
  private readonly water = new Float32Array([0, 1, 1, 1]);
  private readonly motion = new Float32Array([0, 1, 0, 1]);
  private readonly glitter = new Float32Array([1, 1, 1]);

  /** `rippleScale`: how rough the water of this lake is, 6 is a calm lake. */
  constructor(rippleScale: number) {
    super({
      glProgram: GlProgram.from({
        vertex: defaultFilterVert,
        fragment,
        name: 'water-filter',
        // Half floats cannot hold the time and the pixels of a big screen.
        preferredFragmentPrecision: 'highp',
      }),
      resources: {
        waterUniforms: {
          uWater: { value: new Float32Array(4), type: 'vec4<f32>' },
          uMotion: { value: new Float32Array(4), type: 'vec4<f32>' },
          uGlitter: { value: new Float32Array(3), type: 'vec3<f32>' },
          uWaves: {
            value: new Float32Array(MAX_WAVES * 4),
            type: 'vec4<f32>',
            size: MAX_WAVES,
          },
          uWaveKinds: {
            value: new Float32Array(MAX_WAVES * 4),
            type: 'vec4<f32>',
            size: MAX_WAVES,
          },
        },
      },
      // As sharp as the rest of the scene.
      resolution: 'inherit',
    });

    this.rippleScale = rippleScale;
    const { uniforms } = this.resources.waterUniforms;
    uniforms.uWater = this.water;
    uniforms.uMotion = this.motion;
    uniforms.uGlitter = this.glitter;
    uniforms.uWaves = this.waves.data;
    uniforms.uWaveKinds = this.waves.kinds;
  }

  /** Place of the water on the screen, px. */
  setArea(top: number, width: number, height: number): void {
    const scale = Math.max(0.5, Math.min(1.5, height / REFERENCE_WATER_HEIGHT));
    this.water.set([top, Math.max(1, height), width, scale]);
  }

  setConditions(timeOfDay: TimeOfDayType, type: WeatherType): void {
    const isNight = timeOfDay === 'night';
    const weather = WEATHER_WATER[type];
    this.targetWeather = {
      ...weather,
      glitter: isNight ? 0 : weather.glitter,
      light: isNight ? NIGHT_LIGHT : 1,
    };
    this.weather ??= { ...this.targetWeather };
  }

  /** `light`: colour of the light on the lake. */
  update(dt: number, light: number): void {
    this.waves.update(dt);

    const share = 1 - Math.pow(1 - WEATHER_CHANGE_PER_SEC, dt);
    const { targetWeather } = this;
    const weather = (this.weather ??= { ...targetWeather });
    weather.waves += (targetWeather.waves - weather.waves) * share;
    weather.rain += (targetWeather.rain - weather.rain) * share;
    weather.glitter += (targetWeather.glitter - weather.glitter) * share;
    weather.light += (targetWeather.light - weather.light) * share;

    this.motion[0] = (this.motion[0] + dt) % TIME_WRAP;
    this.motion[1] = this.rippleScale * WAVE_PX * weather.waves;
    this.motion[2] = weather.rain;
    this.motion[3] = weather.glitter;
    const bright = weather.light / 255;
    this.glitter[0] = ((light >> 16) & 0xff) * bright;
    this.glitter[1] = ((light >> 8) & 0xff) * bright;
    this.glitter[2] = (light & 0xff) * bright;
  }
}
