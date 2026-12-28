import { UniformGroup, type Container } from 'pixi.js';

import type { IShoreConfig, VapourType, WeatherType } from '@/common/types';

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
import { sample } from '../rendering/sprite-sheet';

interface IVapourLook {
  puffs: number;
  lifeSec: RangeType;
  /** Where a puff gets to in its life, in heights of the screen. */
  rise: number;
  drift: number;
  /** Around the place, in heights of the screen. */
  spread: readonly [number, number];
  /** At the beginning and at the end, px on a screen of the usual size. */
  radius: RangeType;
  /** How much wider than high it is. */
  stretch: number;
  opacity: number;
  /** How much of it there is at 0, 3, 6 … 24 o'clock. */
  hours: readonly number[];
  weather: Record<WeatherType, number>;
}

/** All that rises over the shores: a new kind is one more row here. */
const VAPOURS: Record<VapourType, IVapourLook> = {
  chimney: {
    puffs: 16,
    lifeSec: [11, 15],
    rise: 0.13,
    drift: 0.075,
    spread: [0.001, 0.001],
    radius: [2.5, 21],
    stretch: 1.15,
    opacity: 0.2,
    hours: [0.5, 0.2, 1, 0.8, 0.25, 0.25, 0.8, 1, 0.5],
    weather: { clear: 1, cloudy: 1, rain: 0.7 },
  },
  campfire: {
    puffs: 12,
    lifeSec: [8, 11],
    rise: 0.12,
    drift: 0.04,
    spread: [0.002, 0.001],
    radius: [3, 20],
    stretch: 1.1,
    opacity: 0.17,
    hours: [1, 0.2, 0, 0, 0, 0, 0, 1, 1],
    weather: { clear: 1, cloudy: 1, rain: 0.3 },
  },
  slope: {
    puffs: 9,
    lifeSec: [50, 80],
    rise: 0.018,
    drift: 0.07,
    spread: [0.11, 0.012],
    radius: [15, 26],
    stretch: 3.6,
    opacity: 0.42,
    hours: [0.4, 0.5, 1, 0.8, 0.15, 0.1, 0.3, 0.4, 0.4],
    weather: { clear: 1, cloudy: 1.5, rain: 2.4 },
  },
};

const NIGHT_LIGHT = 0.4;
const CHANGE_PER_SEC = 0.25;

const vertex = `
${QUAD_VERTEX}
in vec4 aHome; // place, shift in heights of the screen
in vec4 aOwn;  // seconds of its life, moment, two chances
out vec2 vPoint;
out float vAlpha;
uniform vec4 uScene; // size of the screen, time, scale
uniform vec4 uWay;   // rise, drift, radius at the beginning and at the end
uniform vec2 uLook;  // stretch, opacity

void main(void) {
  float age = fract(uScene.z / aOwn.x + aOwn.y);
  // The wind takes the smoke the more, the higher it is.
  float sway = sin(uScene.z * 0.23 + age * 3.0) * 0.25 + aOwn.z * 0.5;
  vec2 way = vec2(uWay.y * pow(age, 1.4) * (0.75 + sway), -uWay.x * age);
  vec2 place = aHome.xy * uScene.xy + (aHome.zw + way) * uScene.y;
  float radius = mix(uWay.z, uWay.w, pow(age, 0.75)) *
    (0.75 + 0.5 * aOwn.w) * uScene.w;
  vPoint = aCorner;
  vAlpha = uLook.y * smoothstep(0.0, 0.16, age) * pow(1.0 - age, 1.3);
  gl_Position = toScreen(place + aCorner * radius * vec2(uLook.x, 1.0));
}
`;

const fragment = `
in vec2 vPoint;
in float vAlpha;
out vec4 finalColor;
uniform vec3 uLight;

void main(void) {
  float away = dot(vPoint, vPoint);
  float alpha = exp(-away * 3.2) * (1.0 - smoothstep(0.6, 1.0, away)) * vAlpha;
  finalColor = vec4(uLight, 1.0) * alpha;
}
`;

export const getVapourShare = (
  kind: VapourType,
  hour: number,
  weather: WeatherType,
): number =>
  sample(VAPOURS[kind].hours, hour / 24) * VAPOURS[kind].weather[weather];

interface ICloud {
  kind: VapourType;
  mesh: EffectMeshType;
  uniforms: UniformGroup<{
    uScene: ReturnType<typeof uniform.vec4>;
    uWay: ReturnType<typeof uniform.vec4>;
    uLook: ReturnType<typeof uniform.vec2>;
    uLight: ReturnType<typeof uniform.vec3>;
  }>;
  share: number | null;
}

/** Smoke over the roofs and the fires, shreds of clouds on the slopes. */
export class VapourEffect {
  private readonly clouds: ICloud[];
  private time = Math.random() * 500;
  private width = 1;
  private height = 1;

  constructor(parent: Container, { vapours = [], lights = [] }: IShoreConfig) {
    const places = [
      ...vapours,
      ...lights.flatMap(({ kind, x, y }) =>
        kind === 'campfire' ? [{ kind, x, y }] : [],
      ),
    ];
    const kinds = [...new Set(places.map(({ kind }) => kind))];
    this.clouds = kinds.map((kind) => {
      const { puffs, lifeSec, spread } = VAPOURS[kind];
      const own = places.filter((place) => place.kind === kind);
      const rows = own.flatMap(({ x, y }) => {
        // Of one life, or the puffs would bunch up and leave gaps.
        const life = randomIn(lifeSec);
        return Array.from({ length: puffs }, (_, i) => ({
          aHome: [
            x,
            y,
            randomIn([-spread[0], spread[0]]),
            randomIn([-spread[1], spread[1]]),
          ],
          aOwn: [life, i / puffs, Math.random() - 0.5, Math.random()],
        }));
      });
      const uniforms = new UniformGroup({
        uScene: uniform.vec4(),
        uWay: uniform.vec4(),
        uLook: uniform.vec2(),
        uLight: uniform.vec3(),
      });
      const mesh = createEffectMesh(
        'vapour',
        createQuads({
          aHome: rows.map(({ aHome }) => aHome),
          aOwn: rows.map(({ aOwn }) => aOwn),
        }),
        { vertex, fragment },
        { uniforms },
      );
      parent.addChild(mesh);
      return { kind, mesh, uniforms, share: null };
    });
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  update(
    dt: number,
    hour: number,
    weather: WeatherType,
    light: readonly number[],
    nightShare: number,
  ): void {
    this.time += dt;
    const dark = 1 - (1 - NIGHT_LIGHT) * nightShare;
    for (const cloud of this.clouds) {
      const target = getVapourShare(cloud.kind, hour, weather);
      cloud.share ??= target;
      cloud.share +=
        (target - cloud.share) * (1 - Math.exp(-CHANGE_PER_SEC * dt));
      cloud.mesh.visible = cloud.share > 0.01;
      if (!cloud.mesh.visible) continue;

      const { rise, drift, radius, stretch, opacity } = VAPOURS[cloud.kind];
      const { uScene, uWay, uLook, uLight } = cloud.uniforms.uniforms;
      uScene.set([
        this.width,
        this.height,
        this.time,
        getRenderScale(this.width),
      ]);
      uWay.set([rise, drift, ...radius]);
      uLook.set([stretch, Math.min(0.6, opacity * cloud.share)]);
      uLight.set(light.map((channel) => channel * dark * 0.93));
    }
  }

  destroy(): void {
    for (const { mesh } of this.clouds) destroyEffectMesh(mesh);
  }
}
