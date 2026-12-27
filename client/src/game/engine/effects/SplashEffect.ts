import { UniformGroup, type Container } from 'pixi.js';

import { randomIn } from '@/game/utils/random';

import {
  createEffectMesh,
  createQuads,
  QUAD_VERTEX,
  toLight,
  uniform,
  updateQuads,
  writeQuad,
  type EffectMeshType,
} from '../rendering/effect-mesh';
import { createRippleTexture } from '../rendering/ripple-texture';

type DropHandlerType = (x: number, y: number, strength: number) => void;

/** A plop is made by a heavy thing that falls straight down. */
type SplashKindType = 'splash' | 'plop';

interface ILanding {
  moment: number;
  x: number;
  y: number;
}

/** The order is known to the shader. */
const KINDS = { drop: 0, spray: 1, jet: 2, mist: 3, foam: 4 };

interface IPiece {
  kind: keyof typeof KINDS;
  x: number;
  y: number;
  /** For a spray it is half of its width and its height. */
  vx?: number;
  vy?: number;
  delay?: number;
  life: number;
  size?: number;
  scale: number;
  /** Where it leans, from -1 to 1. */
  lean?: number;
}

const MAX_PIECES = 320;
const GRAVITY = 760;
const RING_CHANCE = 0.22;
const MIRROR_STRENGTH = 1.7;

const SPRAY_MIN_POWER = 0.12;
const MIST_MIN_POWER = 0.45;
const FOAM_MIN_POWER = 0.2;

/** One behind another: each is lower, wider and later than the one before. */
const SPRAYS = [
  { height: 1, width: 0.85, delay: 0, minPower: 0 },
  { height: 0.72, width: 1.15, delay: 0.03, minPower: 0 },
  { height: 0.42, width: 1.4, delay: 0.06, minPower: 0.3 },
];
const SHAPES = {
  splash: { height: [0.7, 1.25], width: [0.65, 1.15], jet: 0.35, mist: 4 },
  plop: { height: [0.45, 0.75], width: [0.5, 0.75], jet: 0.95, mist: 0 },
} as const;

/** All of the movement is counted here, from the moment of the splash. */
const vertex = `
${QUAD_VERTEX}
in vec4 aBorn; // place, moment, kind
in vec4 aMove; // speed, life, size
in vec4 aOwn;  // chance, scale, lean
out vec2 vPoint;
out vec4 vPiece; // kind, age, chance, lean
out float vSlim;

uniform float uTime;
uniform float uMirror; // 1 for the reflection in the water

void main(void) {
  float sec = uTime - aBorn.z;
  float age = sec / aMove.z;
  float kind = aBorn.w;
  float size = aMove.w;
  float scale = aOwn.y;
  vec2 place = aBorn.xy;
  vSlim = 1.0;

  if (kind < 0.5) {
    vec2 speed = aMove.xy + vec2(0.0, ${GRAVITY}.0 * scale * sec);
    vec2 middle = place + (aMove.xy + speed) * 0.5 * sec;
    float fast = length(speed);
    vec2 way = speed / max(fast, 0.001);
    // A flying drop is seen as a streak, the thinner the faster it is.
    float reach = size + fast * 0.011;
    float slim = size * (0.62 + 0.38 * size / reach);
    place = middle + way * aCorner.y * reach +
      vec2(way.y, -way.x) * aCorner.x * slim;
    vSlim = 0.55 + 0.45 * size / reach;
  } else if (kind < 1.5) {
    // A little under the foot, too: the water rises there.
    float up = 0.5 - 0.5 * aCorner.y;
    place += vec2(
      aCorner.x * aMove.x + aOwn.z * up * aMove.y * 0.5,
      aMove.y * (0.1 - 1.1 * up));
    vSlim = aMove.x / aMove.y;
  } else if (kind < 2.5) {
    float height = aMove.y * 4.0 * age * (1.0 - age);
    float up = 0.5 - 0.5 * aCorner.y;
    place += vec2(aCorner.x * size + aOwn.z * up * height * 0.35, -up * height);
  } else if (kind < 3.5) {
    place += aMove.xy * sec * (1.0 - 0.4 * age) +
      aCorner * size * (0.45 + 0.9 * sqrt(age));
  } else {
    place += aCorner * vec2(1.0, 0.36) * size * (0.35 + 0.65 * sqrt(age));
  }
  if (uMirror > 0.5) place.y = 2.0 * aBorn.y - place.y;

  vPoint = aCorner;
  vPiece = vec4(kind, age, aOwn.x, aOwn.z);
  bool isSeen = age > 0.0 && age < 1.0 && (uMirror < 0.5 || kind < 2.6);
  gl_Position = isSeen ? toScreen(place) : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in vec4 vPiece;
in float vSlim;
out vec4 finalColor;
uniform sampler2D uRipples;
uniform vec3 uLight;
uniform vec3 uSeaGlow;
uniform float uStrength;

// Water that is thrown up fanwise: tongues of their own height, torn into
// threads and holes on the way, and heavy at the foot.
vec2 spray(float age, float own, float lean) {
  float up = 0.55 - 0.55 * vPoint.y - 0.1;
  vec2 way = vec2(vPoint.x * vSlim, up + 0.3);
  float turn = atan(way.x, way.y);
  float away = max(length(way) - 0.3, 0.0);

  float wide = texture(uRipples, vec2(turn * 0.1 + own, own * 5.3)).a - 0.5;
  float thin = texture(uRipples, vec2(turn * 0.34 + own * 3.0, own * 2.1)).a - 0.5;
  float reach = clamp(0.5 + wide * 1.5 + thin * 1.7 + lean * turn * 0.3, 0.08, 0.96) *
    (1.0 - 0.3 * smoothstep(0.7, 1.4, abs(turn)));
  // Up at once, slower at the top, and down.
  float front = reach * min(1.0, 3.4 * age * (1.45 - age) + 0.04);
  float along = away / front;

  // The threads run from the foot and lag behind the front.
  vec4 grain = texture(uRipples, vec2(
    turn * 0.7 + own * 7.0, along * 0.13 - age * 0.12 + own));
  vec4 specks = texture(uRipples, vec2(
    turn * 0.95 + own * 11.0, away * 0.8 - age * 0.5 + own * 3.0));
  float threads = smoothstep(0.4, 0.78, grain.a + (specks.b - 0.5) * 0.7);

  // A clear film at the foot goes over into threads, and threads into drops.
  float broken = smoothstep(0.25, 0.85, along + age * 0.45);
  // The ripples of the texture lie flat, and drops fall: it is turned.
  vec4 fine = texture(uRipples, vec2(
    up - age * 0.3, vPoint.x * vSlim * 1.2) * 0.8 + own * 5.0);
  float drops = smoothstep(0.6, 0.74, fine.b + (fine.a - 0.5) * 0.35);
  float water = mix(0.14 + 0.6 * threads, threads * 0.38 + drops * 0.6, broken);

  float body = 1.0 - smoothstep(0.55, 1.05, along + (grain.a - 0.5) * 0.9);
  float whole = smoothstep(
    age * 1.35 - 0.32, age * 1.35 + 0.08,
    specks.a * 0.75 + grain.a * 0.4 + (1.0 - along) * 0.2);
  float sides = 1.0 - smoothstep(0.45, 1.0, abs(vPoint.x));
  float foot = smoothstep(-0.1, 0.05, up);
  float left = 1.0 - smoothstep(0.5, 1.0, age);
  return vec2(
    body * whole * water * sides * foot * left,
    0.82 + 0.26 * max(threads, drops));
}

void main(void) {
  float kind = vPiece.x;
  float age = vPiece.y;
  float own = vPiece.z;
  float left = 1.0 - age;
  float alpha;
  float white = 1.0;
  if (kind < 0.5) {
    float away = dot(vPoint, vPoint);
    alpha = (1.0 - smoothstep(0.1, 1.0, away)) * 0.9 * vSlim *
      (1.0 - smoothstep(0.88, 1.0, age));
    // A drop is a lens: its lower half is darker than the upper one.
    white = 1.0 - 0.3 * smoothstep(-0.2, 0.7, vPoint.y);
  } else if (kind < 1.5) {
    vec2 water = spray(age, own, vPiece.w);
    alpha = water.x;
    white = water.y;
  } else if (kind < 2.5) {
    // A low cone of water that thins out to its top and tears there.
    float up = 0.5 - 0.5 * vPoint.y;
    vec4 water = texture(uRipples, vec2(vPoint.x * 0.03 + own, up * 0.16 - age * 0.1 + own));
    float bent = vPoint.x + (water.a - 0.5) * 0.5 * up;
    float wide = 0.1 + 0.16 * (1.0 - up) + 0.6 * pow(1.0 - up, 5.0);
    float torn = smoothstep(0.0, 0.16, water.b * 0.5 + 0.75 - up * (0.62 + 0.5 * age));
    alpha = (1.0 - smoothstep(0.25, 1.0, abs(bent) / wide)) * torn *
      smoothstep(0.0, 0.14, up) * (0.22 + 0.42 * left) *
      mix(0.45, 1.0, smoothstep(0.35, 0.65, water.a + (water.b - 0.5) * 0.6));
    white = 0.8 + 0.25 * smoothstep(0.3, -0.5, bent / wide);
  } else if (kind < 3.5) {
    // Fine dust of water: it gathers out of the spray and has no edge.
    float grain = texture(uRipples, vPoint * 0.16 + own).a;
    float away = length(vPoint);
    alpha = (1.0 - smoothstep(0.0, 0.95, away)) *
      smoothstep(0.2, 0.75, grain + 0.15 - away * 0.25) *
      smoothstep(0.0, 0.3, age) * 0.26 * left * left;
  } else {
    // Foam: a lace that is torn into flakes and melts.
    vec4 lace = texture(uRipples, vec2(vPoint.x, vPoint.y * 0.6) * 0.2 + own);
    vec4 shape = texture(uRipples, vPoint * 0.09 + own * 3.0);
    float away = length(vPoint) + (shape.a - 0.5) * 1.5;
    // The fine waves make the holes: the soft ones alone give a solid patch.
    float hole = lace.b * 0.95 + (lace.a - 0.5) * 0.25;
    float need = 0.47 + age * 0.22 + away * 0.12;
    alpha = smoothstep(need, need + 0.16, hole) *
      (1.0 - smoothstep(0.5, 0.95, away)) *
      (1.0 - smoothstep(0.8, 1.0, length(vPoint))) * 0.7 * left;
  }
  finalColor = vec4(uLight * white + uSeaGlow, 1.0) * clamp(alpha, 0.0, 1.0) * uStrength;
}
`;

const EMPTY_PIECE = {
  aBorn: [0, 0, 0, 0],
  aMove: [0, 0, 0, 0],
  aOwn: [0, 0, 0, 0],
};

/**
 * Water in the air. The processor writes a splash down once, when it happens;
 * the rest is done by the video card.
 */
export class SplashEffect {
  private readonly meshes: EffectMeshType[];
  private readonly geometry = createQuads(
    Object.fromEntries(
      Object.entries(EMPTY_PIECE).map(([name, row]) => [
        name,
        Array.from({ length: MAX_PIECES }, () => row),
      ]),
    ),
  );
  private readonly ripples = createRippleTexture();
  private readonly uniforms = [0, 1].map((mirror) => {
    const group = new UniformGroup({
      uTime: uniform.float(),
      uMirror: uniform.float(),
      uStrength: uniform.float(),
      uLight: uniform.vec3(),
      uSeaGlow: uniform.vec3(),
    });
    group.uniforms.uMirror = mirror;
    return group;
  });
  private readonly onDrop: DropHandlerType;
  private landings: ILanding[] = [];
  private next = 0;
  private time = 0;
  /** The moment when the last piece is gone. */
  private end = 0;

  constructor(parent: Container, water: Container, onDrop: DropHandlerType) {
    this.onDrop = onDrop;
    this.meshes = [parent, water].map((layer, i) => {
      const mesh = createEffectMesh(
        'splash',
        this.geometry,
        { vertex, fragment },
        { uRipples: this.ripples.source, uniforms: this.uniforms[i] },
      );
      mesh.visible = false;
      // Shaders of our own know nothing of the opacity of a layer.
      this.uniforms[i].uniforms.uStrength = i
        ? Math.min(1, layer.alpha * MIRROR_STRENGTH)
        : 1;
      layer.addChild(mesh);
      return mesh;
    });
  }

  private get isSeen(): boolean {
    return this.meshes[0].visible;
  }

  private setSeen(isSeen: boolean): void {
    for (const mesh of this.meshes) mesh.visible = isSeen;
  }

  spawn(
    x: number,
    y: number,
    power: number,
    scale: number,
    kind: SplashKindType = 'splash',
  ): void {
    if (!this.isSeen) this.time = 0;
    // Nothing falls into the water twice in the same way.
    const lean = (Math.random() * 2 - 1) * (kind === 'plop' ? 0.35 : 1);
    this.addFoam(x, y, power, scale);
    this.addSprays({ x, y, power, scale, lean }, SHAPES[kind]);
    this.addDrops(x, y, power, scale, lean);
    updateQuads(this.geometry, 'aBorn', 'aMove', 'aOwn');
    this.setSeen(true);
  }

  /** One drop falls from a place over the water. */
  drip(x: number, y: number, fall: number, scale: number): void {
    if (!this.isSeen) this.time = 0;
    const gravity = GRAVITY * scale;
    const life = Math.sqrt((2 * Math.max(1, fall)) / gravity);
    const vx = (Math.random() - 0.5) * 16 * scale;
    this.add({
      kind: 'drop',
      x,
      y,
      vx,
      life,
      size: (0.6 + Math.random() * 0.6) * scale,
      scale,
    });
    this.landings.push({
      moment: this.time + life,
      x: x + vx * life,
      y: y + fall,
    });
    updateQuads(this.geometry, 'aBorn', 'aMove', 'aOwn');
    this.setSeen(true);
  }

  private addFoam(x: number, y: number, power: number, scale: number): void {
    if (power < FOAM_MIN_POWER) return;
    this.add({
      kind: 'foam',
      x,
      y,
      delay: 0.12,
      life: 1.2 + power * 1.8,
      size: (14 + 40 * power) * scale,
      scale,
    });
  }

  private addSprays(
    {
      x,
      y,
      power,
      scale,
      lean,
    }: Record<'x' | 'y' | 'power' | 'scale' | 'lean', number>,
    shape: (typeof SHAPES)[SplashKindType],
  ): void {
    if (power < SPRAY_MIN_POWER) return;
    const height = (9 + 58 * power) * randomIn(shape.height) * scale;
    const width = (9 + 36 * power) * randomIn(shape.width) * scale;
    for (const layer of SPRAYS) {
      if (power < layer.minPower) continue;
      this.add({
        kind: 'spray',
        x: x + (Math.random() - 0.5) * width * 0.3,
        y: y + layer.delay * 30 * scale,
        vx: width * layer.width,
        vy: height * layer.height * randomIn([0.85, 1.15]),
        delay: layer.delay * randomIn([0.5, 1.5]),
        life: (0.36 + 0.26 * power) * randomIn([0.9, 1.15]),
        scale,
        lean: lean * randomIn([0.4, 1]),
      });
    }
    if (Math.random() < shape.jet) {
      this.add({
        kind: 'jet',
        x: x + (Math.random() - 0.5) * 4 * scale,
        y,
        vy: (9 + 21 * power) * randomIn([0.6, 1.2]) * scale,
        delay: 0.16 + power * 0.1,
        life: 0.32 + power * 0.18,
        size: (3.4 + 7 * power) * randomIn([0.8, 1.2]) * scale,
        scale,
        lean: (Math.random() - 0.5) * 0.9,
      });
    }
    if (power < MIST_MIN_POWER) return;
    for (let i = 0; i < shape.mist; i++) {
      this.add({
        kind: 'mist',
        x: x + (Math.random() - 0.5) * 30 * scale,
        y: y - randomIn([6, 26]) * power * scale,
        vx: ((Math.random() - 0.5) * 34 + lean * 22) * scale,
        vy: -randomIn([10, 34]) * scale,
        delay: 0.13 + 0.04 * i,
        life: 0.5 + Math.random() * 0.35,
        size: randomIn([14, 28]) * power * scale,
        scale,
      });
    }
  }

  private addDrops(
    x: number,
    y: number,
    power: number,
    scale: number,
    lean: number,
  ): void {
    const count = Math.round(4 + power * 52);
    const gravity = GRAVITY * scale;
    for (let i = 0; i < count; i++) {
      // Most of them are fine and fly out of the top of the spray.
      const size = Math.pow(Math.random(), 3);
      const from = x + (Math.random() - 0.5) * (8 + 16 * power) * scale;
      const vy =
        -(
          55 +
          Math.pow(Math.random(), 1.4) * (1 - 0.35 * size) * (70 + power * 175)
        ) * scale;
      const vx =
        ((Math.random() + Math.random() - 1) * (60 + power * 110) +
          lean * Math.random() * (20 + 70 * power)) *
        scale;
      const fall = Math.random() * 9 * scale;
      const life = (-vy + Math.sqrt(vy * vy + 2 * gravity * fall)) / gravity;
      const delay = Math.random() * (0.04 + 0.08 * power);
      this.add({
        kind: 'drop',
        x: from,
        y,
        vx,
        vy,
        delay,
        life,
        size: (0.5 + size * (0.6 + power * 0.6)) * scale,
        scale,
      });
      if (Math.random() < RING_CHANCE) {
        this.landings.push({
          moment: this.time + delay + life,
          x: from + vx * life,
          y: y + fall,
        });
      }
    }
  }

  private add(piece: IPiece): void {
    const { kind, x, y, vx = 0, vy = 0, delay = 0, life, scale } = piece;
    const moment = this.time + delay;
    writeQuad(this.geometry, this.next, {
      aBorn: [x, y, moment, KINDS[kind]],
      aMove: [vx, vy, life, piece.size ?? 0],
      aOwn: [Math.random(), scale, piece.lean ?? 0, 0],
    });
    this.next = (this.next + 1) % MAX_PIECES;
    this.end = Math.max(this.end, moment + life);
  }

  /** `seaGlow` is the light of a sea that shines where it is touched, 0–1. */
  update(dt: number, light: number, seaGlow = 0): void {
    if (!this.isSeen) return;
    this.time += dt;

    for (const { moment, x, y } of this.landings) {
      if (moment <= this.time) {
        this.onDrop(x, y, 0.06 + Math.random() * 0.1);
      }
    }
    this.landings = this.landings.filter(({ moment }) => moment > this.time);

    if (this.time >= this.end) {
      this.setSeen(false);
      this.end = 0;
      for (let i = 0; i < MAX_PIECES; i++) {
        writeQuad(this.geometry, i, EMPTY_PIECE);
      }
      return;
    }
    for (const { uniforms } of this.uniforms) {
      uniforms.uTime = this.time;
      uniforms.uLight.set(toLight(light));
      uniforms.uSeaGlow.set([0, 0.26 * seaGlow, 0.32 * seaGlow]);
    }
  }

  destroy(): void {
    for (const mesh of this.meshes) {
      const { shader } = mesh;
      mesh.destroy();
      shader?.destroy();
    }
    this.geometry.destroy(true);
    this.ripples.destroy(true);
  }
}
