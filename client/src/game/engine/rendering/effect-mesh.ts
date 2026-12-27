import { Geometry, GlProgram, Mesh, Shader, type UniformGroup } from 'pixi.js';

/** Small squares, each of them placed, moved and drawn by its own shader. */
export type EffectMeshType = Mesh<Geometry, Shader>;

const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/** The beginning of every vertex shader: it has the corner and the way out. */
export const QUAD_VERTEX = `
in vec2 aCorner;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

const vec4 HIDDEN = vec4(2.0, 2.0, 2.0, 1.0);

vec4 toScreen(vec2 place) {
  mat3 way = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  return vec4((way * vec3(place, 1.0)).xy, 0.0, 1.0);
}

float hash(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}
`;

/** `attributes` have a row of numbers for every square. */
export function createQuads(attributes: Record<string, number[][]>): Geometry {
  const count = Object.values(attributes)[0].length;
  const toCorners = (rows: number[][]) =>
    new Float32Array(rows.flatMap((row) => CORNERS.flatMap(() => row)));

  return new Geometry({
    attributes: {
      aCorner: new Float32Array(
        Array.from({ length: count }, () => CORNERS.flat()).flat(),
      ),
      ...Object.fromEntries(
        Object.entries(attributes).map(([name, rows]) => [
          name,
          toCorners(rows),
        ]),
      ),
    },
    indexBuffer: new Uint32Array(
      Array.from({ length: count }, (_, i) =>
        [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner),
      ).flat(),
    ),
  });
}

/** Changes one square; `updateQuads` then sends all of them at once. */
export function writeQuad(
  geometry: Geometry,
  index: number,
  attributes: Record<string, number[]>,
): void {
  for (const [name, row] of Object.entries(attributes)) {
    const { data } = geometry.getBuffer(name);
    CORNERS.forEach((_, corner) =>
      data.set(row, (index * CORNERS.length + corner) * row.length),
    );
  }
}

export const updateQuads = (geometry: Geometry, ...names: string[]): void =>
  names.forEach((name) => geometry.getBuffer(name).update());

export const createEffectMesh = (
  name: string,
  geometry: Geometry,
  shaders: { vertex: string; fragment: string },
  resources: Record<string, unknown> & { uniforms: UniformGroup },
): EffectMeshType =>
  new Mesh({
    geometry,
    shader: new Shader({
      glProgram: GlProgram.from({
        ...shaders,
        name,
        // Half floats cannot hold the pixels of a big screen.
        preferredFragmentPrecision: 'highp',
      }),
      resources,
    }),
  });

export function destroyEffectMesh(mesh: EffectMeshType): void {
  const { geometry, shader } = mesh;
  mesh.destroy();
  geometry.destroy(true);
  shader?.destroy();
}

/** A colour as shares of light: this is how the shaders know it. */
export const toLight = (color: number): [number, number, number] => [
  ((color >> 16) & 0xff) / 255,
  ((color >> 8) & 0xff) / 255,
  (color & 0xff) / 255,
];

export const uniform = {
  float: () => ({ value: 0, type: 'f32' as const }),
  vec2: () => ({ value: new Float32Array(2), type: 'vec2<f32>' as const }),
  vec3: () => ({ value: new Float32Array(3), type: 'vec3<f32>' as const }),
  vec4: () => ({ value: new Float32Array(4), type: 'vec4<f32>' as const }),
};
