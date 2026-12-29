import {
  Geometry,
  RenderTexture,
  State,
  UniformGroup,
  type Renderer,
  type TextureSource,
  type WebGLRenderer,
} from 'pixi.js';

import { clamp01 } from '@/common/utils/math.util';

import { createEffectMesh, destroyEffectMesh, uniform } from './effect-mesh';

/** A far wave is thinner than a pixel of the screen, hence so many of them. */
const COLUMNS = 1024;
const ROWS = 640;

const STEP_SEC = 1 / 180;
/** After a pause the water does not hurry to catch up. */
const MAX_STEPS = 6;
/** So long the waves are seen after the last push. */
const CALM_SEC = 12;

/** So many units are across the view by the near shore. */
const VIEW_WIDTH = 1000;
const WAVE_SPEED = 120;
/** `crest` is from one crest to the next, `depth` is per unit of the way. */
const HULL = { radius: 6.5, crest: 16, depth: 0.4 };
const BOAT = { followPerSec: 9, maxSpeed: 1100, stillUnits: 0.3 };

/**
 * The grid of the wake, and how big a unit of the water is on the screen, along x and y: it gets smaller
 * with the distance, and lies flatter. `near` is 0 at the far shore and 1 at
 * the near one.
 */
export const WATER_PLANE = `
const vec2 WAKE_GRID = vec2(${COLUMNS}.0, ${ROWS}.0);

vec2 getPlane(float near) {
  float size = 0.6 + 0.4 * near;
  return size * vec2(1.0, 0.34 + 0.12 * near);
}`;

const getPlane = (near: number) => {
  const size = 0.6 + 0.4 * near;
  return { x: size, y: size * (0.34 + 0.12 * near) };
};

const VERTEX = `
in vec2 aCorner;
out vec2 vPlace;
void main() {
  vPlace = aCorner * 0.5 + 0.5;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}`;

/** Red is the height of the water, green is how fast it goes up. */
const FRAGMENT = `
in vec2 vPlace;
out vec4 finalColor;
uniform highp sampler2D uSurface;
uniform vec2 uCell; // units in a cell by the near shore
uniform vec4 uWay;  // of the boat in this step: from and to
uniform float uPush;

const float CREST = ${HULL.crest.toFixed(1)};
const float RADIUS = ${HULL.radius.toFixed(1)};
const float WAVES = 6.2831853 / CREST;
const int PARTS = 6;
${WATER_PLANE}

float getHeight(vec2 step) {
  return texture(uSurface, vPlace + step / WAKE_GRID).x;
}

void main() {
  vec2 water = texture(uSurface, vPlace).xy;
  vec2 cell = uCell / getPlane(vPlace.y);
  // Past a half in both directions the waves would grow without end.
  vec2 pull = min(
    pow(${(WAVE_SPEED * STEP_SEC).toFixed(5)} / cell, vec2(2.0)), 0.48);
  float speed = water.y +
    pull.x * (getHeight(vec2(1, 0)) + getHeight(vec2(-1, 0)) - 2.0 * water.x) +
    pull.y * (getHeight(vec2(0, 1)) + getHeight(vec2(0, -1)) - 2.0 * water.x);

  // The grid does not hold waves that are shorter than some cells.
  vec2 stretch = max(vec2(1.0), 4.0 * cell / CREST);
  vec2 toUnits = WAKE_GRID * cell / stretch;
  float reach = 3.0 * RADIUS + length((uWay.zw - uWay.xy) * toUnits);
  if (uPush > 0.0 && length((vPlace - uWay.zw) * toUnits) < reach) {
    float push = uPush / float(PARTS) / (stretch.x * stretch.y);
    // As much goes up as down: no water is lost.
    float lift = exp(-pow(WAVES * RADIUS, 2.0) / 2.0);
    for (int i = 0; i < PARTS; i++) {
      vec2 hull = mix(uWay.xy, uWay.zw, (float(i) + 0.5) / float(PARTS));
      float away = length((vPlace - hull) * toUnits);
      speed -= push * (cos(away * WAVES) - lift) *
        exp(-away * away / (2.0 * RADIUS * RADIUS));
    }
  }

  // The waves melt at the edges and do not come back from them.
  vec2 inside = min(vPlace, 1.0 - vPlace) * WAKE_GRID / vec2(48.0, 24.0);
  float edge = max(0.0, 1.0 - min(inside.x, inside.y));
  speed *= 0.9965 - 0.06 * edge * edge;
  finalColor = vec4((water.x + speed) * 0.999, speed, 0.0, 1.0);
}`;

export interface IWaterPlace {
  top: number;
  height: number;
  width: number;
}

interface IPlace {
  x: number;
  y: number;
}

interface IStep {
  from: IPlace;
  to: IPlace;
  /** In units of the water. */
  way: number;
}

const createSurface = () =>
  RenderTexture.create({
    width: COLUMNS,
    height: ROWS,
    resolution: 1,
    format: 'rgba16float',
    scaleMode: 'linear',
  });

/**
 * The water behind a boat that goes after the pointer. The waves are not drawn
 * by a formula: the hull pushes the surface, and they run from it, cross and
 * calm down by themselves. As they are slower than the boat, they form a wedge
 * behind it. The video card counts them.
 */
export class WaterWake {
  private readonly uniforms = new UniformGroup({
    uCell: uniform.vec2(),
    uWay: uniform.vec4(),
    uPush: uniform.float(),
  });
  private surface = createSurface();
  private nextSurface = createSurface();
  private readonly mesh = createEffectMesh(
    'water-wake',
    new Geometry({
      attributes: { aCorner: new Float32Array([-1, -1, 3, -1, -1, 3]) },
    }),
    { vertex: VERTEX, fragment: FRAGMENT },
    { uSurface: this.surface.source, uniforms: this.uniforms },
  );
  private isSupported: boolean | null = null;
  private water: IWaterPlace = { top: 0, height: 1, width: 1 };
  /** In shares of the water, as everything below. */
  private boat: IPlace | null = null;
  private target: IPlace | null = null;
  private steps: IStep[] = [];
  private spareSec = 0;
  private wavesSec = 0;

  constructor() {
    this.mesh.state = State.for2d();
    this.mesh.state.blend = false;
  }

  get source(): TextureSource {
    return this.surface.source;
  }

  resize(water: IWaterPlace): void {
    this.water = water;
    this.boat = null;
    this.target = null;
    this.uniforms.uniforms.uCell.set([
      VIEW_WIDTH / COLUMNS,
      ((water.height / water.width) * VIEW_WIDTH) / ROWS,
    ]);
  }

  /** The place is in px of the scene; `null`: the pointer left the water. */
  lead(place: IPlace | null): void {
    if (!place) {
      this.target = null;
      this.boat = null;
      return;
    }
    const { top, height, width } = this.water;
    this.target = { x: place.x / width, y: (place.y - top) / height };
    this.boat ??= { ...this.target };
  }

  /** Returns what the water has to go through before the next frame. */
  update(dt: number): readonly IStep[] {
    this.spareSec = Math.min(this.spareSec + dt, STEP_SEC * MAX_STEPS);
    this.steps = [];
    while (this.spareSec >= STEP_SEC) {
      this.spareSec -= STEP_SEC;
      const step = this.sail();
      this.wavesSec = step.way > 0 ? CALM_SEC : this.wavesSec - STEP_SEC;
      if (this.wavesSec > 0) this.steps.push(step);
    }
    return this.steps;
  }

  private sail(): IStep {
    const { boat, target, water } = this;
    const from = boat ? { ...boat } : { x: 0, y: 0 };
    if (!boat || !target) return { from, to: from, way: 0 };

    const plane = getPlane(clamp01(boat.y));
    const x = target.x - boat.x;
    const y = target.y - boat.y;
    const left = Math.hypot(
      (x * VIEW_WIDTH) / plane.x,
      (y * VIEW_WIDTH * (water.height / water.width)) / plane.y,
    );
    if (left < BOAT.stillUnits) return { from, to: from, way: 0 };

    const way = Math.min(
      left * (1 - Math.exp(-BOAT.followPerSec * STEP_SEC)),
      (BOAT.maxSpeed / plane.x) * STEP_SEC,
    );
    boat.x += (x * way) / left;
    boat.y += (y * way) / left;
    return { from, to: { ...boat }, way };
  }

  /** Before the frame. Returns whether there is another `source`. */
  draw(renderer: Renderer): boolean {
    if (!this.steps.length) return false;
    // Without it the water stays flat.
    this.isSupported ??= !!(renderer as WebGLRenderer).gl?.getExtension(
      'EXT_color_buffer_float',
    );
    if (!this.isSupported) return false;

    const { mesh } = this;
    const { uWay } = this.uniforms.uniforms;
    for (const { from, to, way } of this.steps) {
      uWay.set([from.x, from.y, to.x, to.y]);
      this.uniforms.uniforms.uPush = way * HULL.depth;
      this.uniforms.update();
      if (mesh.shader) mesh.shader.resources.uSurface = this.surface.source;
      renderer.render({
        container: mesh,
        target: this.nextSurface,
        clear: false,
      });
      [this.surface, this.nextSurface] = [this.nextSurface, this.surface];
    }
    this.steps = [];
    return true;
  }

  destroy(): void {
    destroyEffectMesh(this.mesh);
    this.surface.destroy(true);
    this.nextSurface.destroy(true);
  }
}
