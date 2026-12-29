import { Sprite, UniformGroup, type Container } from 'pixi.js';

import { clamp01 } from '@/common/utils/math.util';

import type { ISkyConfig } from '@/common/types';

import { randomIn } from '@/game/utils/random';
import { getRenderScale } from '@/game/utils/ScreenUtils';

import {
  createEffectMesh,
  createQuads,
  destroyEffectMesh,
  QUAD_VERTEX,
  uniform,
  type EffectMeshType,
} from '../rendering/effect-mesh';
import { paintTexture } from '../rendering/sprite-sheet';

const FIRST_METEOR_SEC = [6, 30] as const;
const METEOR_PAUSE_SEC = [22, 75] as const;
const METEOR = {
  sec: [0.45, 1],
  /** In heights of the screen per second. */
  speed: [0.55, 0.95],
  length: [0.13, 0.3],
  /** From the level, radians. */
  slope: [0.25, 1],
} as const;
const METEOR_ATTEMPTS = 8;
const TAIL = { width: 256, height: 16 };

const vertex = `
${QUAD_VERTEX}
in vec4 aStar; // place in shares of the screen, brightness, chance
out vec2 vPoint;
out vec3 vLight;
uniform vec4 uSky; // size of the screen, time, how much of the night is here
uniform float uScale;
uniform float uGlow; // how bright a star is between its glints

void main(void) {
  float time = uSky.z;
  float own = aStar.w * 40.0;
  // The air trembles, and no two stars tremble together.
  float wave = sin(time * (1.3 + aStar.w * 1.7) + own) *
    sin(time * (2.9 + aStar.w) + own * 1.7);
  float glint = max(0.0, wave);
  glint *= glint;

  float size = (3.0 + 6.0 * aStar.z) * uScale * (0.75 + 0.5 * glint);
  vPoint = aCorner;
  vLight = mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.88, 0.7), hash(own)) *
    aStar.z * (uGlow + (1.0 - uGlow) * glint) * uSky.w;
  gl_Position = uSky.w > 0.0
    ? toScreen(aStar.xy * uSky.xy + aCorner * size)
    : HIDDEN;
}
`;

const fragment = `
in vec2 vPoint;
in vec3 vLight;
out vec4 finalColor;

void main(void) {
  float away = dot(vPoint, vPoint);
  float cross = exp(-abs(vPoint.x) * 22.0 - abs(vPoint.y) * 4.5) +
    exp(-abs(vPoint.x) * 4.5 - abs(vPoint.y) * 22.0);
  float edge = 1.0 - smoothstep(0.6, 1.0, away);
  // Without opacity the light is added to what is behind it.
  finalColor = vec4(vLight * (exp(-away * 22.0) + 0.4 * cross) * edge, 0.0);
}
`;

interface IMeteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  age: number;
  life: number;
}

const createTailTexture = () =>
  paintTexture(TAIL.width, TAIL.height, (pen) => {
    const { width, height } = TAIL;
    const middle = height / 2;
    const tail = pen.createLinearGradient(0, 0, width, 0);
    tail.addColorStop(0, 'rgba(190, 215, 255, 0)');
    tail.addColorStop(0.6, 'rgba(205, 225, 255, 0.28)');
    tail.addColorStop(0.95, 'rgba(255, 252, 238, 0.95)');
    tail.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = tail;
    pen.beginPath();
    pen.moveTo(0, middle);
    pen.quadraticCurveTo(width * 0.7, middle - 1.2, width - 5, middle - 2.6);
    pen.arc(width - 5, middle, 2.6, -Math.PI / 2, Math.PI / 2);
    pen.quadraticCurveTo(width * 0.7, middle + 1.2, 0, middle);
    pen.fill();
  });

export class NightSky {
  private readonly sky: ISkyConfig;
  private readonly stars: EffectMeshType;
  private readonly uniforms = new UniformGroup({
    uSky: uniform.vec4(),
    uScale: uniform.float(),
    uGlow: uniform.float(),
  });
  private readonly texture = createTailTexture();
  private readonly meteorSprite: Sprite;
  private readonly reflection: Sprite;
  private meteor: IMeteor | null = null;
  private pause = randomIn(FIRST_METEOR_SEC);
  private time = Math.random() * 100;
  private width = 1;
  private height = 1;
  private shoreY = 1;

  constructor(parent: Container, water: Container, sky: ISkyConfig) {
    this.sky = sky;
    // Painted stars shine by themselves.
    this.uniforms.uniforms.uGlow = sky.areStarsPainted === false ? 0.6 : 0.1;
    const stars = Array.from({ length: sky.stars.length / 3 }, (_, i) => [
      ...sky.stars.slice(i * 3, i * 3 + 3),
      Math.random(),
    ]);
    this.stars = createEffectMesh(
      'stars',
      createQuads({ aStar: stars.length ? stars : [[0, 0, 0, 0]] }),
      { vertex, fragment },
      { uniforms: this.uniforms },
    );
    const createMeteor = () =>
      new Sprite({
        texture: this.texture,
        anchor: { x: 0.98, y: 0.5 },
        visible: false,
      });
    this.meteorSprite = createMeteor();
    this.reflection = createMeteor();
    parent.addChild(this.stars, this.meteorSprite);
    water.addChild(this.reflection);
  }

  resize(width: number, height: number, shoreY: number): void {
    this.width = width;
    this.height = height;
    this.shoreY = shoreY;
  }

  update(dt: number, share: number, isClear: boolean): void {
    this.time += dt;
    const seen = isClear ? share : 0;
    this.stars.visible = seen > 0;
    this.uniforms.uniforms.uSky.set([this.width, this.height, this.time, seen]);
    this.uniforms.uniforms.uScale = getRenderScale(this.width);

    if (this.meteor) {
      this.fly(this.meteor, dt);
    } else if (share === 1 && isClear) {
      this.pause -= dt;
      if (this.pause <= 0) this.launch();
    }
  }

  launch(): void {
    this.pause = randomIn(METEOR_PAUSE_SEC);
    const { width, height } = this;
    for (let i = 0; i < METEOR_ATTEMPTS; i++) {
      const slope = randomIn(METEOR.slope);
      const way = Math.random() < 0.5 ? 1 : -1;
      const speed = randomIn(METEOR.speed) * height;
      const life = randomIn(METEOR.sec);
      const meteor = {
        x: Math.random() * width,
        y: Math.random() * height * 0.25,
        vx: Math.cos(slope) * speed * way,
        vy: Math.sin(slope) * speed,
        length: randomIn(METEOR.length) * height,
        age: 0,
        life,
      };
      // It never flies over the trees.
      const endX = meteor.x + meteor.vx * life;
      const endY = meteor.y + meteor.vy * life;
      if (endY < this.getSkyline(endX) && endY < this.getSkyline(meteor.x)) {
        this.meteor = meteor;
        return;
      }
    }
  }

  private getSkyline(x: number): number {
    const { skyline } = this.sky;
    const place = clamp01(x / this.width);
    return skyline[Math.round(place * (skyline.length - 1))] * this.height;
  }

  private fly(meteor: IMeteor, dt: number): void {
    const { meteorSprite, reflection } = this;
    meteor.age += dt;
    const share = meteor.age / meteor.life;
    const isGone = share >= 1;
    meteorSprite.visible = !isGone;
    reflection.visible = !isGone;
    if (isGone) {
      this.meteor = null;
      return;
    }

    const x = meteor.x + meteor.vx * meteor.age;
    const y = meteor.y + meteor.vy * meteor.age;
    const flown = Math.hypot(meteor.vx, meteor.vy) * meteor.age;
    const length = Math.min(flown, meteor.length) * (1 - 0.5 * share);
    const alpha = Math.min(1, share * 6) * Math.pow(1 - share, 0.7);
    const thickness = 0.55 * getRenderScale(this.width);
    const angle = Math.atan2(meteor.vy, meteor.vx);

    meteorSprite.position.set(x, y);
    reflection.position.set(x, 2 * this.shoreY - y);
    for (const sprite of [meteorSprite, reflection]) {
      sprite.scale.set(length / TAIL.width, thickness);
      sprite.alpha = alpha;
    }
    meteorSprite.rotation = angle;
    reflection.rotation = -angle;
  }

  destroy(): void {
    destroyEffectMesh(this.stars);
    this.meteorSprite.destroy();
    this.reflection.destroy();
    this.texture.destroy(true);
  }
}
