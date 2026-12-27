import { Texture, UniformGroup, type Container } from 'pixi.js';

import { randomIn } from '@/game/utils/random';
import { getRenderScale, isMobile } from '@/game/utils/ScreenUtils';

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
import { paintTexture } from '../rendering/sprite-sheet';

interface IDrop {
  x: number;
  y: number;
  radius: number;
  age: number;
  life: number;
  /** Heavy ones run down, in jerks. */
  weight: number;
  speed: number;
}

interface IPlace {
  x: number;
  y: number;
}

const MAX_DROPS = 14;
const MAX_DROPS_ON_PHONE = 7;
const DROPS_PER_SEC = 1.1;
const RADIUS = [2.6, 8.5] as const;
const LIFE_SEC = [3.5, 9] as const;
const HIT_SEC = 0.12;
const DRY_SEC = 1.4;
/** They never cover the float or the lure. */
const CLEAR_RADIUS = 90;

const MINIATURE = { width: 128, height: 72 };

const vertex = `
${QUAD_VERTEX}
in vec4 aDrop; // place, radius, opacity
out vec2 vPoint;
out vec2 vMiddle;
out float vAlpha;
uniform vec2 uScreen;

void main(void) {
  gl_Position = toScreen(aDrop.xy + aCorner * aDrop.z * vec2(1.0, 1.12));
  vPoint = aCorner;
  vMiddle = aDrop.xy / uScreen;
  vAlpha = aDrop.w;
}
`;

const fragment = `
in vec2 vPoint;
in vec2 vMiddle;
in float vAlpha;
out vec4 finalColor;
uniform sampler2D uMiniature;
uniform vec3 uLight;

void main(void) {
  // No drop is round: it is heavier at the bottom, and each in its own way.
  float turn = atan(vPoint.y, vPoint.x);
  float own = vMiddle.x * 40.0 + vMiddle.y * 23.0;
  float away = length(vPoint) *
    (1.0 + 0.07 * sin(turn * 2.0 + own) + 0.05 * sin(turn * 3.0 + own * 1.7));
  float body = 1.0 - smoothstep(0.84, 1.0, away);

  // A thick lens: the whole view is in it, upside down.
  vec2 view = vMiddle - vPoint * (0.1 + 0.3 * away * away) * vec2(0.8, 1.0);
  vec3 color = texture(uMiniature, 1.0 - abs(1.0 - abs(view))).rgb * uLight;

  // Under rain clouds nothing has much colour.
  color = mix(vec3(dot(color, vec3(0.299, 0.587, 0.114))), color, 0.35);

  float rim = smoothstep(0.45, 1.0, away);
  color *= 1.12 - rim * (0.62 - 0.3 * vPoint.y);
  vec2 glint = (vPoint - vec2(-0.34, -0.42)) / vec2(0.22, 0.16);
  color += uLight * 0.75 * exp(-dot(glint, glint));
  // At night it is clear water, not a black bead.
  float dark = 1.0 - smoothstep(0.03, 0.22, dot(color, vec3(0.333)));
  color += uLight * 0.05 * (1.0 - rim);
  finalColor = vec4(color, 1.0) * body * vAlpha * (1.0 - 0.7 * dark);
}
`;

const createMiniature = (picture: Texture): Texture =>
  paintTexture(MINIATURE.width, MINIATURE.height, (pen) => {
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(
      picture.source.resource as CanvasImageSource,
      0,
      0,
      MINIATURE.width,
      MINIATURE.height,
    );
  });

/** Rain on the glass between the player and the lake. */
export class LensDrops {
  private readonly mesh: EffectMeshType;
  private readonly uniforms = new UniformGroup({
    uScreen: uniform.vec2(),
    uLight: uniform.vec3(),
  });
  private drops: IDrop[] = [];
  private picture = Texture.EMPTY;
  private miniature = Texture.EMPTY;

  constructor(parent: Container) {
    this.mesh = createEffectMesh(
      'lens-drops',
      createQuads({
        aDrop: Array.from({ length: MAX_DROPS }, () => [0, 0, 0, 0]),
      }),
      { vertex, fragment },
      { uMiniature: this.miniature.source, uniforms: this.uniforms },
    );
    this.mesh.visible = false;
    parent.addChild(this.mesh);
  }

  update(
    dt: number,
    screen: { width: number; height: number },
    isRaining: boolean,
    picture: Texture,
    light: number,
    rig: IPlace | null,
  ): void {
    const limit = isMobile(screen.width) ? MAX_DROPS_ON_PHONE : MAX_DROPS;
    if (
      isRaining &&
      this.drops.length < limit &&
      Math.random() < dt * DROPS_PER_SEC
    ) {
      this.add(screen, rig);
    }
    this.mesh.visible = this.drops.length > 0;
    if (!this.mesh.visible) return;

    this.reflect(picture);
    this.uniforms.uniforms.uScreen.set([screen.width, screen.height]);
    this.uniforms.uniforms.uLight.set(toLight(light));

    for (const drop of this.drops) this.move(drop, dt);
    this.drops = this.drops.filter(
      ({ age, life, y, radius }) => age < life && y - radius < screen.height,
    );
    this.write();
  }

  private add(
    { width, height }: { width: number; height: number },
    rig: IPlace | null,
  ): void {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.92;
    if (rig && Math.hypot(rig.x - x, rig.y - y) < CLEAR_RADIUS) return;

    const size = Math.pow(Math.random(), 2);
    this.drops.push({
      x,
      y,
      radius:
        (RADIUS[0] + (RADIUS[1] - RADIUS[0]) * size) * getRenderScale(width),
      age: 0,
      life: randomIn(LIFE_SEC),
      weight: size > 0.3 ? size : 0,
      speed: 0,
    });
  }

  private move(drop: IDrop, dt: number): void {
    drop.age += dt;
    if (!drop.weight || drop.age < 1) return;
    // It clings to the glass, breaks away and clings again.
    if (Math.random() < dt * 1.6) {
      drop.speed =
        Math.random() < 0.5 ? 0 : (20 + 70 * drop.weight) * Math.random();
    }
    drop.y += drop.speed * dt;
    drop.x += Math.sin(drop.y * 0.09 + drop.life) * drop.speed * dt * 0.12;
    drop.radius *= 1 - Math.min(0.02, drop.speed * dt * 0.0016);
  }

  private reflect(picture: Texture): void {
    if (picture === this.picture || !picture.source.resource) return;
    this.picture = picture;
    const old = this.miniature;
    this.miniature = createMiniature(picture);
    if (this.mesh.shader) {
      this.mesh.shader.resources.uMiniature = this.miniature.source;
    }
    if (old !== Texture.EMPTY) old.destroy(true);
  }

  private write(): void {
    const { geometry } = this.mesh;
    for (let i = 0; i < MAX_DROPS; i++) {
      const drop = this.drops[i];
      if (!drop) {
        writeQuad(geometry, i, { aDrop: [0, 0, 0, 0] });
        continue;
      }
      const { x, y, radius, age, life } = drop;
      const spread = Math.min(1, age / HIT_SEC);
      const size = radius * (1.25 - 0.25 * spread) * (0.5 + 0.5 * spread);
      const alpha = Math.min(1, age / 0.05, (life - age) / DRY_SEC) * 0.92;
      writeQuad(geometry, i, { aDrop: [x, y, size, alpha] });
    }
    updateQuads(geometry, 'aDrop');
  }

  clear(): void {
    this.drops = [];
  }

  destroy(): void {
    destroyEffectMesh(this.mesh);
    if (this.miniature !== Texture.EMPTY) this.miniature.destroy(true);
  }
}
