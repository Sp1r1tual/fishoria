import { UniformGroup, type Container } from 'pixi.js';

import type {
  IShoreConfig,
  IShoreLight,
  ShoreLightType,
  WeatherType,
} from '@/common/types';

import { randomIn, type RangeType } from '@/game/utils/random';
import { getRenderScale } from '@/game/utils/ScreenUtils';

import {
  createEffectMesh,
  createQuads,
  destroyEffectMesh,
  QUAD_VERTEX,
  uniform,
  type EffectMeshType,
} from '../rendering/effect-mesh';

interface ILamp {
  color: readonly [number, number, number];
  /** Of its halo, px on a screen of the usual size. */
  radius: number;
  brightness: number;
  /** From the place of the light, px; the way it goes is to the right. */
  shift?: readonly [number, number];
  /** It flares up once in `sec`; the sharper, the shorter. */
  pulse?: { sec: number; sharpness: number };
  /** How much it trembles, 0–1. */
  flicker?: number;
  /** A ray that turns with the pulse, in heights of the screen. */
  ray?: number;
}

interface IShoreLightLook {
  /** Every light has its own moment to go on and to go out. */
  on: RangeType;
  off: RangeType;
  /** Low lights far from the water are not seen in it. */
  isMirrored: boolean;
  /** For those that have where to go: the way there and the rest after it. */
  trip?: { sec: RangeType; restSec: RangeType };
  lamps: readonly ILamp[];
}

const SEA_LAMP = { sec: 9, sharpness: 26 };

/** All that shines on the shores: a new kind is one more row here. */
const LIGHTS: Record<ShoreLightType | 'window', IShoreLightLook> = {
  window: {
    on: [20.1, 21.9],
    off: [4.2, 5],
    isMirrored: true,
    lamps: [{ color: [1, 0.74, 0.38], radius: 6, brightness: 0.8 }],
  },
  lighthouse: {
    on: [20.4, 20.5],
    off: [5.2, 5.3],
    isMirrored: true,
    lamps: [
      { color: [1, 0.93, 0.74], radius: 24, brightness: 1, pulse: SEA_LAMP },
      {
        color: [1, 0.94, 0.8],
        radius: 1,
        brightness: 0.3,
        pulse: SEA_LAMP,
        ray: 0.75,
      },
    ],
  },
  roof: {
    on: [20.6, 21.2],
    off: [5, 5.3],
    isMirrored: false,
    lamps: [
      {
        color: [1, 0.13, 0.08],
        radius: 9,
        brightness: 0.9,
        pulse: { sec: 3.4, sharpness: 1.6 },
      },
    ],
  },
  campfire: {
    on: [20.3, 20.9],
    off: [2.4, 3.4],
    isMirrored: true,
    lamps: [
      { color: [1, 0.36, 0.07], radius: 34, brightness: 0.42, flicker: 0.5 },
      { color: [1, 0.66, 0.24], radius: 9, brightness: 1, flicker: 0.45 },
    ],
  },
  village: {
    on: [20.4, 21.8],
    off: [4, 5],
    isMirrored: false,
    lamps: [
      { color: [1, 0.78, 0.46], radius: 5, brightness: 0.75, flicker: 0.3 },
    ],
  },
  car: {
    on: [20.6, 21],
    off: [4.4, 4.9],
    isMirrored: false,
    trip: { sec: [38, 60], restSec: [30, 80] },
    lamps: [
      { color: [1, 0.92, 0.72], radius: 10, brightness: 0.9, shift: [2, 0] },
      { color: [1, 0.1, 0.05], radius: 5, brightness: 0.7, shift: [-3, 0] },
    ],
  },
  ship: {
    on: [20.4, 20.8],
    off: [4.8, 5.1],
    isMirrored: true,
    trip: { sec: [260, 360], restSec: [40, 120] },
    lamps: [
      { color: [1, 0.96, 0.86], radius: 6, brightness: 0.9, shift: [3, -6] },
      { color: [1, 0.78, 0.45], radius: 6, brightness: 0.8, shift: [-5, -1] },
      { color: [1, 0.78, 0.45], radius: 5, brightness: 0.6, shift: [-1, -1] },
      { color: [0.2, 1, 0.45], radius: 4, brightness: 0.5, shift: [7, 0] },
    ],
  },
};

const WEATHER: Record<WeatherType, number> = {
  clear: 1,
  cloudy: 0.9,
  rain: 0.6,
};

const vertex = `
${QUAD_VERTEX}
in vec4 aPlace; // from and to across, down, where the water begins there
in vec4 aTrip;  // seconds of the way and of the whole turn, shift
in vec4 aLook;  // colour, radius
in vec4 aLife;  // goes on, goes out, seconds of a pulse, its sharpness
in vec4 aOwn;   // chance, flicker, ray, brightness
out vec2 vPoint;
out vec3 vLight;
out float vKind; // 0 is a lamp, 1 is a ray, 2 is a reflection
uniform vec4 uScene; // size of the screen, time, 1 for the reflections
uniform vec3 uNow;   // hours since noon, how clear the air is, scale

const float TURN = 6.2831853;

void main(void) {
  float time = uScene.z;
  float scale = uNow.z;
  float light = aOwn.w * uNow.y *
    smoothstep(aLife.x, aLife.x + 0.06, uNow.x) *
    (1.0 - smoothstep(aLife.y, aLife.y + 0.06, uNow.x));

  float x = aPlace.x;
  float way = 1.0;
  if (aTrip.x > 0.0) {
    float turns = time / aTrip.y + aOwn.x * 7.0;
    float share = fract(turns) * aTrip.y / aTrip.x;
    way = mod(floor(turns), 2.0) < 0.5 ? 1.0 : -1.0;
    x = mix(aPlace.x, aPlace.y, way > 0.0 ? share : 1.0 - share);
    light *= smoothstep(0.0, 0.03, share) * (1.0 - smoothstep(0.97, 1.0, share));
  }

  float angle = TURN * fract(time / max(aLife.z, 0.1) + aOwn.x);
  float pulse = 1.0;
  if (aLife.z > 0.0) {
    pulse = pow(max(sin(angle), 0.0), aLife.w);
    light *= aOwn.z > 0.0 ? 1.0 : 0.16 + 0.84 * pulse;
  }
  float own = aOwn.x * 60.0;
  light *= 1.0 - aOwn.y * (0.5 + 0.3 * sin(time * 7.3 + own) +
    0.2 * sin(time * 17.9 + own * 1.7));

  vec2 lamp = vec2(x, aPlace.z) * uScene.xy +
    aTrip.zw * vec2(way, 1.0) * scale;
  float radius = aLook.w * scale * (0.7 + 0.3 * pulse);
  vec2 place = lamp + aCorner * radius;
  vPoint = aCorner;
  vKind = 0.0;

  if (aOwn.z > 0.0) {
    // Seen from aside it is long, and shorter while it turns to the eye.
    float across = cos(angle);
    float along = 0.5 + 0.5 * aCorner.x;
    place = lamp + vec2(
      along * across * aOwn.z * uScene.y,
      aCorner.y * 15.0 * scale);
    light *= smoothstep(0.0, 0.35, abs(across));
    vPoint = vec2(along, aCorner.y);
    vKind = 1.0;
  }
  if (uScene.w > 0.5) {
    // The waves pull every light out into a column that begins at the shore,
    // however high on a hill the lamp is.
    float water = aPlace.w * uScene.y;
    float reach = radius * 1.5 + 0.035 * uScene.y;
    float top = water + max(water - lamp.y, 0.0) * 0.3;
    place = vec2(lamp.x + aCorner.x * max(radius * 0.4, 1.5),
      top + (0.5 + 0.5 * aCorner.y) * reach);
    light *= 0.34;
    vKind = 2.0;
  }
  vLight = aLook.rgb * light;
  gl_Position = light > 0.004 ? toScreen(place) : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in vec3 vLight;
in float vKind;
out vec4 finalColor;

void main(void) {
  float shine;
  if (vKind < 0.5) {
    float away = length(vPoint);
    float halo = exp(-away * away * 6.0) * (1.0 - smoothstep(0.7, 1.0, away));
    shine = 0.42 * halo + exp(-away * away * 55.0);
  } else if (vKind < 1.5) {
    // A cone: wider and fainter on its way.
    float aside = vPoint.y / mix(0.09, 0.62, vPoint.x);
    shine = pow(1.0 - vPoint.x, 1.7) * exp(-aside * aside * 2.0);
  } else {
    float down = 0.5 + 0.5 * vPoint.y;
    shine = exp(-vPoint.x * vPoint.x * 5.0) * (1.0 - abs(vPoint.x)) *
      smoothstep(0.0, 0.12, down) * pow(1.0 - down, 1.3);
  }
  // Without opacity the light is added to what is behind it.
  finalColor = vec4(vLight * shine, 0.0);
}
`;

/** The night goes over midnight: from noon on its hours only grow. */
const sinceNoon = (hour: number): number => (hour + 12) % 24;

interface IPlacedLight extends Omit<IShoreLight, 'kind'> {
  kind: ShoreLightType | 'window';
  brightness: number;
}

/** `windows` come from the pictures in rows of three. */
const getLights = ({ lights = [], windows = [] }: IShoreConfig) => [
  ...lights.map((light): IPlacedLight => ({ ...light, brightness: 1 })),
  ...Array.from({ length: windows.length / 3 }, (_, i): IPlacedLight => {
    const [x, y, brightness] = windows.slice(i * 3, i * 3 + 3);
    return { kind: 'window', x, y, brightness };
  }),
];

/** The lights of the evening and of the night on the shores of a lake. */
export class ShoreLights {
  private readonly meshes: EffectMeshType[] = [];
  private readonly uniforms: UniformGroup<{
    uScene: ReturnType<typeof uniform.vec4>;
    uNow: ReturnType<typeof uniform.vec3>;
  }>[] = [];
  private readonly hours = { from: Infinity, to: -Infinity };
  private time = Math.random() * 500;
  private air: number | null = null;
  private width = 1;
  private height = 1;

  constructor(
    parent: Container,
    water: Container,
    shore: IShoreConfig,
    getWaterTop: (x: number) => number,
  ) {
    const rows = getLights(shore).flatMap(
      ({ kind, x, y, to = x, brightness }) => {
        const { on, off, isMirrored, trip, lamps } = LIGHTS[kind];
        const from = sinceNoon(randomIn(on));
        const until = sinceNoon(randomIn(off));
        const sec = trip && to !== x ? randomIn(trip.sec) : 0;
        const rest = trip ? randomIn(trip.restSec) : 0;
        const chance = Math.random();
        this.hours.from = Math.min(this.hours.from, from);
        this.hours.to = Math.max(this.hours.to, until + 0.1);

        return lamps.map((lamp) => ({
          isMirrored: isMirrored && !lamp.ray,
          aPlace: [x, to, y, getWaterTop(x)],
          aTrip: [sec, sec + rest, ...(lamp.shift ?? [0, 0])],
          aLook: [...lamp.color, lamp.radius],
          aLife: [
            from,
            until,
            lamp.pulse?.sec ?? 0,
            lamp.pulse?.sharpness ?? 1,
          ],
          aOwn: [
            chance,
            lamp.flicker ?? 0,
            lamp.ray ?? 0,
            lamp.brightness * brightness,
          ],
        }));
      },
    );

    [parent, water].forEach((layer, i) => {
      const own = i ? rows.filter(({ isMirrored }) => isMirrored) : rows;
      if (!own.length) return;
      const uniforms = new UniformGroup({
        uScene: uniform.vec4(),
        uNow: uniform.vec3(),
      });
      uniforms.uniforms.uScene[3] = i;
      const mesh = createEffectMesh(
        'shore-lights',
        createQuads({
          aPlace: own.map(({ aPlace }) => aPlace),
          aTrip: own.map(({ aTrip }) => aTrip),
          aLook: own.map(({ aLook }) => aLook),
          aLife: own.map(({ aLife }) => aLife),
          aOwn: own.map(({ aOwn }) => aOwn),
        }),
        { vertex, fragment },
        { uniforms },
      );
      mesh.visible = false;
      this.uniforms.push(uniforms);
      this.meshes.push(mesh);
      layer.addChild(mesh);
    });
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  update(dt: number, hour: number, weather: WeatherType): void {
    this.time += dt;
    this.air ??= WEATHER[weather];
    this.air += (WEATHER[weather] - this.air) * (1 - Math.exp(-0.4 * dt));

    const now = sinceNoon(hour);
    const isLit = now > this.hours.from && now < this.hours.to;
    this.meshes.forEach((mesh, i) => {
      mesh.visible = isLit;
      if (!isLit) return;
      const { uScene, uNow } = this.uniforms[i].uniforms;
      uScene.set([this.width, this.height, this.time]);
      uNow.set([now, this.air ?? 1, getRenderScale(this.width)]);
    });
  }

  destroy(): void {
    this.meshes.forEach(destroyEffectMesh);
  }
}
