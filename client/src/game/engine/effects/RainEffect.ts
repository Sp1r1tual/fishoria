import { UniformGroup, type Container } from 'pixi.js';

import { randomIn } from '@/game/utils/random';
import { isMobile } from '@/game/utils/ScreenUtils';

import {
  createEffectMesh,
  createQuads,
  destroyEffectMesh,
  QUAD_VERTEX,
  toLight,
  uniform,
  type EffectMeshType,
} from '../rendering/effect-mesh';
import { QUIET_PLACE } from './quiet-place';

const DROPS = { small: 280, big: 620 };
/** These fall right before the eyes, nearer than any water that is seen. */
const NEAREST = { share: 0.14, distance: [1.25, 1.9] } as const;
const REFERENCE_HEIGHT = 760;

/** Rain comes and goes in so many seconds. */
const CHANGE_SEC = 7;
/** The drops start again here all at once: nobody can tell one from another. */
const TIME_WRAP = 900;

/** A drop is a streak in the air, then a ring and a tiny splash on the water. */
const PARTS = [0, 1, 2];

/**
 * All of the movement is counted here: the processor only tells the time.
 * Every drop has its own distance and falls to it at a new place each time.
 */
const vertex = `
${QUAD_VERTEX}
${QUIET_PLACE}
in vec4 aSeed; // distance, order of coming, place, moment
in float aPart;
out vec2 vPoint;
out float vPart;
out float vAge;
out float vAlpha;
out float vOwn;

uniform vec4 uWater; // top, height, width, scale of the screen
uniform vec3 uRain;  // time, amount, wind
uniform float uBank[17]; // the near shore: no rings on stones and grass

void main(void) {
  float near = aSeed.x;
  float scale = uWater.w;
  float speed = mix(560.0, 1500.0, near) * scale;
  float bottom = uWater.x + uWater.y * near;
  float fall = (bottom + 60.0 * scale) / speed;
  float life = mix(0.45, 1.05, min(near, 1.0));

  float turn = uRain.x / (fall + life) + aSeed.w;
  float cycle = floor(turn);
  float age = fract(turn) * (fall + life);
  float x = hash(aSeed.z * 91.7 + cycle * 0.731) * uWater.z * 1.2 - uWater.z * 0.1;
  float y = bottom +
    (hash(aSeed.z * 37.1 + cycle * 0.317) - 0.5) * uWater.y * 0.06 * (0.3 + near);
  vec2 hit = vec2(x, max(y, uWater.x + 2.0));

  float along = clamp(hit.x / uWater.z, 0.0, 1.0) * 16.0;
  int left = int(min(along, 15.0));
  float bank = mix(uBank[left], uBank[left + 1], along - float(left));
  bool isOnWater = hit.y < bank * (uWater.x + uWater.y) || bank > 0.999;

  float after = (age - fall) / life;
  vec2 place = hit;
  bool isSeen = aSeed.y < uRain.y;
  vAge = 0.0;
  vOwn = hash(aSeed.z * 53.9 + cycle * 0.113);

  if (aPart < 0.5) {
    isSeen = isSeen && after < 0.0;
    vec2 way = normalize(vec2(uRain.z, 1.0));
    vec2 head = hit - way * (fall - age) * speed;
    // The nearest ones are out of focus.
    float blur = smoothstep(1.0, 1.9, near);
    float size = mix(0.55, 1.1, near) * scale * (1.0 + blur);
    place = head - way * speed * 0.034 * (0.5 - aCorner.y * 0.5) +
      vec2(way.y, -way.x) * aCorner.x * size;
    // It rains in waves.
    float gust = 0.72 + 0.28 * sin(x * 0.007 / scale + uRain.x * 0.8);
    vAlpha = mix(0.24, 0.42, near) * gust * (1.0 - 0.62 * blur);
  } else if (aPart < 1.5) {
    isSeen = isSeen && after > 0.0 && isOnWater;
    float radius = mix(3.0, 24.0, near) * scale * (0.15 + 0.85 * sqrt(after));
    place = hit + aCorner * radius * vec2(1.0, 0.32 + 0.15 * near);
    vAge = after;
    vAlpha = (1.0 - after) * (1.0 - after) * mix(0.4, 0.62, near) *
      mix(0.2, 1.0, getAway(hit));
  } else {
    vAge = after * life / (0.16 + 0.12 * vOwn);
    isSeen = isSeen && after > 0.0 && vAge < 1.0 && near > 0.12 && isOnWater;
    float height = mix(5.0, 20.0, near) * scale * (0.45 + 0.75 * vOwn);
    place = hit + vec2(aCorner.x * 0.36, aCorner.y * 0.5 - 0.5) * height;
    vAlpha = 0.55 * getAway(hit);
  }

  vPoint = aCorner;
  vPart = aPart;
  gl_Position = isSeen ? toScreen(place) : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in float vPart;
in float vAge;
in float vAlpha;
in float vOwn;
out vec4 finalColor;
uniform vec3 uLight;

void main(void) {
  vec3 color = uLight;
  float alpha;
  if (vPart < 0.5) {
    alpha = (1.0 - vPoint.x * vPoint.x) *
      smoothstep(-1.0, 0.7, vPoint.y) * (1.0 - smoothstep(0.9, 1.0, vPoint.y));
  } else if (vPart < 1.5) {
    float away = length(vPoint);
    float crest = (away - 0.86) * 12.0;
    float second = (away - 0.56) * 12.0;
    alpha = exp(-crest * crest) + 0.45 * exp(-second * second);
    // The far side of a ring mirrors the sky, the near one shows the depth.
    float side = vPoint.y / max(away, 0.01);
    color = mix(uLight, uLight * 0.12, smoothstep(-0.2, 0.6, side));
    alpha *= 0.35 + 0.65 * abs(side);
  } else {
    // The water jumps up behind the drop: a thin jet with a bead over it.
    float top = 0.95 - 6.4 * vAge * (1.0 - vAge);
    float lean = (vOwn - 0.5) * 1.1 * (1.0 - vPoint.y);
    float along = clamp((vPoint.y - top) / (1.0 - top), 0.0, 1.0);
    float wide = 0.07 + 0.3 * along * along;
    float jet = 1.0 - smoothstep(0.4, 1.0, abs(vPoint.x - lean * 0.5) / wide);
    vec2 bead = (vPoint - vec2(lean * 0.6, top - 0.16)) / vec2(0.2, 0.08);
    alpha = jet * smoothstep(top - 0.02, top + 0.1, vPoint.y) *
      (0.85 - 0.5 * vAge) + exp(-dot(bead, bead)) * step(0.2, vAge);
  }
  finalColor = vec4(color, 1.0) * min(alpha, 1.0) * vAlpha;
}
`;

const createDrops = (count: number) =>
  Array.from({ length: count }, (_, i) => [
    i < count * NEAREST.share
      ? randomIn(NEAREST.distance)
      : Math.pow(Math.random(), 1.25),
    Math.random(),
    Math.random(),
    Math.random(),
  ]);

export class RainEffect {
  private readonly mesh: EffectMeshType;
  private readonly scale: number;
  private readonly uniforms = new UniformGroup({
    uWater: uniform.vec4(),
    uRain: uniform.vec3(),
    uBank: { value: new Float32Array(17), type: 'f32' as const, size: 17 },
    uLight: uniform.vec3(),
  });
  private time = Math.random() * TIME_WRAP;
  private amount: number | null = null;

  /** `scale` is for a canvas that is shown smaller than it is. */
  constructor(
    parent: Container,
    width: number,
    scale: number,
    nearBank: number[],
    quiet: UniformGroup,
  ) {
    this.uniforms.uniforms.uBank.set(nearBank);
    this.scale = scale;
    const drops = createDrops(isMobile(width) ? DROPS.small : DROPS.big);
    this.mesh = createEffectMesh(
      'rain',
      createQuads({
        aSeed: drops.flatMap((drop) => PARTS.map(() => drop)),
        aPart: drops.flatMap(() => PARTS.map((part) => [part])),
      }),
      { vertex, fragment },
      { uniforms: this.uniforms, quiet },
    );
    this.mesh.visible = false;
    parent.addChild(this.mesh);
  }

  resize(width: number, height: number, waterTop: number): void {
    const scale =
      Math.max(0.55, Math.min(1.5, height / REFERENCE_HEIGHT)) * this.scale;
    this.uniforms.uniforms.uWater.set([
      waterTop,
      height - waterTop,
      width,
      scale,
    ]);
  }

  update(dt: number, isRaining: boolean, light: number): void {
    const target = isRaining ? 1 : 0;
    // The scene opens in the middle of the rain, not at its beginning.
    this.amount ??= target;
    const step = dt / CHANGE_SEC;
    this.amount += Math.max(-step, Math.min(step, target - this.amount));
    this.mesh.visible = this.amount > 0;
    if (!this.mesh.visible) return;

    this.time = (this.time + dt) % TIME_WRAP;
    const wind =
      -0.11 + 0.05 * Math.sin(this.time * 0.37) + 0.03 * Math.sin(this.time);
    const { uRain, uLight } = this.uniforms.uniforms;
    uRain.set([this.time, this.amount, wind]);
    uLight.set(toLight(light));
  }

  destroy(): void {
    destroyEffectMesh(this.mesh);
  }
}
