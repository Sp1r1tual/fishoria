import { bendFish } from './fish-body';

import carp from '@/assets/fish/carp.webp';
import catfish from '@/assets/fish/catfish.webp';
import pike from '@/assets/fish/pike.webp';
import roach from '@/assets/fish/roach.webp';

const FULL_SCREEN = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4.0 - 1.0, 0, 1);
}`;

const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x),
    f.y);
}`;

/** Shafts of light from a sun over the water: each drifts and fades alone. */
const LIGHT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float scale, screen, surface, time;
out vec4 color;

${NOISE}

/** The light across the shafts: it drifts to one side and changes slowly. */
float across(float a, float often, float drift) {
  return noise(vec2(a * often + time * drift, time * 0.07 + often));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float depth = (p.y - surface) / screen;
  float under = max(depth, 0.0);

  // All the shafts come from one place over the water.
  vec2 way = p - vec2(size.x * 0.36, surface - screen * 0.78);
  float a = atan(way.x, way.y);

  float wide = smoothstep(0.3, 0.92, across(a, 6.0, 0.03));
  float middle = pow(across(a, 21.0, -0.05), 1.8);
  float thin = pow(across(a, 58.0, 0.09), 2.0);
  float hair = across(a, 150.0, -0.16);
  // Deeper the light scatters, and the thin shafts melt first.
  float fine = mix(0.4, thin * (0.7 + 0.6 * hair), exp(-under * 1.5));
  float shafts = wide * (0.22 + 1.5 * middle * (0.35 + fine)) + 0.5 * middle * fine;

  float reach = 0.4 + 0.8 * across(a, 14.0, 0.02);
  float start = smoothstep(0.0, 0.42, depth);
  float glow = exp(-under * 1.7) * exp(-a * a * 2.2);

  float light = start * (shafts * exp(-under / reach) * 0.42 + glow * 0.14);
  light = clamp(light + (hash(gl_FragCoord.xy + fract(time)) - 0.5) / 140.0, 0.0, 0.6);
  color = vec4(vec3(0.44, 0.78, 0.88) * light, light * 0.55);
}`;

/** The net of light that waves throw on the stones of the bottom. */
const CAUSTICS = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float scale, floorTop, floorBottom, time;
out vec4 color;
${NOISE}

float web(vec2 p) {
  p += 0.45 * vec2(noise(p * 1.3 + time * 0.32), noise(p * 1.3 - time * 0.27 + 9.0));
  float a = abs(noise(p + vec2(time * 0.11, 0.0)) - 0.5);
  float b = abs(noise(p * 1.7 - vec2(3.0, time * 0.14)) - 0.5);
  return pow(1.0 - 2.0 * min(a, b), 14.0);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float near = (p.y - floorTop) / (floorBottom - floorTop);
  if (near < 0.0 || near > 1.0) discard;
  // The bottom goes away from the eye.
  float far = 1.0 / (near + 0.22);
  vec2 place = vec2((p.x - size.x * 0.5) / 150.0 * far, far * 5.5);
  float patches = smoothstep(0.35, 0.75, noise(place * 0.35 + time * 0.03));
  float light = web(place) * (0.35 + 0.65 * patches);
  light *= smoothstep(0.0, 0.3, near) * (1.0 - smoothstep(0.46, 0.84, near));
  color = vec4(vec3(0.5, 0.86, 0.8) * light * 0.3, light * 0.09);
}`;

const FISH_VERTEX = `#version 300 es
uniform vec2 size;
layout(location = 0) in vec2 place;
layout(location = 1) in vec3 look;
out vec3 v;
void main() {
  v = look;
  gl_Position = vec4(place / size * vec2(2, -2) + vec2(-1, 1), 0, 1);
}`;

const FISH_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec3 water;
uniform float haze;
in vec3 v;
out vec4 color;
void main() {
  vec4 fish = texture(picture, v.xy, 0.8);
  float light = v.z * mix(0.95, 0.5, v.y);
  color = vec4(mix(fish.rgb * light, water * fish.a, haze), fish.a);
}`;

/** Bubbles of a piece of water two screens high; the pieces repeat. */
const BUBBLES = 44;

const BUBBLE_VERTEX = `#version 300 es
uniform vec2 size;
uniform float scale, screen, surface, time;
uniform int first, many;
out float shown;
out float pixels;
void main() {
  int id = gl_VertexID % ${BUBBLES};
  float piece = float(gl_VertexID / ${BUBBLES} + first);
  vec4 chance = fract(sin(float(id + 1) * vec4(12.99, 78.23, 37.72, 93.99)) * 4375.85);
  float rise = time * mix(0.022, 0.046, chance.z);
  vec2 place = vec2(
    chance.x * size.x + sin(time * 0.5 + chance.w * 6.28) * 9.0,
    surface + (piece + fract(chance.y - rise)) * screen * 2.0);
  shown = id < many ? smoothstep(surface, surface + 90.0, place.y) : 0.0;
  pixels = mix(6.0, 18.0, chance.w) * scale;
  gl_PointSize = pixels;
  gl_Position = vec4(place / size * vec2(2, -2) + vec2(-1, 1), 0, 1);
}`;

const BUBBLE_FRAGMENT = `#version 300 es
precision highp float;
in float shown;
in float pixels;
out vec4 color;
void main() {
  float edge = length(gl_PointCoord - 0.5) * 2.0;
  float glint = distance(gl_PointCoord, vec2(0.34, 0.3));
  vec4 rim = vec4(0.59, 0.88, 1, 1) * mix(0.07, 0.3, smoothstep(0.55, 1.0, edge));
  vec4 bubble = mix(vec4(0.55), rim, smoothstep(0.07, 0.22, glint));
  color = bubble * shown * 0.8 * (1.0 - smoothstep(1.0 - 3.0 / pixels, 1.0, edge));
}`;

interface IWaterLevels {
  surface: number;
  /** The fish of the open water stay over it. */
  end: number;
  bottom: number;
  /** How high the stones are seen over `bottom`; 0 when there are none. */
  floor: number;
}

interface IShoal {
  picture: string;
  /** In screens under the surface. */
  depth?: number;
  /** Or in px over the bottom. */
  overBottom?: number;
  length: number;
  /** In px per second. */
  speed: number;
  haze: number;
  /** How much the body bends: an eel-like fish bends more. */
  bend: number;
  /** The place of each fish in lengths from the first one. */
  places: readonly (readonly [x: number, y: number])[];
}

const ALONE = [[0, 0]] as const;

const SHOALS: readonly IShoal[] = [
  {
    picture: pike,
    depth: 0.12,
    length: 300,
    speed: 34,
    haze: 0.6,
    bend: 0.75,
    places: ALONE,
  },
  {
    picture: carp,
    depth: 1.18,
    length: 250,
    speed: 25,
    haze: 0.66,
    bend: 0.7,
    places: [
      [0, 0],
      [1.25, 0.34],
    ],
  },
  {
    picture: roach,
    depth: 2.05,
    length: 104,
    speed: 40,
    haze: 0.64,
    bend: 0.95,
    places: [
      [0, 0],
      [0.95, -0.55],
      [1.1, 0.5],
      [2.05, -0.1],
      [2.3, 0.95],
      [3.1, 0.35],
      [3.2, -0.7],
    ],
  },
  {
    picture: roach,
    overBottom: 560,
    length: 92,
    speed: 36,
    haze: 0.62,
    bend: 0.95,
    places: [
      [0, 0],
      [1.05, 0.5],
      [1.2, -0.45],
      [2.2, 0.1],
      [2.9, -0.6],
    ],
  },
  {
    picture: catfish,
    overBottom: 325,
    length: 400,
    speed: 21,
    haze: 0.42,
    bend: 1.05,
    places: ALONE,
  },
];

const SEGMENTS = 22;
const FLOATS = 5;
/** From the middle of a shoal to `end`, with the fade of the landscape. */
const END_MARGIN = 230;

const compile = (gl: WebGL2RenderingContext, sources: [string, string]) => {
  const program = gl.createProgram();
  [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((type, i) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, sources[i]);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  });
  gl.linkProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  return { program, uniform };
};

const load = (gl: WebGL2RenderingContext, src: string) => {
  const texture = gl.createTexture();
  const state = { texture, ratio: 0 };
  const image = new Image();
  image.onload = () => {
    if (gl.isContextLost()) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    state.ratio = image.naturalHeight / image.naturalWidth;
  };
  image.fetchPriority = 'low';
  image.src = src;
  return state;
};

/** The light under the water and the fish in it, on a canvas of a screen. */
export const createUnderwater = (canvas: HTMLCanvasElement) => {
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;

  const light = compile(gl, [FULL_SCREEN, LIGHT]);
  const body = compile(gl, [FISH_VERTEX, FISH_FRAGMENT]);
  const caustics = compile(gl, [FULL_SCREEN, CAUSTICS]);
  const causticsSize = caustics.uniform('size');
  const causticsScale = caustics.uniform('scale');
  const causticsTop = caustics.uniform('floorTop');
  const causticsBottom = caustics.uniform('floorBottom');
  const causticsTime = caustics.uniform('time');
  const bubble = compile(gl, [BUBBLE_VERTEX, BUBBLE_FRAGMENT]);
  const bubbleSize = bubble.uniform('size');
  const bubbleScale = bubble.uniform('scale');
  const bubbleScreen = bubble.uniform('screen');
  const bubbleSurface = bubble.uniform('surface');
  const bubbleTime = bubble.uniform('time');
  const bubbleFirst = bubble.uniform('first');
  const bubbleMany = bubble.uniform('many');
  const lightSize = light.uniform('size');
  const lightScale = light.uniform('scale');
  const lightScreen = light.uniform('screen');
  const lightSurface = light.uniform('surface');
  const lightTime = light.uniform('time');
  const bodySize = body.uniform('size');
  const bodyWater = body.uniform('water');
  const bodyHaze = body.uniform('haze');

  const pictures = new Map(
    [...new Set(SHOALS.map(({ picture }) => picture))].map((src) => [
      src,
      load(gl, src),
    ]),
  );

  const empty = gl.createVertexArray();
  const strip = gl.createVertexArray();
  const vertices = new Float32Array((SEGMENTS + 1) * 2 * FLOATS);
  gl.bindVertexArray(strip);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, FLOATS * 4, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, FLOATS * 4, 8);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let width = 0;
  let height = 0;
  let screen = 1;
  let scale = 1;
  let time = 0;

  const swimmers = SHOALS.map((shoal, i) => ({
    ...shoal,
    /** In widths of the screen: they are on their way already. */
    way: 0.24 + ((i * 0.37) % 0.6),
    direction: i % 2 ? 1 : -1,
    phase: i * 1.7,
    lift: 0,
  }));

  const swim = (deltaTime: number) => {
    for (const fish of swimmers) {
      const pace = 1 + 0.35 * Math.sin(time * 0.31 + fish.length);
      fish.way += (fish.direction * fish.speed * pace * deltaTime) / width;
      fish.phase += deltaTime * (1.6 + pace * (fish.speed / fish.length) * 22);

      const last = Math.max(...fish.places.map(([x]) => x)) + 1;
      const tail = (last * fish.length) / width;
      const isAway =
        fish.direction < 0 ? fish.way < -tail : fish.way > 1 + tail;
      if (!isAway) continue;
      fish.direction = Math.random() < 0.5 ? -1 : 1;
      fish.way = fish.direction < 0 ? 1 + 0.5 * tail : -0.5 * tail;
      fish.lift = (Math.random() - 0.5) * 90;
    }
  };

  const drawFish = (
    fish: (typeof swimmers)[number],
    index: number,
    { surface, end, bottom }: IWaterLevels,
  ) => {
    const picture = pictures.get(fish.picture);
    if (!picture?.ratio) return;

    const [placeX, placeY] = fish.places[index];
    const length =
      fish.length *
      Math.min(1, 0.45 + width / 2200) *
      (1 - ((index * 0.37) % 0.22));
    const wander = time * 0.4 + index * 2.1 + fish.length;
    const level =
      fish.overBottom === undefined
        ? Math.min(surface + (fish.depth ?? 0) * screen, end - END_MARGIN)
        : bottom - fish.overBottom;
    const y =
      level + fish.lift + placeY * length + Math.sin(wander) * length * 0.07;
    if (y < -length || y > height + length) return;

    const x =
      fish.way * width -
      fish.direction * placeX * length +
      Math.sin(wander * 0.7) * length * 0.1;
    const pitch = Math.cos(wander) * 0.05;
    const half = (length * picture.ratio) / 2;
    const bent = bendFish(SEGMENTS, fish.phase + index * 1.3, fish.bend);

    for (let i = 0; i <= SEGMENTS; i++) {
      const along = bent.x[i] * length;
      const tall = half * (1 + bent.near[i] * 0.6);
      const shade = 1 + bent.turn[i] * 0.32;
      for (let side = 0; side < 2; side++) {
        const at = (i * 2 + side) * FLOATS;
        vertices[at] = x - fish.direction * along;
        vertices[at + 1] = y + along * pitch + (side ? tall : -tall);
        vertices[at + 2] = i / SEGMENTS;
        vertices[at + 3] = side;
        vertices[at + 4] = shade;
      }
    }

    const deep = Math.min(1, Math.max(0, (level - surface) / screen / 1.5));
    gl.uniform3f(
      bodyWater,
      0.05 - 0.025 * deep,
      0.29 - 0.15 * deep,
      0.43 - 0.19 * deep,
    );
    gl.uniform1f(bodyHaze, fish.haze);
    gl.bindTexture(gl.TEXTURE_2D, picture.texture);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
  };

  const drawCaustics = ({ bottom, floor }: IWaterLevels) => {
    if (!floor || bottom - floor > height) return;
    gl.useProgram(caustics.program);
    gl.bindVertexArray(empty);
    gl.uniform2f(causticsSize, width, height);
    gl.uniform1f(causticsScale, scale);
    gl.uniform1f(causticsTop, bottom - floor);
    gl.uniform1f(causticsBottom, bottom);
    gl.uniform1f(causticsTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const drawBubbles = ({ surface, bottom }: IWaterLevels) => {
    // On a phone on its side they would crowd in a low piece.
    const pace = Math.max(screen, 700);
    const piece = pace * 2;
    const first = Math.max(0, Math.floor(-surface / piece));
    const last = Math.floor((Math.min(height, bottom) - surface) / piece);
    if (last < first) return;

    gl.useProgram(bubble.program);
    gl.bindVertexArray(empty);
    gl.uniform2f(bubbleSize, width, height);
    gl.uniform1f(bubbleScale, scale);
    gl.uniform1f(bubbleScreen, pace);
    gl.uniform1f(bubbleSurface, surface);
    gl.uniform1f(bubbleTime, time);
    gl.uniform1i(bubbleFirst, first);
    // The same water, however narrow the screen is.
    gl.uniform1i(bubbleMany, BUBBLES * Math.min(1, 0.25 + width / 1600));
    gl.drawArrays(gl.POINTS, 0, (last - first + 1) * BUBBLES);
  };

  return {
    /** The canvas is higher than the screen: see `useUnderwater`. */
    resize(newWidth: number, newHeight: number, newScreen: number) {
      screen = newScreen;
      width = newWidth;
      height = newHeight;
      scale = Math.min(window.devicePixelRatio || 1, 1.5, 1800 / width);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    /** The levels are in px from the top of the canvas. */
    draw(deltaTime: number, levels: IWaterLevels) {
      const { surface } = levels;
      if (!width || gl.isContextLost()) return;
      time += deltaTime;
      swim(deltaTime);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      drawCaustics(levels);

      gl.useProgram(body.program);
      gl.bindVertexArray(strip);
      gl.uniform2f(bodySize, width, height);
      for (const fish of swimmers) {
        fish.places.forEach((_, i) => drawFish(fish, i, levels));
      }
      drawBubbles(levels);

      // Deeper than this the light does not come.
      if (surface < -3 * screen) return;
      gl.useProgram(light.program);
      gl.bindVertexArray(empty);
      gl.uniform2f(lightSize, width, height);
      gl.uniform1f(lightScale, scale);
      gl.uniform1f(lightScreen, screen);
      gl.uniform1f(lightSurface, surface);
      gl.uniform1f(lightTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
};
