import { UniformGroup, type Container } from 'pixi.js';

import type { WeatherType } from '@/common/types';

import { randomIn } from '@/game/utils/random';
import { getRenderScale, isMobile } from '@/game/utils/ScreenUtils';

import {
  createEffectMesh,
  createQuads,
  destroyEffectMesh,
  QUAD_VERTEX,
  uniform,
  type EffectMeshType,
} from '../rendering/effect-mesh';
import { smoothstep } from '../rendering/sprite-sheet';
import { QUIET_PLACE } from './quiet-place';

/** They light up at dusk and go to sleep before dawn. */
const DUSK = { from: 20.9, to: 22 };
const DAWN = { from: 3.6, to: 4.8 };
const WEATHER: Record<WeatherType, number> = {
  clear: 1,
  cloudy: 0.75,
  rain: 0,
};
const CHANGE_PER_SEC = 0.25;
const PHONE_SHARE = 0.65;

interface IFlock {
  count: number;
  /** Where they fly: 0 is the far shore, 1 is the near one. */
  place: readonly [number, number];
  /** Over the water or the grass, in shares of the height of the screen. */
  over: readonly [number, number];
  size: readonly [number, number];
}

/** From the far shore to the ones right before the eyes, out of focus. */
const FLOCKS: readonly IFlock[] = [
  { count: 34, place: [-0.05, 0.03], over: [0.004, 0.05], size: [5, 9] },
  { count: 14, place: [0.1, 0.55], over: [0.02, 0.07], size: [9, 15] },
  { count: 5, place: [0.75, 1.25], over: [0.05, 0.2], size: [15, 25] },
];

const vertex = `
${QUAD_VERTEX}
${QUIET_PLACE}
in vec4 aHome; // place, height over the water, size
in vec4 aOwn;  // four chances
out vec2 vPoint;
out float vLight;
out float vBlur;
uniform vec4 uSwarm; // size of the screen, time, how many are awake
uniform vec3 uShore; // top of the water, scale, 1 for the reflection

void main(void) {
  float time = uSwarm.z;
  float near = clamp(aHome.y, 0.0, 1.0);
  float reach = (0.012 + 0.05 * near) * uSwarm.x;

  // They wander: slow wide loops with small quick ones over them.
  vec2 way = vec2(
    sin(time * (0.11 + 0.09 * aOwn.x) + aOwn.y * 40.0) +
      0.4 * sin(time * (0.43 + 0.3 * aOwn.z) + aOwn.w * 30.0),
    sin(time * (0.17 + 0.12 * aOwn.y) + aOwn.z * 40.0) * 0.5 +
      0.3 * sin(time * (0.61 + 0.35 * aOwn.w) + aOwn.x * 30.0));
  float water = uShore.x + (uSwarm.y - uShore.x) * aHome.y;
  float ground = max(water, uShore.x);
  float height = max(
    aHome.z * uSwarm.y * (1.0 + 0.6 * way.y), 3.0) + ground - water;
  float y = uShore.z > 0.5 ? ground + height : ground - height;
  vec2 place = vec2(aHome.x * uSwarm.x + way.x * reach, y);

  // A short flash, a slow fading and a pause; at times one rests for long.
  float beat = fract(time / (1.9 + 2.6 * aOwn.x) + aOwn.z);
  float flash = smoothstep(0.0, 0.08, beat) * (1.0 - smoothstep(0.12, 0.62, beat));
  float mood = smoothstep(-0.5, 0.1, sin(time * 0.09 + aOwn.w * 50.0));
  vLight = flash * mood * (0.65 + 0.35 * aOwn.y) * getAway(place);

  vPoint = aCorner;
  vBlur = smoothstep(0.7, 1.1, aHome.y);
  bool isAwake = aOwn.w < uSwarm.w && vLight > 0.004;
  vec2 size = vec2(aHome.w * uShore.y * (0.8 + 0.4 * flash));
  if (uShore.z > 0.5) {
    // The waves pull every light out into a column.
    size.y *= 1.7;
    vLight *= 0.6;
  }
  gl_Position = isAwake ? toScreen(place + aCorner * size) : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in float vLight;
in float vBlur;
out vec4 finalColor;

void main(void) {
  float away = length(vPoint);
  float halo = exp(-away * away * 7.0) * (1.0 - smoothstep(0.75, 1.0, away));
  float core = 1.0 - smoothstep(0.06, 0.2, away);
  // Close to the eyes it is only a soft round spot.
  float spot = (1.0 - smoothstep(0.2, 0.62, away)) * 0.24;
  // Warm ones: green is the light on the tip of the float.
  vec3 color = vec3(0.92, 0.66, 0.14) * halo * mix(0.55, 0.1, vBlur) +
    mix(vec3(1.0, 0.92, 0.62) * core, vec3(0.95, 0.76, 0.28) * spot, vBlur);
  // Without opacity the light is added to what is behind it.
  finalColor = vec4(color * vLight, 0.0);
}
`;

const createSwarm = (share: number) => {
  const homes: number[][] = [];
  for (const { count, place, over, size } of FLOCKS) {
    for (let i = 0; i < Math.round(count * share); i++) {
      homes.push([
        Math.random(),
        randomIn(place),
        randomIn(over),
        randomIn(size),
      ]);
    }
  }
  return homes;
};

/** How many of them are awake, 0–1. */
export const getFireflyShare = (hour: number, weather: WeatherType): number =>
  Math.max(
    smoothstep(DUSK.from, DUSK.to, hour),
    1 - smoothstep(DAWN.from, DAWN.to, hour),
  ) * WEATHER[weather];

/** The processor only tells them the time: they fly on the video card. */
export class FirefliesEffect {
  private readonly meshes: EffectMeshType[];
  private readonly uniforms: UniformGroup<{
    uSwarm: ReturnType<typeof uniform.vec4>;
    uShore: ReturnType<typeof uniform.vec3>;
  }>[];
  private time = Math.random() * 500;
  private share: number | null = null;
  private screen = { width: 1, height: 1, shoreY: 1 };

  /** `amount` is how many of them live here, 0–1. */
  constructor(
    parent: Container,
    water: Container,
    amount: number,
    width: number,
    quiet: UniformGroup,
  ) {
    const homes = createSwarm(amount * (isMobile(width) ? PHONE_SHARE : 1));
    const attributes = {
      aHome: homes,
      aOwn: homes.map(() => [
        Math.random(),
        Math.random(),
        Math.random(),
        Math.random(),
      ]),
    };
    this.uniforms = [parent, water].map(
      () =>
        new UniformGroup({ uSwarm: uniform.vec4(), uShore: uniform.vec3() }),
    );
    this.meshes = homes.length
      ? this.uniforms.map((uniforms) =>
          createEffectMesh(
            'fireflies',
            createQuads(attributes),
            { vertex, fragment },
            { uniforms, quiet },
          ),
        )
      : [];
    [parent, water].forEach((layer, i) => {
      if (this.meshes[i]) layer.addChild(this.meshes[i]);
    });
  }

  resize(width: number, height: number, shoreY: number): void {
    this.screen = { width, height, shoreY };
  }

  update(dt: number, hour: number, weather: WeatherType): void {
    const target = getFireflyShare(hour, weather);
    this.share ??= target;
    this.share +=
      (target - this.share) * (1 - Math.pow(1 - CHANGE_PER_SEC, dt));
    this.time += dt;

    const isAwake = this.share > 0.01;
    const { width, height, shoreY } = this.screen;
    this.meshes.forEach((mesh, i) => {
      mesh.visible = isAwake;
      const { uSwarm, uShore } = this.uniforms[i].uniforms;
      uSwarm.set([width, height, this.time, this.share ?? 0]);
      uShore.set([shoreY, getRenderScale(width), i]);
    });
  }

  destroy(): void {
    this.meshes.forEach(destroyEffectMesh);
  }
}
