/**
 * The scene of the studio intro: layers of misty hills on WebGL2, drawn as
 * a function of time. The camera glides sideways and stops, the fog closes
 * in, the name of the studio comes out of it.
 */

/** Seconds from the first frame to the last one. */
export const INTRO_LENGTH = 12.1;

type Rect = readonly [x: number, y: number, width: number, height: number];
type Vec3 = readonly [number, number, number];

// The stage is 1280x720, or 785x1396 on a tall screen. All the numbers below
// are in its units.
const HILLS: readonly Rect[] = [
  [-390, 63, 2012.667, 409.333],
  [-460, 165, 2086, 397.333],
  [-570, 243, 2201.333, 398.667],
  [-730, 331, 2369.333, 390.667],
  [-960, 372, 2610.667, 430],
];
/** The pieces of the sign that stand on the hills, one on each. */
const PARTS: readonly Rect[] = [
  [225.209, 100.5, 185.5, 149],
  [190.845, 183.3, 254, 156],
  [150.373, 263.7, 335, 182],
  [125.173, 358.9, 385.5, 152.5],
  [101.5, 408.1, 433, 173.5],
];
/** Two groups with a clearing in between. */
const PINES: readonly (readonly [name: string, rect: Rect])[] = [
  ['pines_left', [-1212, 58, 1340, 714]],
  ['pines_right', [1032.667, 58, 636.667, 714]],
];
/** How far each hill moves with the camera: the near ones move more. */
const HILL_DEPTHS = [50, 120, 230, 390, 620];
const PINES_DEPTH = 1150;

const FOGS = [
  {
    afterHill: 0,
    period: 1640,
    height: 220,
    top: 268,
    drift: 9,
    depth: 120,
    opacity: [0.75, 0.5],
  },
  {
    afterHill: 3,
    period: 1840,
    height: 260,
    top: 392,
    drift: 14,
    depth: 390,
    opacity: [0.8, 0.55],
  },
  {
    afterHill: 4,
    period: 2040,
    height: 340,
    top: 500,
    drift: 22,
    depth: 620,
    opacity: [0.9, 0.65],
  },
] as const;

/** In letters.webp: x, y, width, height; then x, y on the stage. */
type Letter = readonly [number, number, number, number, number, number];

const NAME: readonly Letter[] = [
  [4, 4, 160, 167, 591.23, 327.0],
  [172, 4, 119, 158, 648.07, 330.0],
  [299, 4, 179, 166, 693.37, 327.33],
  [486, 4, 167, 166, 761.17, 329.0],
  [661, 4, 120, 166, 824.97, 329.0],
  [789, 4, 112, 158, 876.37, 330.0],
  [909, 4, 139, 158, 924.67, 330.0],
  [1056, 4, 167, 166, 981.97, 329.0],
  [1231, 4, 123, 158, 1048.77, 330.0],
  [1362, 4, 37, 158, 1098.57, 330.0],
  [1407, 4, 160, 167, 1119.43, 327.0],
];
const SUBTITLE: readonly Letter[] = [
  [1575, 4, 58, 79, 593.13, 422.0],
  [1641, 4, 81, 79, 670.13, 422.0],
  [1730, 4, 47, 76, 755.47, 422.33],
  [1785, 4, 58, 76, 827.93, 422.33],
  [1851, 4, 110, 83, 902.43, 421.33],
  [4, 194, 77, 80, 994.33, 421.0],
  [89, 194, 60, 76, 1077.37, 422.33],
  [157, 194, 51, 76, 1154.97, 422.33],
];
/** The letters are drawn three times larger than they are shown. */
const LETTER_SCALE = 1 / 3;
const NAME_INK: Vec3 = [14 / 255, 45 / 255, 42 / 255];
const SUBTITLE_INK: Vec3 = [36 / 255, 80 / 255, 73 / 255];

/**
 * The hills end beyond this width. A wider screen gets a closer view: it loses
 * a bit of the sky and the snow, but never sees the edge of a picture.
 */
const MAX_VISIBLE_WIDTH = 1940;

/** The camera stands still from this second on. */
const CAMERA_STOP = 4.4;
/** The point that the camera zooms around. */
const ZOOM_CENTER = [318, 400] as const;

const PICTURES = import.meta.glob<string>('/src/assets/intro/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** 0 before `from`, 1 after `to`, smooth in between. */
export const smoothstep = (from: number, to: number, value: number) => {
  const u = clamp01((value - from) / (to - from));
  return u * u * (3 - 2 * u);
};

/** The same with a softer start and end. */
const smootherstep = (from: number, to: number, value: number) => {
  const u = clamp01((value - from) / (to - from));
  return u * u * u * (u * (u * 6 - 15) + 10);
};

const VERTEX_SHADER = `#version 300 es
in vec2 corner;
uniform vec4 box, cut;
uniform vec2 view;
out vec2 uv, at;
void main() {
  uv = cut.xy + corner * cut.zw;
  at = (box.xy + corner * box.zw) / view;
  gl_Position = vec4(at.x * 2. - 1., 1. - at.y * 2., 0., 1.);
}`;

// veil: how much of the sky shows through, smear: motion blur sideways.
const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 uv, at;
uniform sampler2D picture, sky;
uniform float opacity, veil, smear;
uniform vec3 ink;
out vec4 color;
void main() {
  vec4 c = vec4(0.);
  if (smear > 0.) {
    for (int i = -4; i <= 4; i++) {
      c += texture(picture, uv + vec2(float(i) / 9. * smear, 0.));
    }
    c /= 9.;
  } else {
    c = texture(picture, uv);
  }
  if (veil > 0.) c.rgb = mix(c.rgb, texture(sky, at).rgb * c.a, veil);
  color = vec4(c.rgb * ink, c.a) * opacity;
}`;

interface IQuadOptions {
  /** The part of the picture, 0..1. */
  cut?: Rect;
  opacity?: number;
  veil?: number;
  smear?: number;
  ink?: Vec3;
}

export interface IIntroStage {
  /** @param isCalm the camera does not move (reduced motion) */
  draw(time: number, isCalm: boolean): void;
  dispose(): void;
}

async function loadPictures(): Promise<Map<string, HTMLImageElement>> {
  const entries = await Promise.all(
    Object.entries(PICTURES).map(async ([path, url]) => {
      const picture = new Image();
      picture.src = url;
      await picture.decode();
      const name = path.slice(path.lastIndexOf('/') + 1, -'.webp'.length);
      return [name, picture] as const;
    }),
  );
  return new Map(entries);
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
  ] as const;

  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }

  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function createStage(
  host: HTMLElement,
  pictures: Map<string, HTMLImageElement>,
): IIntroStage | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  const program = gl && createProgram(gl);
  if (!gl || !program) return null;

  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    box: uniform('box'),
    cut: uniform('cut'),
    view: uniform('view'),
    opacity: uniform('opacity'),
    veil: uniform('veil'),
    smear: uniform('smear'),
    ink: uniform('ink'),
  };
  gl.uniform1i(uniform('picture'), 0);
  gl.uniform1i(uniform('sky'), 1);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const textures = new Map<string, WebGLTexture>();
  for (const [name, picture] of pictures) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      picture,
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_S,
      name.startsWith('fog') ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    textures.set(name, texture);
  }

  const atlas = pictures.get('letters');
  const atlasWidth = atlas?.naturalWidth ?? 1;
  const atlasHeight = atlas?.naturalHeight ?? 1;

  host.prepend(canvas);

  let screenWidth = 1;
  let screenHeight = 1;

  const drawQuad = (
    name: string,
    [x, y, width, height]: Rect,
    {
      cut = [0, 0, 1, 1],
      opacity = 1,
      veil = 0,
      smear = 0,
      ink = [1, 1, 1],
    }: IQuadOptions = {},
  ) => {
    const isOffScreen =
      x > screenWidth || y > screenHeight || x + width < 0 || y + height < 0;
    if (opacity <= 0.001 || isOffScreen) return;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures.get(name) ?? null);
    gl.uniform4f(uniforms.box, x, y, width, height);
    gl.uniform4f(uniforms.cut, ...cut);
    gl.uniform1f(uniforms.opacity, opacity);
    gl.uniform1f(uniforms.veil, veil);
    gl.uniform1f(uniforms.smear, smear);
    gl.uniform3f(uniforms.ink, ...ink);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    screenWidth = Math.max(1, Math.round(host.clientWidth * ratio));
    screenHeight = Math.max(1, Math.round(host.clientHeight * ratio));
    if (canvas.width !== screenWidth || canvas.height !== screenHeight) {
      canvas.width = screenWidth;
      canvas.height = screenHeight;
    }
    gl.viewport(0, 0, screenWidth, screenHeight);
    gl.uniform2f(uniforms.view, screenWidth, screenHeight);
  };

  const draw = (time: number, isCalm: boolean) => {
    resize();

    // The stage fits into the screen, the sky and the hills fill the rest.
    const isTall = screenHeight > screenWidth;
    const stageWidth = isTall ? 785.4545 : 1280;
    const stageHeight = isTall ? 1396.3636 : 720;
    const shiftX = isTall ? 74.727 : 0;
    const shiftY = isTall ? 250.909 : 0;
    const scale = Math.max(
      Math.min(screenWidth / stageWidth, screenHeight / stageHeight),
      isTall ? 0 : screenWidth / MAX_VISIBLE_WIDTH,
    );
    const left = (screenWidth - stageWidth * scale) / 2;
    const top = (screenHeight - stageHeight * scale) / 2;

    const zoom =
      scale * (isCalm ? 1 : 1 + 0.075 * (1 - Math.min(1, time / 5.4)) ** 2);
    const worldX =
      left + (shiftX + ZOOM_CENTER[0]) * scale - ZOOM_CENTER[0] * zoom;
    const worldY =
      top + (shiftY + ZOOM_CENTER[1]) * scale - ZOOM_CENTER[1] * zoom;
    const inWorld = (
      [x, y, width, height]: Rect,
      moveX = 0,
      moveY = 0,
    ): Rect => [
      worldX + (x + moveX) * zoom,
      worldY + (y + moveY) * zoom,
      width * zoom,
      height * zoom,
    ];

    let camera = 0;
    let cameraSpeed = 0;
    if (!isCalm && time < CAMERA_STOP) {
      camera = (1 - time / CAMERA_STOP) ** 2.25;
      cameraSpeed = (2.25 / CAMERA_STOP) * (1 - time / CAMERA_STOP) ** 1.25;
    } else if (!isCalm) {
      // It breathes a little instead of freezing.
      camera =
        0.011 *
        Math.sin((time - CAMERA_STOP) * 0.95) *
        smoothstep(7.3, 8.7, time);
    }
    const mist = smootherstep(4, 7.2, time);

    const sky = isTall ? 'sky_p' : 'sky_l';
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures.get(sky) ?? null);
    drawQuad(sky, [0, 0, screenWidth, screenHeight]);

    HILLS.forEach((hill, i) => {
      const moveX = camera * HILL_DEPTHS[i];
      const moveY = moveX * 0.08;
      drawQuad(`hill${i}`, inWorld(hill, moveX, moveY), { veil: 0.85 * mist });
      drawQuad(`part${i}`, inWorld(PARTS[i], moveX, moveY));

      FOGS.forEach((fog, n) => {
        if (fog.afterHill !== i) return;
        const start =
          (-worldX / zoom + time * fog.drift - camera * fog.depth + n * 330) /
          fog.period;
        const [thick, thin] = fog.opacity;
        drawQuad(
          `fog${n}`,
          [0, worldY + fog.top * zoom, screenWidth, fog.height * zoom],
          {
            cut: [
              start - Math.floor(start),
              0,
              screenWidth / zoom / fog.period,
              1,
            ],
            opacity: thick + (thin - thick) * mist,
          },
        );
      });
    });

    // The pines right in front of the camera.
    const pinesOpacity = 1 - smootherstep(3.6, 6.4, time);
    const pinesMoveX = camera * PINES_DEPTH;
    const pinesMoveY = camera * 40;
    const drawPines = (place: (rect: Rect) => Rect, isMirrored = false) => {
      for (const [name, rect] of PINES) {
        drawQuad(name, place(rect), {
          cut: isMirrored ? [1, 0, -1, 1] : [0, 0, 1, 1],
          opacity: pinesOpacity,
          smear: (cameraSpeed * PINES_DEPTH * 0.6) / 60 / rect[2],
        });
      }
    };
    if (isTall) {
      const near = 1.45018 * zoom;
      const far = near * 0.88;
      // Mirrored: the same pictures are the other side of the clearing.
      drawPines(
        ([x, y, width, height]) => [
          left + 665.4545 * scale + (-x - width + pinesMoveX) * far,
          top + 501.818 * scale + (y - 60 + pinesMoveY) * far,
          width * far,
          height * far,
        ],
        true,
      );
      drawPines(([x, y, width, height]) => [
        left + 80 * scale + (x + pinesMoveX) * near,
        top + 370.909 * scale + (y - 60 + pinesMoveY) * near,
        width * near,
        height * near,
      ]);
    } else {
      drawPines((rect) => inWorld(rect, pinesMoveX, pinesMoveY));
    }

    drawQuad(isTall ? 'light_p' : 'light_l', [0, 0, screenWidth, screenHeight]);

    const textX = left + (shiftX + (isTall ? -564 : 0)) * scale;
    const textY = top + (shiftY + (isTall ? 301 : 0)) * scale;
    const drawLetter = (
      [cutX, cutY, width, height, x, y]: Letter,
      opacity: number,
      ink: Vec3,
    ) =>
      drawQuad(
        'letters',
        [
          textX + x * scale,
          textY + y * scale,
          width * LETTER_SCALE * scale,
          height * LETTER_SCALE * scale,
        ],
        {
          cut: [
            cutX / atlasWidth,
            cutY / atlasHeight,
            width / atlasWidth,
            height / atlasHeight,
          ],
          opacity,
          ink,
        },
      );
    NAME.forEach((letter, i) => {
      const from = 6 + i * 0.06;
      drawLetter(letter, smoothstep(from, from + 1, time), NAME_INK);
    });
    SUBTITLE.forEach((letter, i) => {
      const from = 6.8 + i * 0.05;
      drawLetter(letter, smoothstep(from, from + 0.8, time), SUBTITLE_INK);
    });
  };

  return {
    draw,
    dispose() {
      for (const texture of textures.values()) gl.deleteTexture(texture);
      // The game needs a context of its own, and phones allow only a few.
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
}

/**
 * Loads the pictures and puts the stage into the host.
 *
 * @returns null when there is no WebGL2, or it was aborted meanwhile
 */
export async function loadIntroStage(
  host: HTMLElement,
  signal: AbortSignal,
): Promise<IIntroStage | null> {
  const pictures = await loadPictures();
  if (signal.aborted) return null;

  const stage = createStage(host, pictures);
  // Everything is in the video memory before the first visible frame.
  stage?.draw(0, false);
  return stage;
}
