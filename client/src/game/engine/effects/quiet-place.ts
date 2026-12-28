import { UniformGroup } from 'pixi.js';

import { uniform } from '../rendering/effect-mesh';

/** Round the tackle, px on a screen of the usual size. */
const REACH = 95;
const CHANGE_PER_SEC = 3;

/** For the vertex shaders: 0 at the tackle, 1 where nothing disturbs it. */
export const QUIET_PLACE = `
uniform vec3 uQuiet; // the middle and the reach, 0 while nothing is cast

float getAway(vec2 place) {
  if (uQuiet.z < 1.0) return 1.0;
  return smoothstep(0.55, 1.0,
    length((place - uQuiet.xy) * vec2(1.0, 1.3)) / uQuiet.z);
}
`;

/**
 * All that lives and falls on the lake keeps off the float: what moves there
 * has to be a bite, and nothing else.
 */
export class QuietPlace {
  readonly uniforms = new UniformGroup({ uQuiet: uniform.vec3() });
  private share = 0;

  update(
    dt: number,
    rig: { x: number; y: number } | null,
    scale: number,
  ): void {
    const { uQuiet } = this.uniforms.uniforms;
    this.share +=
      ((rig ? 1 : 0) - this.share) * (1 - Math.exp(-CHANGE_PER_SEC * dt));
    if (rig) [uQuiet[0], uQuiet[1]] = [rig.x, rig.y];
    uQuiet[2] = this.share * REACH * scale;
  }
}
