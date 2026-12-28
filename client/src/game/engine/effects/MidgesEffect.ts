import { UniformGroup, type Container } from 'pixi.js';

import type { WeatherType } from '@/common/types';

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

const EVENING = { comes: 17.8, dances: 19, leaves: 20.8, gone: 21.5 };
const WEATHER: Record<WeatherType, number> = { clear: 1, cloudy: 0.5, rain: 0 };

interface ISwarm {
  /** Its place over the water, in shares of it. */
  x: number;
  near: number;
  count: number;
  /** Half of its width and of its height, px. */
  width: number;
  height: number;
}

/** No two are alike: a tall column, a low cloud and a few that are lost. */
const SWARMS: readonly ISwarm[] = [
  { x: 0.63, near: 0.3, count: 70, width: 17, height: 40 },
  { x: 0.2, near: 0.16, count: 46, width: 34, height: 15 },
  { x: 0.44, near: 0.08, count: 20, width: 13, height: 17 },
  { x: 0.86, near: 0.22, count: 38, width: 15, height: 27 },
];
const SWARMS_ON_PHONE = 3;

const vertex = `
${QUAD_VERTEX}
${QUIET_PLACE}
in vec4 aSwarm; // place, half of its width and height
in vec4 aOwn;   // place in the swarm, two chances
out vec2 vPoint;
out float vShine;
out float vBlur;
uniform vec4 uScene; // size of the screen, time, top of the water
uniform vec2 uLook;  // how many are here, scale

void main(void) {
  float time = uScene.z;

  // The far ones are smaller.
  float scale = uLook.y * (0.55 + 1.1 * aSwarm.y);

  // A swarm gathers, dances for a while, melts and gathers in another place.
  float life = time / (38.0 + 26.0 * aSwarm.x) + aSwarm.x * 7.0;
  float turn = floor(life);
  float share = life - turn;
  float whole = smoothstep(0.0, 0.2, share) * (1.0 - smoothstep(0.78, 1.0, share));
  vec2 middle = vec2(
    (aSwarm.x + (hash(turn + aSwarm.x * 31.0) - 0.5) * 0.2) * uScene.x,
    uScene.w + aSwarm.y * (uScene.y - uScene.w));
  middle += vec2(
    sin(time * 0.13 + aSwarm.x * 9.0) * 14.0 + sin(time * 0.31) * 4.0,
    sin(time * 0.17 + aSwarm.x * 5.0) * 6.0 - aSwarm.w - 10.0) * scale;

  // Each one rises slowly and lets itself sink, and never the same way twice.
  float pace = 0.55 + 0.5 * aOwn.z;
  float own = aOwn.w * 60.0;
  vec2 dance = vec2(
    sin(time * pace * 0.9 + own) * 0.3 + sin(time * pace * 0.37 + own * 1.7) * 0.3,
    sin(time * pace * 1.5 + own * 2.3 + 0.6 * sin(time * pace * 0.7 + own)) * 0.26);
  vec2 place = middle + (aOwn.xy * (1.3 - 0.3 * whole) + dance) * aSwarm.zw * scale;

  // Some fly nearer than the others and are out of focus.
  float close = smoothstep(0.86, 1.0, aOwn.z);
  vBlur = close;
  vPoint = aCorner;
  vShine = whole * (0.55 + 0.45 * sin(time * (0.8 + pace) + own * 3.0)) *
    mix(0.6 + 0.4 * aOwn.w, 0.3, close) * getAway(place);
  float size = (0.75 + 0.6 * aOwn.w * aOwn.w + 1.5 * close) * scale + 0.3;
  gl_Position = fract(aOwn.w * 17.0) < uLook.x && whole > 0.01 && vShine > 0.01
    ? toScreen(place + aCorner * vec2(1.25, 1.0) * size)
    : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in float vShine;
in float vBlur;
out vec4 finalColor;

void main(void) {
  float body = 1.0 - smoothstep(mix(0.2, 0.0, vBlur), 1.0, length(vPoint));
  // The low sun shines through their wings; against the sky they are dark.
  finalColor = vec4(vec3(1.0, 0.82, 0.54) * vShine, 0.4 * vShine + 0.12) * body;
}
`;

/** More of them in the middle, a few far out. */
const pickPlace = (): [number, number] => {
  const angle = Math.random() * Math.PI * 2;
  const reach = Math.pow(Math.random(), 0.8) * (0.7 + Math.random() * 0.5);
  return [Math.cos(angle) * reach, Math.sin(angle) * reach];
};

/** How many of them dance, 0–1. */
export const getMidgeShare = (hour: number, weather: WeatherType): number =>
  smoothstep(EVENING.comes, EVENING.dances, hour) *
  (1 - smoothstep(EVENING.leaves, EVENING.gone, hour)) *
  WEATHER[weather];

/** Swarms that dance over the water before the sunset. */
export class MidgesEffect {
  private readonly mesh: EffectMeshType;
  private readonly uniforms = new UniformGroup({
    uScene: uniform.vec4(),
    uLook: uniform.vec2(),
  });
  private time = Math.random() * 500;
  private screen = { width: 1, height: 1, shoreY: 1 };

  constructor(parent: Container, width: number, quiet: UniformGroup) {
    const swarms = isMobile(width) ? SWARMS.slice(0, SWARMS_ON_PHONE) : SWARMS;
    const midges = swarms.flatMap((swarm) =>
      Array.from({ length: swarm.count }, () => swarm),
    );
    this.mesh = createEffectMesh(
      'midges',
      createQuads({
        aSwarm: midges.map(({ x, near, width: w, height: h }) => [
          x,
          near,
          w,
          h,
        ]),
        aOwn: midges.map(() => [...pickPlace(), Math.random(), Math.random()]),
      }),
      { vertex, fragment },
      { uniforms: this.uniforms, quiet },
    );
    parent.addChild(this.mesh);
  }

  resize(width: number, height: number, shoreY: number): void {
    this.screen = { width, height, shoreY };
  }

  update(dt: number, hour: number, weather: WeatherType): void {
    this.time += dt;
    const share = getMidgeShare(hour, weather);
    this.mesh.visible = share > 0;
    const { width, height, shoreY } = this.screen;
    const { uScene, uLook } = this.uniforms.uniforms;
    uScene.set([width, height, this.time, shoreY]);
    uLook.set([share, getRenderScale(width)]);
  }

  destroy(): void {
    destroyEffectMesh(this.mesh);
  }
}
