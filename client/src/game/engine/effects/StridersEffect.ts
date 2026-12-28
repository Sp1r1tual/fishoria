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

const DAY = { comes: 8, all: 9.5, leaves: 18, gone: 19.5 };
const WEATHER: Record<WeatherType, number> = { clear: 1, cloudy: 0.6, rain: 0 };
const CHANGE_PER_SEC = 0.3;

const FAMILIES = 4;
const FAMILIES_ON_PHONE = 3;
const FAMILY_SIZE = [2, 5] as const;
/** They stay on the near water: farther they would be too small to be seen. */
const NEAR = [0.42, 0.86] as const;
const FAMILY_REACH = 0.07;

const vertex = `
${QUAD_VERTEX}
${QUIET_PLACE}
in vec4 aHome; // place, two chances
out vec2 vPoint;
out vec2 vWay;
out float vRing;
out float vSeen;
out float vSoft;
uniform vec4 uScene; // size of the screen, time, top of the water
uniform vec2 uLook;  // how many are here, scale

vec2 stop(float step) {
  return vec2(hash(step + aHome.z * 91.0), hash(step * 1.7 + aHome.w * 57.0)) - 0.5;
}

void main(void) {
  // One stroke of the legs, a glide that dies away, and a rest.
  float beat = uScene.z / (1.5 + 2.4 * aHome.z) + aHome.w * 20.0;
  float step = floor(beat);
  float share = beat - step;
  vec2 from = stop(step);
  vec2 to = stop(step + 1.0);
  float glide = 1.0 - pow(1.0 - min(share * 2.4, 1.0), 3.0);

  float near = aHome.y;
  float scale = uLook.y * (0.55 + 0.6 * near);
  vec2 place = vec2(aHome.x * uScene.x,
    uScene.w + near * (uScene.y - uScene.w)) +
    mix(from, to, glide) * vec2(46.0, 20.0) * scale;

  vWay = normalize(to - from + 0.001);
  vRing = share;
  vSeen = smoothstep(aHome.w * 0.9, aHome.w * 0.9 + 0.1, uLook.x) *
    getAway(place);
  vPoint = aCorner;
  // About half of a pixel in the shares of the square.
  vSoft = 1.3 / (12.0 * scale);
  // The water is seen from the side.
  gl_Position = vSeen > 0.0
    ? toScreen(place + aCorner * vec2(1.0, 0.5) * 12.0 * scale)
    : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in vec2 vWay;
in float vRing;
in float vSeen;
in float vSoft;
out vec4 finalColor;
uniform vec3 uLight;

float leg(vec2 p, vec2 a, vec2 b) {
  vec2 way = b - a;
  float along = clamp(dot(p - a, way) / dot(way, way), 0.0, 1.0);
  return length(p - a - way * along);
}

void main(void) {
  // Along the body and across it; its two sides are the same.
  vec2 p = vec2(dot(vPoint, vWay), abs(dot(vPoint, vec2(-vWay.y, vWay.x)))) * 2.2;
  float body = length(p * vec2(1.0, 4.6)) - 0.44;
  float legs = min(
    leg(p, vec2(0.05, 0.05), vec2(-0.2, 0.95)),
    min(leg(p, vec2(0.0, 0.05), vec2(-0.92, 0.6)),
      leg(p, vec2(0.3, 0.04), vec2(0.62, 0.3)))) - 0.022;
  float dark = max(
    1.0 - smoothstep(0.0, vSoft, body),
    0.75 * (1.0 - smoothstep(0.0, vSoft, legs)));

  // The water bends under its feet, and every stroke leaves a little ring.
  float feet = min(length(p - vec2(-0.2, 0.95)), length(p - vec2(-0.92, 0.6)));
  float dimple = 1.0 - smoothstep(0.04, 0.19, feet);
  float away = length(vPoint);
  float ring = exp(-pow((away - 0.2 - vRing * 1.1) * 13.0, 2.0)) *
    (1.0 - smoothstep(0.1, 0.65, vRing)) * (1.0 - smoothstep(0.75, 1.0, away));

  float light = 0.22 * dimple * (1.0 - dark) + 0.2 * ring;
  float alpha = max(dark * 0.86, light);
  vec3 color = mix(uLight, uLight * vec3(0.1, 0.09, 0.07), dark);
  finalColor = vec4(color, 1.0) * alpha * vSeen;
}
`;

const createHomes = (families: number): number[][] =>
  Array.from({ length: families }, (_, i) => {
    const x = (i + 0.2 + Math.random() * 0.6) / families;
    const near = randomIn(NEAR);
    const count = Math.round(randomIn(FAMILY_SIZE));
    return Array.from({ length: count }, () => [
      x + (Math.random() - 0.5) * 2 * FAMILY_REACH,
      near + (Math.random() - 0.5) * 2 * FAMILY_REACH,
      Math.random(),
      Math.random(),
    ]);
  }).flat();

/** How many of them are out, 0–1. */
export const getStriderShare = (hour: number, weather: WeatherType): number =>
  smoothstep(DAY.comes, DAY.all, hour) *
  (1 - smoothstep(DAY.leaves, DAY.gone, hour)) *
  WEATHER[weather];

/** Water striders: they run over still water while the sun is high. */
export class StridersEffect {
  private readonly mesh: EffectMeshType;
  private readonly uniforms = new UniformGroup({
    uScene: uniform.vec4(),
    uLook: uniform.vec2(),
    uLight: uniform.vec3(),
  });
  private time = Math.random() * 500;
  private share: number | null = null;
  private screen = { width: 1, height: 1, shoreY: 1 };

  constructor(parent: Container, width: number, quiet: UniformGroup) {
    this.mesh = createEffectMesh(
      'striders',
      createQuads({
        aHome: createHomes(isMobile(width) ? FAMILIES_ON_PHONE : FAMILIES),
      }),
      { vertex, fragment },
      { uniforms: this.uniforms, quiet },
    );
    parent.addChild(this.mesh);
  }

  resize(width: number, height: number, shoreY: number): void {
    this.screen = { width, height, shoreY };
  }

  update(
    dt: number,
    hour: number,
    weather: WeatherType,
    light: [number, number, number],
  ): void {
    const target = getStriderShare(hour, weather);
    this.share ??= target;
    this.share +=
      (target - this.share) * (1 - Math.pow(1 - CHANGE_PER_SEC, dt));
    this.time += dt;
    this.mesh.visible = this.share > 0.01;
    const { width, height, shoreY } = this.screen;
    const { uScene, uLook, uLight } = this.uniforms.uniforms;
    uScene.set([width, height, this.time, shoreY]);
    uLook.set([this.share, getRenderScale(width)]);
    uLight.set(light);
  }

  destroy(): void {
    destroyEffectMesh(this.mesh);
  }
}
