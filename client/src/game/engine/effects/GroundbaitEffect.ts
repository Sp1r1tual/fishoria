import { UniformGroup, type Container } from 'pixi.js';

import type { GroundbaitTypeType } from '@/common/types';

import { randomIn } from '@/game/utils/random';
import { getRenderScale } from '@/game/utils/ScreenUtils';

import {
  createEffectMesh,
  createQuads,
  destroyEffectMesh,
  QUAD_VERTEX,
  toLight,
  uniform,
  updateQuads,
  writeQuad,
  type EffectMeshType,
} from '../rendering/effect-mesh';
import { createRippleTexture } from '../rendering/ripple-texture';

type LandingHandlerType = (
  x: number,
  y: number,
  power: number,
  scale: number,
) => void;

interface ILanding {
  moment: number;
  x: number;
  y: number;
  power: number;
  scale: number;
}

const BALLS = 6;
/** What is lost on the way and what is left on the water, for every ball. */
const CRUMBS = 16;
const FLAKES = 9;
const PIECES = BALLS * (1 + CRUMBS + FLAKES);
/** The order is known to the shader. */
const KINDS = { ball: 0, crumb: 1, flake: 2 };

const THROW_PAUSE_SEC = [0.1, 0.34] as const;
const FLIGHT_SEC = [0.82, 1.08] as const;
/** Where they come down, in shares of the screen. */
const LANDING = { side: 0.13, from: 0.68, to: 0.86 };
const ARC = [0.3, 0.44] as const;
/** Half of its size at the hand, px; it gets smaller on the way. */
const BALL_SIZE = [11, 17] as const;
const FAR_SCALE = 0.42;
const GRAVITY = 760;
const FLAKE_SEC = 7;
const CLOUD = { sec: 13, size: [64, 96] } as const;
const MIRROR_STRENGTH = 1.5;

const COLORS: Record<GroundbaitTypeType, number> = {
  none: 0x8a6a4c,
  vanillin: 0xb08a5a,
  peas: 0x8f8646,
  dried_blood: 0x6e3a2c,
};

/** The way of a ball is known from the throw to the water. */
const WAY = `
uniform float uTime;
in vec4 aPath;   // from the hand to the water
in vec4 aFlight; // moment, seconds of the flight, height of the arc, size
in vec4 aOwn;    // kind, three chances

vec2 fly(float share) {
  return mix(aPath.xy, aPath.zw, share) -
    vec2(0.0, aFlight.z * 4.0 * share * (1.0 - share));
}
`;

const vertex = `
${QUAD_VERTEX}
${WAY}
out vec2 vPoint;
out vec4 vPiece; // kind, chance, turn, how blurred it is
out float vSeen;
uniform float uMirror; // 1 for the reflection in the water
uniform float uScale;

void main(void) {
  float sec = uTime - aFlight.x;
  float share = sec / aFlight.y;
  float kind = aOwn.x;
  float size = aFlight.w;
  vec2 place;
  vec2 speed = vec2(0.0);
  float ground;
  float stretch = 1.0;
  bool isSeen = sec > 0.0;
  vSeen = 1.0;

  if (kind < 1.5) {
    // A crumb flies with the ball until it falls off.
    float torn = kind < 0.5 ? 1.0 : 0.04 + 0.9 * aOwn.y;
    float along = min(share, torn);
    float free = max(share - torn, 0.0) * aFlight.y;
    speed = (fly(along + 0.01) - fly(along)) / (0.01 * aFlight.y);
    place = fly(along);
    if (kind > 0.5) {
      isSeen = isSeen && share > torn;
      place += speed * free * (0.82 - 0.2 * aOwn.z) +
        vec2(aOwn.z - 0.5, aOwn.w - 0.6) * 70.0 * uScale * free +
        vec2(0.0, ${GRAVITY / 2}.0 * uScale * free * free);
      speed += vec2(0.0, ${GRAVITY}.0 * uScale * free);
    }
    ground = mix(aPath.y, aPath.w, clamp(share, 0.0, 1.0));
    isSeen = isSeen && share < (kind < 0.5 ? 1.0 : 1.25) && place.y < ground + 2.0;
    float far = sqrt(clamp(share, 0.0, 1.0));
    size *= mix(1.0, ${FAR_SCALE}, far);
    // Close to the eyes it is fast and out of focus.
    vPiece.w = kind < 0.5 ? 0.5 * (1.0 - smoothstep(0.0, 0.3, share)) : 0.4;
    stretch = 1.0 + min(length(speed) * (kind < 0.5 ? 0.00022 : 0.0009), 1.4);
  } else {
    // Flakes float where the ball has fallen, and get wet one by one.
    float age = (sec - aFlight.y) / (${FLAKE_SEC}.0 * (0.45 + 0.55 * aOwn.y));
    float turn = aOwn.z * 6.2832;
    float reach = (0.15 + 0.85 * aOwn.w) * (0.3 + 0.7 * (1.0 - exp(-age * 9.0)) + 0.35 * age);
    place = aPath.zw + vec2(cos(turn), sin(turn) * 0.36) * reach * 34.0 * uScale;
    place.y += sin(uTime * 1.7 + turn) * 0.5;
    ground = place.y;
    isSeen = age > 0.0 && age < 1.0 && uMirror < 0.5;
    vSeen = 1.0 - smoothstep(0.6, 1.0, age);
    vPiece.w = 0.3;
  }

  vec2 way = normalize(speed + vec2(0.001, 0.0));
  vec2 corner = kind < 1.5
    ? way * aCorner.x * stretch + vec2(-way.y, way.x) * aCorner.y
    : aCorner * vec2(1.0, 0.5);
  place += corner * size;
  if (uMirror > 0.5) place.y = 2.0 * ground - place.y;

  vPoint = kind < 1.5
    ? (way * aCorner.x + vec2(-way.y, way.x) * aCorner.y)
    : aCorner;
  vPiece.x = kind;
  vPiece.y = aOwn.z;
  vPiece.z = sec * (aOwn.w - 0.5) * 11.0;
  gl_Position = isSeen ? toScreen(place) : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in vec4 vPiece;
in float vSeen;
out vec4 finalColor;
uniform sampler2D uRipples;
uniform vec3 uLight;
uniform vec3 uColor;
uniform float uStrength;

void main(void) {
  float own = vPiece.y;
  float cosine = cos(vPiece.z);
  float sine = sin(vPiece.z);
  // The lump turns, the light does not.
  vec2 skin = vec2(
    vPoint.x * cosine - vPoint.y * sine, vPoint.x * sine + vPoint.y * cosine);
  float away = length(vPoint);
  vec4 lumps = texture(uRipples, skin * 0.11 + own);
  vec4 grain = texture(uRipples, skin * 0.42 + own * 3.0);

  float edge = 0.8 + (lumps.a - 0.5) * 0.75 + (grain.a - 0.5) * 0.22;
  float soft = 0.1 + 0.55 * vPiece.w;
  float alpha = 1.0 - smoothstep(edge - soft, edge + soft * 0.35, away);
  alpha *= 1.0 - smoothstep(0.86, 1.0, away);

  float light = 0.62 + 0.5 * dot(vPoint, vec2(-0.45, -0.72)) +
    (lumps.x - 0.5) * 0.7 + (grain.y - 0.5) * 0.9;
  vec3 color = uColor * clamp(light, 0.22, 1.35);
  // Bran and seeds in the mix.
  color = mix(color, vec3(0.9, 0.8, 0.6) * light, smoothstep(0.66, 0.8, grain.b) * 0.7);
  finalColor = vec4(color * uLight, 1.0) * alpha * vSeen * uStrength;
}
`;

const cloudVertex = `
${QUAD_VERTEX}
${WAY}
out vec2 vPoint;
out float vAge;
out float vOwn;
uniform float uScale;

void main(void) {
  float age = (uTime - aFlight.x - aFlight.y) / ${CLOUD.sec}.0;
  // It sinks and is carried away a little.
  vec2 place = aPath.zw + vec2((aOwn.z - 0.5) * 26.0, 10.0) * age * uScale;
  vPoint = aCorner;
  vAge = age;
  vOwn = aOwn.y;
  gl_Position = age > 0.0 && age < 1.0
    ? toScreen(place + aCorner * vec2(1.0, 0.42) * aFlight.w)
    : HIDDEN;
}
`;

const cloudFragment = `
in vec2 vPoint;
in float vAge;
in float vOwn;
out vec4 finalColor;
uniform sampler2D uRipples;
uniform vec3 uLight;
uniform vec3 uColor;

void main(void) {
  // It grows out of the middle in puffs, and every puff grows itself.
  float grown = 0.2 + 0.8 * (1.0 - exp(-vAge * 5.0));
  vec2 place = vPoint / grown;
  vec4 puffs = texture(uRipples, place * 0.16 + vOwn);
  vec4 wisps = texture(uRipples, place * 0.37 + vOwn * 3.0 + vAge * 0.12);
  float away = length(place) + (puffs.a - 0.5) * 1.5 + (wisps.a - 0.5) * 0.6;
  float thick = 1.0 - smoothstep(0.05, 0.95, away);
  thick *= 1.0 - smoothstep(0.75, 1.0, length(vPoint));
  float alpha = thick * (0.55 + 0.5 * wisps.a) *
    smoothstep(0.0, 0.03, vAge) * (1.0 - smoothstep(0.25, 1.0, vAge)) * 0.7;
  vec3 color = uColor * (0.62 + 0.5 * puffs.a) * uLight;
  finalColor = vec4(color, 1.0) * clamp(alpha, 0.0, 1.0);
}
`;

const createPieces = (count: number) =>
  createQuads(
    Object.fromEntries(
      ['aPath', 'aFlight', 'aOwn'].map((name) => [
        name,
        // Nothing is in the air before the first throw.
        Array.from({ length: count }, () =>
          name === 'aFlight' ? [1e6, 1, 0, 0] : [0, 0, 0, 0],
        ),
      ]),
    ),
  );

/** Balls of groundbait: they crumble on the way and cloud the water. */
export class GroundbaitEffect {
  private readonly pieces = createPieces(PIECES);
  private readonly clouds = createPieces(BALLS);
  private readonly ripples = createRippleTexture();
  /** In the air, their reflections and the clouds under the water. */
  private readonly uniforms = [0, 1, 0].map((mirror) => {
    const group = new UniformGroup({
      uTime: uniform.float(),
      uMirror: uniform.float(),
      uStrength: uniform.float(),
      uScale: uniform.float(),
      uLight: uniform.vec3(),
      uColor: uniform.vec3(),
    });
    group.uniforms.uMirror = mirror;
    group.uniforms.uStrength = 1;
    return group;
  });
  private readonly meshes: EffectMeshType[];
  private readonly onLanding: LandingHandlerType;
  private landings: ILanding[] = [];
  private time = 0;
  private end = 0;

  constructor(
    parent: Container,
    water: { reflections: Container; underwater: Container },
    onLanding: LandingHandlerType,
  ) {
    this.onLanding = onLanding;
    const { reflections, underwater } = water;
    this.uniforms[1].uniforms.uStrength = Math.min(
      1,
      reflections.alpha * MIRROR_STRENGTH,
    );
    const resources = (i: number) => ({
      uRipples: this.ripples.source,
      uniforms: this.uniforms[i],
    });
    const shaders = { vertex, fragment };
    this.meshes = [
      createEffectMesh('groundbait', this.pieces, shaders, resources(0)),
      createEffectMesh('groundbait', this.pieces, shaders, resources(1)),
      createEffectMesh(
        'groundbait-cloud',
        this.clouds,
        { vertex: cloudVertex, fragment: cloudFragment },
        resources(2),
      ),
    ];
    [parent, reflections, underwater].forEach((layer, i) => {
      this.meshes[i].visible = false;
      layer.addChild(this.meshes[i]);
    });
  }

  spawn(W: number, H: number, kind: GroundbaitTypeType): void {
    const scale = getRenderScale(W);
    this.time = 0;
    this.landings = [];
    let moment = 0;
    let next = 0;
    // All of them go to one place, but no hand is that exact.
    const aim = 0.5 + (Math.random() - 0.5) * 0.12;

    for (let i = 0; i < BALLS; i++) {
      const flight = randomIn(FLIGHT_SEC);
      const size = randomIn(BALL_SIZE) * scale;
      const x = W * (aim + (Math.random() - 0.5) * 2 * LANDING.side);
      const y = H * randomIn([LANDING.from, LANDING.to]);
      const path = [
        W / 2 + (Math.random() - 0.5) * 90 * scale,
        H + 40 * scale,
        x,
        y,
      ];
      const arc = H * randomIn(ARC);
      const add = (piece: keyof typeof KINDS, half: number) =>
        writeQuad(this.pieces, next++, {
          aPath: path,
          aFlight: [moment, flight, arc, half],
          aOwn: [KINDS[piece], Math.random(), Math.random(), Math.random()],
        });

      add('ball', size);
      for (let k = 0; k < CRUMBS; k++) {
        add('crumb', (0.9 + Math.pow(Math.random(), 2) * 2.6) * scale);
      }
      for (let k = 0; k < FLAKES; k++) {
        add('flake', (1.1 + Math.random() * 1.4) * scale);
      }
      writeQuad(this.clouds, i, {
        aPath: path,
        aFlight: [moment, flight, arc, randomIn(CLOUD.size) * scale],
        aOwn: [0, Math.random(), Math.random(), Math.random()],
      });
      this.landings.push({
        moment: moment + flight,
        x,
        y,
        power: size / (BALL_SIZE[1] * scale),
        scale,
      });
      moment += randomIn(THROW_PAUSE_SEC);
    }
    this.end = moment + FLIGHT_SEC[1] + CLOUD.sec;
    for (const geometry of [this.pieces, this.clouds]) {
      updateQuads(geometry, 'aPath', 'aFlight', 'aOwn');
    }
    for (const { uniforms } of this.uniforms) {
      uniforms.uScale = scale;
      uniforms.uColor.set(toLight(COLORS[kind]));
    }
    for (const mesh of this.meshes) mesh.visible = true;
  }

  update(dt: number, light: number): void {
    if (!this.meshes[0].visible) return;
    this.time += dt;
    for (const { moment, x, y, power, scale } of this.landings) {
      if (moment <= this.time) this.onLanding(x, y, power, scale);
    }
    this.landings = this.landings.filter(({ moment }) => moment > this.time);

    for (const mesh of this.meshes) mesh.visible = this.time < this.end;
    for (const { uniforms } of this.uniforms) {
      uniforms.uTime = this.time;
      uniforms.uLight.set(toLight(light));
    }
  }

  destroy(): void {
    const [air, mirror, cloud] = this.meshes;
    // The balls and their reflections are one geometry.
    const { shader } = mirror;
    mirror.destroy();
    shader?.destroy();
    destroyEffectMesh(air);
    destroyEffectMesh(cloud);
    this.ripples.destroy(true);
  }
}
