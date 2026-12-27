import { Geometry, UniformGroup, type Container } from 'pixi.js';

import {
  createEffectMesh,
  destroyEffectMesh,
  uniform,
  type EffectMeshType,
} from './effect-mesh';
import { createStripIndices } from './strip';

export interface ILinePoint {
  x: number;
  y: number;
}

/** 0–1: how bright the picture behind a place is. */
export type BrightnessType = (x: number, y: number) => number;

/** Every stretch is rounded with so many points. */
const SMOOTH = 3;
const SOFT_PX = 0.5;

/** A line is light before dark trees and dark before a bright sky. */
const SWITCH = { from: 0.5, to: 0.6 };

const vertex = `
in vec2 aPosition;
in vec3 aLook; // side, half of the width, how dark the line is here
out vec3 vLook;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main(void) {
  mat3 way = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((way * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vLook = aLook;
}
`;

const fragment = `
in vec3 vLook;
out vec4 finalColor;
uniform vec3 uLight;
uniform float uDanger;

void main(void) {
  float reach = vLook.y + ${SOFT_PX};
  float away = abs(vLook.x) * reach;
  float alpha = 1.0 - smoothstep(vLook.y - ${SOFT_PX}, reach, away);
  vec3 color = uLight * mix(vec3(0.9, 0.93, 0.94), vec3(0.21, 0.24, 0.28), vLook.z);
  color = mix(color, vec3(1.0, 0.12, 0.1), uDanger);
  finalColor = vec4(color, 1.0) * alpha * 0.92;
}
`;

const smooth = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 *
  (2 * b +
    (c - a) * t +
    (2 * a - 5 * b + 4 * c - d) * t * t +
    (3 * b - a - 3 * c + d) * t * t * t);

/** A thin line through many points, always seen against what is behind it. */
export class LineRibbon {
  private readonly geometry: Geometry;
  private readonly mesh: EffectMeshType;
  private readonly uniforms = new UniformGroup({
    uLight: uniform.vec3(),
    uDanger: uniform.float(),
  });
  private readonly rows: number;
  private readonly path: ILinePoint[];
  private count = 0;

  constructor(parent: Container, maxPoints: number) {
    this.rows = (maxPoints - 1) * SMOOTH + 1;
    this.path = Array.from({ length: this.rows }, () => ({ x: 0, y: 0 }));
    this.geometry = new Geometry({
      attributes: {
        aPosition: new Float32Array(this.rows * 4),
        aLook: { buffer: new Float32Array(this.rows * 6), format: 'float32x3' },
      },
      indexBuffer: createStripIndices(this.rows),
    });
    this.mesh = createEffectMesh(
      'fishing-line',
      this.geometry,
      { vertex, fragment },
      { uniforms: this.uniforms },
    );
    parent.addChild(this.mesh);
  }

  setVisible(isVisible: boolean): void {
    this.mesh.visible = isVisible;
  }

  setLook(light: [number, number, number], danger: number): void {
    this.uniforms.uniforms.uLight.set(light);
    this.uniforms.uniforms.uDanger = danger;
  }

  /** `width` is given for its beginning and its end, px. */
  draw(
    points: readonly ILinePoint[],
    width: readonly [number, number],
    getBrightness: BrightnessType,
  ): void {
    this.round(points);
    const { data: places } = this.geometry.getBuffer('aPosition');
    const { data: looks } = this.geometry.getBuffer('aLook');
    const { path, count } = this;

    for (let i = 0; i < this.rows; i++) {
      // What is not needed is folded into the last point.
      const at = Math.min(i, count - 1);
      const a = path[Math.max(0, at - 1)];
      const b = path[Math.min(count - 1, at + 1)];
      const { x, y } = path[at];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      const share = at / (count - 1);
      const half = (width[0] + (width[1] - width[0]) * share) / 2;
      const reach = (half + SOFT_PX) / length;
      const isBright = Math.max(
        0,
        Math.min(
          1,
          (getBrightness(x, y) - SWITCH.from) / (SWITCH.to - SWITCH.from),
        ),
      );
      places.set(
        [x - dy * reach, y + dx * reach, x + dy * reach, y - dx * reach],
        i * 4,
      );
      looks.set([-1, half, isBright, 1, half, isBright], i * 6);
    }
    this.geometry.getBuffer('aPosition').update();
    this.geometry.getBuffer('aLook').update();
  }

  private round(points: readonly ILinePoint[]): void {
    const last = points.length - 1;
    this.count = last * SMOOTH + 1;
    for (let i = 0; i < last; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[i];
      const c = points[i + 1];
      const d = points[Math.min(last, i + 2)];
      for (let k = 0; k < SMOOTH; k++) {
        const place = this.path[i * SMOOTH + k];
        place.x = smooth(a.x, b.x, c.x, d.x, k / SMOOTH);
        place.y = smooth(a.y, b.y, c.y, d.y, k / SMOOTH);
      }
    }
    Object.assign(this.path[last * SMOOTH], points[last]);
  }

  destroy(): void {
    destroyEffectMesh(this.mesh);
  }
}
