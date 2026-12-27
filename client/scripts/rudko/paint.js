/* global document, Path2D */
// Rudko, painted: every layer is built of a colour map, a height map for the
// light and thousands of hairs that follow the form.
export const S = 6,
  PAD = 14,
  VW = 210,
  VH = 212;
const W = (VW + 2 * PAD) * S,
  H = (VH + 2 * PAD) * S;

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const step = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const grid = new Float32Array(256 * 256).map(() => rnd());
const vnoise = (x, y) => {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi;
  const g = (a, b) => grid[((b & 255) << 8) | (a & 255)];
  const u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  return mix(
    mix(g(xi, yi), g(xi + 1, yi), u),
    mix(g(xi, yi + 1), g(xi + 1, yi + 1), u),
    v,
  );
};
const fbm = (x, y) =>
  vnoise(x, y) * 0.5 +
  vnoise(x * 2.1, y * 2.1) * 0.3 +
  vnoise(x * 4.3, y * 4.3) * 0.2;

export const canvas = (w = W, h = H) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const units = (c) => {
  const x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(S, 0, 0, S, PAD * S, PAD * S);
  return x;
};
const paint = (fn) => {
  const c = canvas();
  fn(units(c));
  return c;
};
const blurFill = (x, blur, fn) => {
  x.save();
  x.filter = `blur(${blur * S}px)`;
  fn(x);
  x.restore();
};
const P = (d) => new Path2D(d);

/** Reads a painted canvas by the units of the drawing. */
const sampler = (c) => {
  const d = c.getContext('2d').getImageData(0, 0, W, H).data;
  return (x, y) => {
    const px = clamp(Math.round((x + PAD) * S), 0, W - 1),
      py = clamp(Math.round((y + PAD) * S), 0, H - 1),
      i = (py * W + px) * 4;
    return [d[i], d[i + 1], d[i + 2], d[i + 3] / 255];
  };
};

/** Heights in units, smoothed, then normals. */
const makeNormals = (heightAt, soft = 1) => {
  const w = W >> 1,
    h = H >> 1;
  let a = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      a[y * w + x] = heightAt((x * 2) / S - PAD, (y * 2) / S - PAD);
  for (let k = 0; k < soft; k++) {
    const b = new Float32Array(a);
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        b[i] =
          (a[i] * 4 +
            a[i - 1] * 2 +
            a[i + 1] * 2 +
            a[i - w] * 2 +
            a[i + w] * 2 +
            a[i - w - 1] +
            a[i - w + 1] +
            a[i + w - 1] +
            a[i + w + 1]) /
          16;
      }
    a = b;
  }
  return (ux, uy) => {
    const x = clamp(Math.round(((ux + PAD) * S) / 2), 2, w - 3),
      y = clamp(Math.round(((uy + PAD) * S) / 2), 2, h - 3),
      i = y * w + x,
      k = S / 8;
    const nx = (a[i - 2] - a[i + 2]) * k,
      ny = (a[i - 2 * w] - a[i + 2 * w]) * k,
      l = Math.hypot(nx, ny, 1);
    return [nx / l, ny / l, 1 / l];
  };
};
const KEY = (() => {
  const v = [-0.55, -0.62, 0.62],
    l = Math.hypot(...v);
  return v.map((q) => q / l);
})();
/** Warm key from the upper left, cool sky in the shadow, a warm rim on the right. */
const shade = (rgb, n, { ao = 1, gloss = 0 } = {}) => {
  const d = Math.max(0, n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]);
  const wrap = clamp(
    (n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]) * 0.8 + 0.2,
  );
  const sky = 0.5 - n[1] * 0.35;
  const rim = Math.pow(clamp(1 - n[2]), 2.2) * clamp(n[0] * 1.2 + 0.1);
  const spec = gloss * Math.pow(d, 24);
  return [0, 1, 2].map(
    (i) =>
      clamp(
        (rgb[i] / 255) *
          ao *
          ([1.3, 1.13, 0.92][i] * wrap * 1.04 +
            [0.17, 0.21, 0.31][i] * sky +
            [0.5, 0.37, 0.25][i] * Math.max(0, n[1]) * n[2] +
            [1.1, 0.72, 0.4][i] * rim * 0.9) +
          spec,
      ) * 255,
  );
};

/** Per pixel: colour map, mask and light. */
const surface = (maskC, albedoAt, normalAt, opt = {}) => {
  const c = canvas(),
    x = c.getContext('2d');
  const m = maskC.getContext('2d').getImageData(0, 0, W, H).data,
    o = x.createImageData(W, H);
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      const i = (py * W + px) * 4;
      if (!m[i + 3]) continue;
      const ux = px / S - PAD,
        uy = py / S - PAD;
      const r = shade(albedoAt(ux, uy), normalAt(ux, uy), {
        ao: opt.ao ? opt.ao(ux, uy) : 1,
        gloss: opt.gloss || 0,
      });
      o.data[i] = r[0];
      o.data[i + 1] = r[1];
      o.data[i + 2] = r[2];
      o.data[i + 3] = m[i + 3];
    }
  x.putImageData(o, 0, 0);
  return c;
};

/** Hairs lie like tiles: those nearer to where they grow from cover the next. */
const fur = (
  x,
  {
    n,
    box,
    inside,
    flow,
    len,
    width = 0.32,
    colour,
    normal,
    order,
    alpha = 0.85,
    vary = 0.16,
    wild = 0.22,
    ao,
    tip = 0.18,
  },
) => {
  const hairs = [];
  let guard = 0;
  while (hairs.length < n && guard++ < n * 12) {
    const px = mix(box[0], box[2], rnd()),
      py = mix(box[1], box[3], rnd());
    if (inside(px, py) < 0.5) continue;
    hairs.push([px, py, order(px, py) + gauss() * 3]);
  }
  hairs.sort((a, b) => b[2] - a[2]);
  for (const [px, py] of hairs) {
    const clump = (vnoise(px * 0.45, py * 0.45) - 0.5) * 0.7;
    const a = flow(px, py) + clump * wild * 3 + gauss() * wild,
      L = len(px, py) * (0.65 + rnd() * 0.7),
      bend = gauss() * 0.35;
    const w = width * (0.6 + rnd() * 0.8),
      cx = Math.cos(a),
      sy = Math.sin(a);
    const ex = px + Math.cos(a + bend) * L,
      ey = py + Math.sin(a + bend) * L,
      mx = px + cx * L * 0.55,
      my = py + sy * L * 0.55;
    const nrm = normal(px, py),
      k =
        1 +
        gauss() * vary +
        (vnoise(px * 0.9 + 40, py * 0.9) - 0.5) * vary * 1.6;
    let c = colour(px, py)
      .slice(0, 3)
      .map((v) => clamp(v * k, 0, 255));
    if (rnd() < tip) c = mix3(c, [255, 226, 180], 0.35);
    c = shade(c, nrm, { ao: ao ? ao(px, py) : 1 });
    x.globalAlpha = alpha * (0.6 + rnd() * 0.4);
    x.fillStyle = `rgb(${c.map(Math.round).join()})`;
    x.beginPath();
    x.moveTo(px - sy * w, py + cx * w);
    x.quadraticCurveTo(mx - sy * w * 0.8, my + cx * w * 0.8, ex, ey);
    x.quadraticCurveTo(
      mx + sy * w * 0.8,
      my - cx * w * 0.8,
      px + sy * w,
      py - cx * w,
    );
    x.fill();
  }
  x.globalAlpha = 1;
};
const bump = (x, y, cx, cy, rx, ry, z0, h) => {
  const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  return d < 1 ? z0 + h * Math.sqrt(1 - d) : z0 - (Math.sqrt(d) - 1) * 26;
};
const union = (list, k = 4) => {
  let m = -1e9;
  for (const v of list) m = Math.max(m, v);
  let s = 0;
  for (const v of list) s += Math.exp((v - m) / k);
  return m + k * Math.log(s);
};

const ORANGE = '#c8742d',
  LIGHT = '#e9a964',
  DARK = '#8a3d10',
  WHITE = '#f3e7d6';
const HEAD =
  'M100 62C75 62 58 73 53 91 49 99 40 110 42 123 44 139 62 148 78 151 88 157 112 157 122 151 138 148 156 139 158 123 160 110 151 99 147 91 142 73 125 62 100 62Z';
/** Where the left ear comes through the brim. */
const SLIT = { x: 56.6, y: 71.2, rx: 20.4, ry: 6.2, turn: -0.09 };
export const EYES = [
  [78.5, 107],
  [121.5, 107],
];

const cut = (x) => {
  x.globalCompositeOperation = 'destination-in';
  x.fillRect(-20, -20, 300, 232.5);
  x.globalCompositeOperation = 'source-over';
};

export const layers = {
  head(hasNose = true) {
    seed = 7;
    const mask = paint((x) => x.fill(P(HEAD)));
    const albedo = paint((x) => {
      x.fillStyle = ORANGE;
      x.fillRect(-PAD, -PAD, 300, 300);
      blurFill(x, 5, () => {
        x.fillStyle = LIGHT;
        x.beginPath();
        x.ellipse(78, 108, 17, 14, 0, 0, 7);
        x.ellipse(122, 108, 17, 14, 0, 0, 7);
        x.fill();
        x.globalAlpha = 0.7;
        x.beginPath();
        x.ellipse(58, 132, 14, 12, 0, 0, 7);
        x.ellipse(142, 132, 14, 12, 0, 0, 7);
        x.fill();
      });
      x.strokeStyle = DARK;
      x.lineCap = 'round';
      blurFill(x, 0.9, () => {
        x.globalAlpha = 0.9;
        x.lineWidth = 3.4;
        for (const m of [1, -1]) {
          x.save();
          x.translate(100, 0);
          x.scale(m, 1);
          for (const d of [
            'M3 90C3 80 3 72 2 60',
            'M11 93C10 84 12 74 11 60',
            'M20 94C22 86 24 76 21 62',
            'M31 97C36 90 37 82 32 68',
          ])
            x.stroke(P(d));
          x.lineWidth = 3;
          for (const d of [
            'M35 108C43 109 50 107 58 101',
            'M33 116C42 120 50 120 60 116',
            'M36 127C44 132 50 133 58 130',
            'M44 96C49 95 52 92 53 86',
          ])
            x.stroke(P(d));
          x.restore();
        }
      });
      blurFill(x, 1.8, () => {
        x.fillStyle = WHITE;
        x.fill(
          P(
            'M100 88C104 98 106 106 109 114 120 114 128 122 128 132 127 143 118 153 100 157 82 153 73 143 72 132 72 122 80 114 91 114 94 106 96 98 100 88Z',
          ),
        );
      });
      blurFill(x, 0.8, () => {
        x.strokeStyle = '#fff3df';
        x.lineWidth = 2.2;
        x.globalAlpha = 0.75;
        for (const [ex, ey] of EYES) {
          x.beginPath();
          x.ellipse(ex, ey, 13.5, 12, 0, 0, 7);
          x.stroke();
        }
      });
      blurFill(x, 1, () => {
        x.fillStyle = '#c98a5c';
        x.globalAlpha = 0.45;
        x.beginPath();
        x.ellipse(100, 113, 6, 7, 0, 0, 7);
        x.fill();
      });
    });
    const height = (x, y) => {
      let h = union(
        [
          bump(x, y, 100, 104, 59, 51, 0, 60),
          bump(x, y, 63, 127, 25, 25, 20, 24),
          bump(x, y, 137, 127, 25, 25, 20, 24),
          bump(x, y, 89, 130, 17, 13, 52, 16),
          bump(x, y, 111, 130, 17, 13, 52, 16),
          bump(x, y, 100, 108, 10, 27, 51, 15),
          bump(x, y, 100, 143, 18, 14, 47, 13),
        ],
        8,
      );
      for (const [ex, ey] of EYES)
        h -= 11 * Math.exp(-(((x - ex) / 11) ** 2 + ((y - ey) / 9) ** 2));
      return h;
    };
    const normal = makeNormals(height, 45),
      col = sampler(albedo),
      ins = sampler(mask);
    const inEye = (x, y) =>
      EYES.some(([ex, ey], i) => {
        const s = i ? -1 : 1,
          dx = x - ex,
          dy = y - ey - dx * 0.12 * -s;
        return (dx / 11) ** 2 + (dy / 8.4) ** 2 < 1;
      });
    const ao = (x, y) =>
      (1 - 0.62 * step(99, 80, y - Math.abs(x - 100) * 0.05)) *
      (1 - 0.24 * step(96, 156, x)) *
      (1 - 0.16 * step(148, 160, y)) *
      (1 -
        0.3 *
          Math.exp(
            -(((y - 137.5 - Math.abs(Math.abs(x - 100) - 9) * 0.1) / 1.6) ** 2),
          ) *
          step(21, 14, Math.abs(x - 100))) *
      (1 -
        0.35 *
          EYES.reduce(
            (s, [ex, ey]) =>
              s +
              Math.exp(-(((x - ex) / 14) ** 2 + ((y - ey) / 12) ** 2) * 1.4),
            0,
          ));
    const flow = (x, y) => {
      const dx = x - 100,
        dy = y - 117;
      let a = Math.atan2(dy - (Math.abs(dx) < 14 && y < 112 ? 8 : 0), dx);
      if (y > 122 && Math.abs(dx) < 34) a = Math.atan2(dy * 0.9 + 9, dx * 0.9);
      return a;
    };
    const dist = (x, y) => Math.hypot(x - 100, y - 116);
    const len = (x, y) =>
      mix(1.5, 9.5, step(8, 60, dist(x, y))) * (y > 146 ? 1.25 : 1);
    const c = surface(
      mask,
      (x, y) =>
        col(x, y)
          .slice(0, 3)
          .map((v) => v * 0.62),
      normal,
      { ao },
    );
    const x = units(c),
      box = [40, 60, 160, 158];
    const f = {
      box,
      inside: (a, b) => ins(a, b)[3] * (inEye(a, b) ? 0 : 1),
      flow,
      len,
      colour: col,
      normal,
      order: dist,
      ao,
    };
    fur(x, { ...f, n: 16000, width: 0.55, alpha: 0.75, vary: 0.2 });
    fur(x, { ...f, n: 34000, width: 0.3, alpha: 0.85, vary: 0.2 });
    fur(x, {
      ...f,
      n: 13000,
      width: 0.17,
      alpha: 0.8,
      vary: 0.26,
      tip: 0.55,
      wild: 0.3,
      len: (a, b) => len(a, b) * 1.15,
    });
    // The dark rims and the corners of the eyes.
    for (const [i, [ex, ey]] of EYES.entries()) {
      x.save();
      x.translate(ex, ey);
      if (i) x.scale(-1, 1);
      x.rotate(0.1);
      blurFill(x, 0.7, () => {
        x.fillStyle = '#4a2410';
        x.fill(
          P(
            'M-12-.8C-8.4-7.4-2-9 3.8-7.9 8.6-6.6 11.4-2.9 14 3.9 9.7 4.4 8.3 8.6 1 8.6-5.8 8.6-10.4 4.5-12-.8Z',
          ),
        );
      });
      x.restore();
    }
    if (!hasNose) return c;
    // Nose.
    blurFill(x, 0.5, () => {
      x.fillStyle = '#4c1f18';
      x.fill(
        P(
          'M91.5 119C95 116.5 105 116.5 108.5 119 109 123 103 128 100 128.5 97 128 91 123 91.5 119Z',
        ),
      );
    });
    const nose = paint((q) =>
      q.fill(
        P(
          'M92.3 119.3C95.5 117.3 104.5 117.3 107.7 119.3 108 122.5 103 127 100 127.5 97 127 92 122.5 92.3 119.3Z',
        ),
      ),
    );
    const nn = makeNormals(
      (a, b) =>
        bump(a, b, 100, 121.5, 8.5, 6.5, 0, 8) -
        3 * Math.exp(-(((a - 95.8) / 1.4) ** 2 + ((b - 122.6) / 1.1) ** 2)) -
        3 * Math.exp(-(((a - 104.2) / 1.4) ** 2 + ((b - 122.6) / 1.1) ** 2)) +
        fbm(a * 3, b * 3) * 0.7,
      2,
    );
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(
      surface(
        nose,
        (a, b) =>
          mix3(
            [202, 128, 114],
            [140, 74, 66],
            step(120, 127, b) +
              (Math.hypot((a - 95.8) / 1.5, (b - 122.8) / 1) < 1 ||
              Math.hypot((a - 104.2) / 1.5, (b - 122.8) / 1) < 1
                ? 0.8
                : 0),
          ),
        nn,
        { gloss: 0.12 },
      ),
      0,
      0,
    );
    x.restore();
    blurFill(x, 0.25, () => {
      x.strokeStyle = '#5b2a1c';
      x.lineWidth = 0.9;
      x.lineCap = 'round';
      x.stroke(P('M100 127.5V133'));
    });
    x.fillStyle = '#6b3d22';
    for (const m of [1, -1])
      for (const [a, b] of [
        [14, 128],
        [18, 131],
        [13, 133],
        [21, 127.5],
        [17, 135.5],
        [22, 133],
      ]) {
        x.globalAlpha = 0.6;
        x.beginPath();
        x.arc(100 + m * a, b, 0.55, 0, 7);
        x.fill();
      }
    x.globalAlpha = 1;
    return c;
  },
  /** The left one; the right is its mirror. */
  ear() {
    seed = 11;
    const d =
      'M49 90C42 74 39 55 43 39 44.5 36.5 47 36 49 37.5 61 44 73 55 80 69 77 80 62 90 49 90Z';
    const mask = paint((x) => x.fill(P(d)));
    const inner = sampler(
      paint((x) =>
        blurFill(x, 1.4, () =>
          x.fill(
            P(
              'M55 86C48 73 46 58 47.5 46 57 50 68 60 73.5 70 70 80 63 86 55 86Z',
            ),
          ),
        ),
      ),
    );
    const normal = makeNormals((x, y) => {
        const i = inner(x, y)[3];
        return bump(x, y, 58, 66, 26, 38, 0, 16) - i * 13;
      }, 5),
      ins = sampler(mask);
    const dir = -1.95,
      along = (x, y) => (x - 60) * Math.cos(dir) + (y - 84) * Math.sin(dir);
    const ao = (x, y) =>
      (1 - 0.45 * inner(x, y)[3] * step(48, 80, y)) *
      (1 - 0.35 * step(74, 88, y));
    const col = (x, y) => {
      const i = inner(x, y)[3];
      const o = mix3([200, 116, 45], [138, 62, 18], step(52, 36, y) * 0.75);
      return mix3(
        o,
        mix3([222, 150, 128], [190, 104, 88], step(50, 78, y)),
        step(0.35, 0.8, i),
      );
    };
    const c = surface(mask, (x, y) => col(x, y).map((v) => v * 0.8), normal, {
        ao,
      }),
      x = units(c);
    const f = {
      box: [36, 30, 82, 90],
      flow: () => dir,
      colour: col,
      normal,
      order: along,
      ao,
    };
    fur(x, {
      ...f,
      n: 7000,
      inside: (a, b) => ins(a, b)[3] * (inner(a, b)[3] < 0.45 ? 1 : 0),
      len: () => 4.2,
      width: 0.3,
    });
    fur(x, {
      ...f,
      n: 2600,
      inside: (a, b) => ins(a, b)[3] * (inner(a, b)[3] < 0.3 ? 1 : 0),
      len: () => 5.5,
      width: 0.18,
      tip: 0.6,
    });
    // Long light hairs that grow from the inner edge across the hollow.
    const root = (b) => mix(45, 55, step(44, 84, b));
    fur(x, {
      ...f,
      n: 130,
      box: [44, 50, 62, 80],
      inside: (a, b) => (a > root(b) - 1 && a < root(b) + 5 ? 1 : 0),
      flow: (a, b) => -0.95 + (b - 70) * 0.012,
      len: () => 15,
      width: 0.26,
      colour: () => [240, 214, 182],
      ao: () => 1,
      wild: 0.2,
      order: (a) => a,
      alpha: 0.8,
    });
    fur(x, {
      ...f,
      n: 90,
      box: [56, 72, 74, 80],
      inside: () => 1,
      flow: () => -1.75,
      len: () => 13,
      width: 0.26,
      colour: () => [238, 208, 174],
      ao: () => 0.95,
      order: (a, b) => -b,
      alpha: 0.75,
    });
    x.globalCompositeOperation = 'source-atop';
    blurFill(x, 2.2, () => {
      x.fillStyle = 'rgba(24,10,3,.75)';
      x.fill(P('M40 80C52 73 70 69 84 69V100H40Z'));
    });
    x.globalCompositeOperation = 'destination-out';
    blurFill(x, 0.25, () => x.fill(P('M30 85C48 83 68 80 90 75V110H30Z')));
    x.globalCompositeOperation = 'source-over';
    return c;
  },
  hat() {
    seed = 13;
    const crown = P(
      'M71 69C69 42 79 23 100 23S131 42 129 69C113 75 87 75 71 69Z',
    );
    const brim = P(
      'M19 80C22 62 58 55.5 100 55.5S178 62 181 80C182 90 164 87 149 84 118 78 82 78 51 84 36 87 18 90 19 80Z',
    );
    const mask = paint((x) => {
      x.fill(crown);
      x.fill(brim);
    });
    const inBrim = sampler(paint((x) => x.fill(brim)));
    const col = (x, y) => {
      const b = inBrim(x, y)[3] > 0.5;
      const t = fbm(x * 0.35, y * 0.35);
      let c = mix3([222, 184, 112], [176, 128, 62], t);
      if (b) {
        const r = Math.hypot((x - 100) / 3.6, (y - 66) * 1.05);
        c = c.map((v) => v * (0.82 + 0.18 * Math.sin(r * 2.6)));
      } else {
        c = c.map(
          (v) =>
            v *
            (0.84 + 0.16 * Math.sin((y + ((x - 100) / 11) ** 2 * 0.9) * 2.1)),
        );
      }
      return c;
    };
    const normal = makeNormals((x, y) => {
      const cr =
        bump(x, y, 100, 66, 30.5, 45, 12, 40) -
        7 * Math.exp(-(((x - 100) / 6) ** 2 + ((y - 30) / 11) ** 2));
      const br =
        14 +
        13 * Math.exp(-(((y - 70 - ((x - 100) / 40) ** 2 * 1.5) / 7) ** 2)) -
        (Math.abs(x - 100) / 80) ** 2 * 16;
      return inBrim(x, y)[3] > 0.5 ? br : cr;
    }, 3);
    const ao = (x, y) =>
      inBrim(x, y)[3] > 0.5
        ? 1 -
          0.45 *
            Math.exp(-(((y - 58) / 4) ** 2)) *
            step(40, 26, Math.abs(x - 100))
        : 1 - 0.35 * step(60, 70, y);
    const c = surface(mask, (x, y) => col(x, y).map((v) => v * 0.85), normal, {
        ao,
      }),
      x = units(c),
      ins = sampler(mask);
    // Plaits of straw: short crossing stems in rows.
    const stems = (n, box, test, angle, L) => {
      for (let i = 0; i < n; i++) {
        const px = mix(box[0], box[2], rnd()),
          py = mix(box[1], box[3], rnd());
        if (!test(px, py)) continue;
        const a = angle(px, py) + (rnd() < 0.5 ? 0.42 : -0.42) + gauss() * 0.12,
          l = L * (0.7 + rnd() * 0.6),
          k = 0.72 + rnd() * 0.65;
        const q = shade(
          col(px, py).map((v) => clamp(v * k * 1.05, 0, 255)),
          normal(px, py),
          { ao: ao(px, py) },
        );
        x.strokeStyle = `rgb(${q.map(Math.round).join()})`;
        x.globalAlpha = 0.75;
        x.lineWidth = 0.35 + rnd() * 0.35;
        x.beginPath();
        x.moveTo(px - Math.cos(a) * l, py - Math.sin(a) * l);
        x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
        x.stroke();
      }
      x.globalAlpha = 1;
    };
    x.save();
    x.clip(
      P(
        'M71 69C69 42 79 23 100 23S131 42 129 69C113 75 87 75 71 69Z M19 80C22 62 58 55.5 100 55.5S178 62 181 80C182 90 164 87 149 84 118 78 82 78 51 84 36 87 18 90 19 80Z',
      ),
    );
    stems(
      9000,
      [62, 22, 138, 72],
      (a, b) => ins(a, b)[3] > 0.5 && inBrim(a, b)[3] < 0.5,
      (a) => (a - 100) * 0.012,
      1.7,
    );
    const band = P(
      'M70.6 65C70 59 70.2 55 71.2 50 90 55 110 55 128.8 50 129.8 55 130 59 129.4 65 112 71.5 88 71.5 70.6 65Z',
    );
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    const bm = paint((q) => q.fill(band));
    const bn = makeNormals(
      (a, b) =>
        bump(a, b, 100, 62, 38, 60, 0, 34) +
        Math.sin(b * 1.1 + a * 0.08) * 0.25 +
        fbm(a * 2, b * 2) * 0.5,
      2,
    );
    x.drawImage(
      surface(
        bm,
        (a, b) => {
          const k = 0.85 + 0.25 * vnoise(a * 5, b * 5);
          return [112 * k, 40 * k, 30 * k];
        },
        bn,
        { ao: (a, b) => 1 - 0.5 * step(58, 66, b) },
      ),
      0,
      0,
    );
    x.restore();
    x.save();
    x.clip(brim);
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(
      surface(
        paint((q) => q.fill(brim)),
        (a, b) => col(a, b).map((v) => v * 0.85),
        normal,
        { ao },
      ),
      0,
      0,
    );
    x.restore();
    stems(
      17000,
      [22, 56, 178, 87],
      (a, b) => inBrim(a, b)[3] > 0.5,
      (a, b) => Math.atan2((b - 66) * 0 + ((a - 100) / 76) * 8, 76) * 1.2,
      2.1,
    );
    blurFill(x, 0.8, () => {
      x.strokeStyle = '#5f3d17';
      x.globalAlpha = 0.5;
      x.lineWidth = 1.4;
      x.stroke(brim);
    });
    x.restore();
    x.restore();
    // What the ears shade: the crown on the left, the brim on the right.
    x.globalCompositeOperation = 'source-atop';
    blurFill(x, 2.4, () => {
      x.fillStyle = 'rgba(28,12,2,.6)';
      x.fill(P('M70 72C72 60 76 50 80 42 86 52 86 64 84 74Z'));
      x.fill(P('M150 82C156 72 164 66 174 66 180 72 178 80 172 84Z'));
      x.globalAlpha = 0.5;
      x.fill(P('M126 74C130 70 134 66 138 62L144 78Z'));
    });
    x.globalCompositeOperation = 'source-over';
    for (const m of [1, -1]) {
      x.save();
      x.translate(100, 0);
      x.scale(m, 1);
      x.translate(SLIT.x - 100, SLIT.y);
      x.rotate(SLIT.turn);
      const ring = (k) => {
        x.beginPath();
        x.ellipse(0, 0, SLIT.rx + k, SLIT.ry + k * 0.8, 0, 0, 7);
      };
      blurFill(x, 1.1, () => {
        x.fillStyle = 'rgba(40,20,4,.8)';
        ring(2.8);
        x.fill();
      });
      x.fillStyle = '#6d4a1c';
      ring(1.9);
      x.fill();
      for (let i = 0; i < 230; i++) {
        const t = (i / 230) * Math.PI * 2,
          lit = clamp(
            0.62 + 0.42 * Math.sin(t) + gauss() * 0.16 - m * Math.cos(t) * 0.12,
          );
        x.strokeStyle = `rgb(${[250, 214, 138].map((v) => Math.round(v * lit)).join()})`;
        x.lineWidth = 0.5;
        const px = (k) => [
          Math.cos(t + k * 0.05) * (SLIT.rx + k * 1.9),
          Math.sin(t + k * 0.05) * (SLIT.ry + k * 1.5),
        ];
        x.beginPath();
        x.moveTo(...px(0));
        x.lineTo(...px(1));
        x.stroke();
      }
      const g = x.createLinearGradient(0, -SLIT.ry, 0, SLIT.ry);
      g.addColorStop(0, '#0d0602');
      g.addColorStop(1, '#2c160a');
      x.fillStyle = g;
      ring(0);
      x.fill();
      x.restore();
    }
    // Loose straws at the edge.
    for (let i = 0; i < 90; i++) {
      const t = rnd() * Math.PI,
        ex = 100 - Math.cos(t) * 80,
        ey = 86 - Math.sin(t) * 5;
      if (inBrim(ex, ey - 3)[3] < 0.5) continue;
      x.strokeStyle = `rgba(${200 + rnd() * 40},${160 + rnd() * 30},95,.8)`;
      x.lineWidth = 0.3;
      x.beginPath();
      x.moveTo(ex, ey - 1);
      x.lineTo(ex + gauss() * 4, ey + 1 + rnd() * 2.5);
      x.stroke();
    }
    // A fly for trout in the band.
    for (let i = 0; i < 70; i++) {
      const a = -0.7 + gauss() * 0.35,
        l = 6 + rnd() * 6;
      x.strokeStyle = ['#d8d2c4', '#a89a80', '#7d2a1c', '#c2502f'][
        Math.floor(rnd() * 4)
      ];
      x.globalAlpha = 0.8;
      x.lineWidth = 0.3;
      x.beginPath();
      x.moveTo(119 + gauss(), 61 + gauss());
      x.quadraticCurveTo(
        119 + Math.cos(a) * l * 0.6,
        60 + Math.sin(a) * l * 0.6 - 0.8,
        119 + Math.cos(a) * l,
        61 + Math.sin(a) * l,
      );
      x.stroke();
    }
    x.globalAlpha = 1;
    x.strokeStyle = '#2b2420';
    x.lineWidth = 0.7;
    x.stroke(
      P(
        'M113 62.5C116 62 119 61.5 121 60M113 62.5C110.5 63.5 111 66.5 113.5 66',
      ),
    );
    x.strokeStyle = '#c9a24a';
    x.lineWidth = 1.7;
    x.stroke(P('M115 62.3 120 60.7'));
    return c;
  },
  body() {
    seed = 17;
    const chest = P(
      'M70 140H130C128 165 122 190 121 214H79C78 190 72 165 70 140Z',
    );
    const c = canvas(),
      x = units(c);
    const bodyH = (a, b) =>
      union(
        [
          bump(a, b, 100, 204, 64, 64, 6, 54),
          bump(a, b, 33, 206, 21, 50, 8, 30),
          bump(a, b, 167, 206, 21, 50, 8, 30),
        ],
        3,
      );
    const furN = makeNormals(
      (a, b) => bodyH(a, b) + bump(a, b, 100, 176, 26, 44, 20, 20) * 0.7,
      4,
    );
    const cm = paint((q) => {
        q.fill(chest);
      }),
      ci = sampler(cm);
    const cAo = (a, b) =>
      (1 - 0.74 * step(174, 148, b)) *
      (1 - 0.18 * step(92, 124, a)) *
      (1 - 0.4 * step(12, 26, Math.abs(a - 100)));
    const cCol = (a, b) =>
      mix3(
        [243, 230, 212],
        [214, 160, 104],
        step(12, 28, Math.abs(a - 100) + (vnoise(a * 0.3, b * 0.2) - 0.5) * 8) *
          0.8,
      );
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(
      surface(cm, (a, b) => cCol(a, b).map((v) => v * 0.6), furN, { ao: cAo }),
      0,
      0,
    );
    x.restore();
    const cf = {
      box: [68, 138, 132, 214],
      inside: (a, b) => ci(a, b)[3],
      flow: (a) => Math.PI / 2 - (a - 100) * 0.014,
      colour: cCol,
      normal: furN,
      order: (a, b) => b,
      ao: cAo,
    };
    fur(x, {
      ...cf,
      n: 5500,
      len: () => 11,
      width: 0.55,
      alpha: 0.7,
      wild: 0.26,
    });
    fur(x, { ...cf, n: 8000, len: () => 10, width: 0.28, wild: 0.3 });
    fur(x, {
      ...cf,
      n: 2500,
      len: () => 12,
      width: 0.17,
      tip: 0.6,
      wild: 0.36,
    });
    // The vest.
    const halves =
      'M66 144C42 151 25 178 20 214H84C85 188 80 164 72 143Z M134 144C158 151 175 178 180 214H116C115 188 120 164 128 143Z';
    const vm = paint((q) => q.fill(P(halves)));
    const relief = sampler(
      paint((q) => {
        q.fillStyle = '#000';
        q.fillRect(-20, -20, 300, 300);
        const put = (v, bl, d) =>
          blurFill(q, bl, () => {
            q.fillStyle = `rgb(${v},${v},${v})`;
            q.fill(P(d));
          });
        for (const m of [1, -1]) {
          q.save();
          q.translate(100, 0);
          q.scale(m, 1);
          put(120, 0.7, 'M31 182H60C62 194 62 204 62 214H30Z');
          put(
            205,
            0.6,
            'M29 175C40 174 52 174 60 176L62 187C54 191 38 191 29 187Z',
          );
          put(
            150,
            0.8,
            'M27 143C35 162 38 186 16 214H22C40 190 40 162 33 144Z',
          );
          put(
            190,
            0.7,
            'M28 142C24 158 19 184 16 214H23C26 186 30 160 36 144Z',
          );
          q.restore();
        }
      }),
    );
    const vn = makeNormals((a, b) => {
      const s = Math.abs(a - 100);
      const fold =
        Math.sin(s * 0.33 + b * 0.16 + fbm(a * 0.06, b * 0.06) * 7) *
        1.1 *
        step(24, 44, s);
      return (
        bodyH(a, b) +
        (relief(a, b)[0] / 255) * 5.5 +
        fold +
        fbm(a * 0.25, b * 0.25) * 1.4 +
        (vnoise(a * 4.2, b * 4.2) - 0.5) * 0.28
      );
    }, 2);
    const vCol = (a, b) => {
      const k =
        0.8 +
        0.28 * fbm(a * 0.12, b * 0.12) +
        0.12 * (vnoise(a * 7, b * 7) - 0.5) +
        0.05 * Math.sin((a + b) * 9) +
        0.05 * Math.sin((a - b) * 9);
      return [104 * k, 108 * k, 72 * k];
    };
    const pawShade = (a, b) =>
      Math.max(
        ...[75, 131].map((q) =>
          Math.exp(-(((a - q) / 17) ** 4 + ((b - 205) / 17) ** 4)),
        ),
      );
    const vAo = (a, b) =>
      (1 - 0.72 * step(172, 146, b - Math.abs(a - 104) * 0.12)) *
      (1 - 0.24 * step(96, 176, a)) *
      (1 - 0.6 * pawShade(a, b)) *
      (0.72 + 0.28 * step(0.05, 0.4, relief(a, b)[0] / 255 + 0.28));
    const vc = surface(vm, vCol, vn, { ao: vAo }),
      v = units(vc);
    v.save();
    v.clip(P(halves));
    v.lineCap = 'round';
    for (const m of [1, -1]) {
      v.save();
      v.translate(100, 0);
      v.scale(m, 1);
      blurFill(v, 0.35, () => {
        v.strokeStyle = '#1c1f10';
        v.globalAlpha = 0.75;
        v.lineWidth = 0.7;
        for (const d of [
          'M29 187C38 191 54 191 62 187',
          'M31 188V214',
          'M61 188 62 214',
          'M29 175C40 174 52 174 60 176',
          'M23 214C26 186 30 160 36 144',
        ])
          v.stroke(P(d));
      });
      v.globalAlpha = 0.7;
      v.strokeStyle = '#b9b78d';
      v.lineWidth = 0.4;
      v.setLineDash([1.5, 1.1]);
      for (const d of [
        'M31 185.5C39 189 53 189 60.5 185.5',
        'M30.5 177C40 175.8 52 175.8 59 177.5',
        'M33 190V214',
        'M25 214C28 186 32 162 38 146',
      ])
        v.stroke(P(d));
      v.setLineDash([]);
      v.globalAlpha = 1;
      const g = v.createRadialGradient(44.5, 184, 0.2, 45, 184.5, 2.2);
      g.addColorStop(0, '#fff0b8');
      g.addColorStop(0.5, '#b08d43');
      g.addColorStop(1, '#4b3713');
      v.fillStyle = g;
      v.beginPath();
      v.arc(45, 184.5, 1.9, 0, 7);
      v.fill();
      v.strokeStyle = '#8d8567';
      v.lineWidth = 1.3;
      v.setLineDash([0.6, 0.6]);
      v.stroke(P('M17 214C20 184 25 158 29 143'));
      v.setLineDash([]);
      v.restore();
    }
    v.restore();
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.shadowColor = 'rgba(20,8,2,.65)';
    x.shadowBlur = 3 * S;
    x.drawImage(vc, 0, 0);
    x.restore();
    // Fur over the collar.
    fur(x, {
      ...cf,
      box: [60, 140, 140, 153],
      n: 4200,
      len: () => 11,
      width: 0.3,
      flow: (a) => Math.PI / 2 - (a - 100) * 0.03,
      inside: () => 1,
      order: (a, b) => b,
    });
    cut(x);
    return c;
  },
  tail() {
    seed = 19;
    const pts = [];
    const b = (t, p) => {
      const u = 1 - t;
      return [0, 1].map(
        (i) =>
          u ** 3 * p[0][i] +
          3 * u * u * t * p[1][i] +
          3 * u * t * t * p[2][i] +
          t ** 3 * p[3][i],
      );
    };
    for (let i = 0; i <= 60; i++)
      pts.push(
        b(i / 60, [
          [146, 206],
          [182, 208],
          [195, 184],
          [189, 160],
        ]),
      );
    for (let i = 1; i <= 40; i++)
      pts.push(
        b(i / 40, [
          [189, 160],
          [186, 146],
          [187, 134],
          [196, 124],
        ]),
      );
    const at = (x, y) => {
      let m = 1e9,
        k = 0;
      pts.forEach((p, i) => {
        const d = Math.hypot(x - p[0], y - p[1]);
        if (d < m) {
          m = d;
          k = i;
        }
      });
      return [m, k];
    };
    const R = (k) => 9.5 - 1.8 * (k / 100) + 1.2 * Math.sin((k / 100) * 3.1);
    const mask = paint((x) =>
        pts.forEach((p, i) => {
          x.beginPath();
          x.arc(p[0], p[1], R(i) - 1, 0, 7);
          x.fill();
        }),
      ),
      ins = sampler(mask);
    const cache = new Map(),
      near = (x, y) => {
        const q = `${Math.round(x * 2)},${Math.round(y * 2)}`;
        let v = cache.get(q);
        if (!v) cache.set(q, (v = at(x, y)));
        return v;
      };
    const normal = makeNormals((x, y) => {
      if (x < 135 || y < 105) return 0;
      const [d, k] = near(x, y);
      return 1.3 * Math.sqrt(Math.max(0, R(k) ** 2 - d * d));
    }, 6);
    const col = (x, y) => {
      const [, k] = near(x, y);
      const s = Math.sin(k * 0.44 + (vnoise(x * 0.5, y * 0.5) - 0.5) * 1.6);
      return k > 92
        ? [120, 52, 16]
        : mix3([214, 134, 62], [134, 60, 18], step(0.15, 0.6, s));
    };
    const flow = (x, y) => {
      const [d, k] = near(x, y),
        p = pts[Math.min(k, 99)],
        q = pts[Math.min(k + 1, 100)];
      const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const side = Math.sign(
        (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]),
      );
      return a + side * 0.5 * (d / 9);
    };
    const ao = (x) => 0.86 * (1 - 0.6 * step(172, 150, x));
    const c = surface(mask, (x, y) => col(x, y).map((v) => v * 0.6), normal, {
        ao,
      }),
      x = units(c);
    const f = {
      box: [138, 110, 208, 214],
      inside: (a, q) => ins(a, q)[3],
      flow,
      len: () => 8,
      colour: col,
      normal,
      order: (a, q) => -near(a, q)[1],
      ao,
    };
    fur(x, { ...f, n: 6000, width: 0.5, alpha: 0.75 });
    fur(x, { ...f, n: 12000, width: 0.28 });
    fur(x, { ...f, n: 4000, width: 0.16, tip: 0.6, len: () => 9.5, wild: 0.3 });
    cut(x);
    return c;
  },
  /** The right paw; the left is its mirror. */
  paw() {
    seed = 23;
    const d = 'M112 213C109 199 113 187 127 186 142 187 147 199 144 213Z';
    const mask = paint((x) => x.fill(P(d))),
      ins = sampler(mask);
    const toes = [
      [116.5, 205, 6, 9],
      [124, 207, 6, 9.5],
      [132, 207, 6, 9.5],
      [139.5, 205, 6, 9],
    ];
    const normal = makeNormals(
      (x, y) =>
        union(
          [
            bump(x, y, 128, 200, 17, 16, 0, 19),
            ...toes.map(([a, b, r, q]) => bump(x, y, a, b, r, q, 10, 9)),
          ],
          1.2,
        ),
      3,
    );
    const col = (x, y) =>
      mix3(
        [206, 124, 54],
        [246, 234, 218],
        step(188, 197, y + (vnoise(x * 0.5, 3) - 0.5) * 6),
      );
    const gap = (x, y) =>
      [120.3, 128, 135.7].reduce(
        (s, g) => s + Math.exp(-(((x - g) / 0.9) ** 2)) * step(199, 205, y),
        0,
      );
    const ao = (x, y) =>
      (1 - 0.6 * clamp(gap(x, y))) * (1 - 0.35 * step(207, 214, y));
    const c = surface(mask, (x, y) => col(x, y).map((v) => v * 0.7), normal, {
        ao,
      }),
      x = units(c);
    const f = {
      box: [108, 184, 148, 213],
      inside: (a, b) => ins(a, b)[3],
      flow: (a) => Math.PI / 2 - (a - 128) * 0.03,
      colour: col,
      normal,
      order: (a, b) => b,
      ao,
      len: (a, b) => mix(5.5, 2.6, step(192, 206, b)),
    };
    fur(x, { ...f, n: 3500, width: 0.4, alpha: 0.7 });
    fur(x, { ...f, n: 7000, width: 0.23 });
    fur(x, { ...f, n: 1800, width: 0.14, tip: 0.6 });
    cut(x);
    return c;
  },
  /** The upper lid: a patch of short fur with a dark edge. */
  lid() {
    const mask = paint((x) =>
        x.fill(P('M84 84H118V113.5C107 118.5 95 118.5 84 113.5Z')),
      ),
      ins = sampler(mask),
      normal = makeNormals((x, y) => bump(x, y, 101, 108, 18, 16, 0, 12), 2),
      col = (x, y) => mix3([190, 106, 44], [214, 146, 84], step(100, 117, y));
    const c = surface(mask, (x, y) => col(x, y).map((v) => v * 0.75), normal),
      x = units(c);
    fur(x, {
      box: [84, 84, 118, 116],
      inside: (a, b) => ins(a, b)[3],
      flow: (a) => -Math.PI / 2 + (a - 101) * 0.05,
      len: () => 3,
      colour: col,
      normal,
      order: (a, b) => -b,
      n: 6000,
      width: 0.25,
    });
    blurFill(x, 0.35, () => {
      x.strokeStyle = '#1d0c06';
      x.lineWidth = 1.9;
      x.stroke(P('M84 113.5C95 118.5 107 118.5 118 113.5'));
    });
    return c;
  },
  /** An eye without the pupil, round (100, 100). */
  eye() {
    const c = canvas(),
      x = units(c),
      id = x.createImageData(W, H);
    for (let py = 0; py < H; py++)
      for (let px = 0; px < W; px++) {
        const a = px / S - PAD - 100,
          b = py / S - PAD - 100,
          r = Math.hypot(a, b);
        if (r > 14) continue;
        const t = Math.atan2(b, a),
          i = (py * W + px) * 4;
        const fib =
          0.72 +
          0.5 *
            vnoise(t * 14 + 50, r * 0.35) *
            vnoise(t * 31 + 90, r * 0.7 + 9) *
            2;
        let q = mix3(
          [214, 164, 66],
          [128, 138, 62],
          step(3.5, 9.5, r + (vnoise(t * 5 + 20, 2) - 0.5) * 3),
        );
        q = q.map((v) => v * fib);
        q = mix3(q, [44, 40, 16], step(9.2, 11.6, r));
        const lit = 0.55 + 0.7 * step(-6, 9, b) * (1 - 0.3 * step(8, 12, r));
        q = q.map((v) => clamp(v * lit, 0, 255));
        q = mix3(q, [14, 8, 5], 0.85 * step(-1, -7.5, b));
        id.data.set([...q, 255], i);
      }
    x.putImageData(id, 0, 0);
    return c;
  },
  /** The wet shine over the pupil: the sky, the shore and a spark. */
  shine() {
    const c = canvas(),
      x = units(c);
    blurFill(x, 0.5, () => {
      x.fillStyle = 'rgba(196,216,232,.2)';
      x.fill(
        P(
          'M91.5 99C92 93.5 96 91.5 101 91.5 106 91.7 108 93.5 109 97 103 96 97 96.5 91.5 99Z',
        ),
      );
    });
    blurFill(x, 0.25, () => {
      x.fillStyle = '#fffdf6';
      x.beginPath();
      x.ellipse(96, 96.6, 1.9, 1.6, -0.5, 0, 7);
      x.fill();
    });
    blurFill(x, 0.7, () => {
      x.strokeStyle = 'rgba(255,214,150,.55)';
      x.lineWidth = 1.3;
      x.stroke(P('M94 106C98 108.5 103 108.5 107 105.5'));
    });
    return c;
  },
  smile: () =>
    mouth(
      'M100 132.5C97 138.5 88 139.5 82.5 135.5M100 132.5C103 138.5 112 139.5 117.5 135.5',
    ),
  frown: () =>
    mouth('M100 132.5C96 134 89 136 85 140M100 132.5C104 134 111 136 115 140'),
  whiskers() {
    return paint((x) => {
      x.fillStyle = 'rgba(255,248,235,.92)';
      for (const m of [1, -1])
        for (const [ax, ay, cx, cy, bx, by] of [
          [80, 128, 62, 121, 26, 124],
          [79, 131, 58, 129, 27, 137],
          [81, 134, 64, 135, 38, 148],
          [83, 126, 70, 116, 44, 112],
        ]) {
          const X = (v) => (m > 0 ? v : 200 - v);
          x.beginPath();
          x.moveTo(X(ax), ay - 0.4);
          x.quadraticCurveTo(X(cx), cy - 0.32, X(bx), by);
          x.quadraticCurveTo(X(cx), cy + 0.32, X(ax), ay + 0.4);
          x.fill();
        }
    });
  },
};

const mouth = (d) =>
  paint((x) =>
    blurFill(x, 0.22, () => {
      x.lineCap = 'round';
      x.strokeStyle = '#4a2414';
      x.lineWidth = 1.3;
      x.stroke(P(d));
    }),
  );

/** The upper lip: it covers the back of a fish in the mouth. */
export const cutLip = (head) =>
  paint((x) => {
    blurFill(x, 0.7, () => {
      x.beginPath();
      x.ellipse(90, 128.5, 13, 7.5, 0, 0, 7);
      x.ellipse(110, 128.5, 13, 7.5, 0, 0, 7);
      x.ellipse(100, 122, 11, 8, 0, 0, 7);
      x.fill();
    });
    x.globalCompositeOperation = 'source-in';
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(head, 0, 0);
  });

/** The muzzle with the nose: it shifts a little over the same fur. */
export const cutMuzzle = (head) =>
  paint((x) => {
    blurFill(x, 1.5, () => {
      x.beginPath();
      x.ellipse(89, 130, 14.5, 9, 0, 0, 7);
      x.ellipse(111, 130, 14.5, 9, 0, 0, 7);
      x.ellipse(100, 122, 11, 8, 0, 0, 7);
      x.fill();
    });
    x.globalCompositeOperation = 'source-in';
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(head, 0, 0);
  });

/** The part of the brim before the ears. */
export const cutBrim = (hat) =>
  paint((x) => {
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(hat, 0, 0);
    x.restore();
    x.globalCompositeOperation = 'destination-in';
    x.beginPath();
    for (const m of [1, -1]) {
      x.save();
      x.translate(100, 0);
      x.scale(m, 1);
      x.translate(SLIT.x - 100, SLIT.y);
      x.rotate(SLIT.turn);
      x.moveTo(-SLIT.rx, 0);
      x.ellipse(0, 0, SLIT.rx, SLIT.ry, 0, Math.PI, 0, true);
      x.lineTo(SLIT.rx + 5, 24);
      x.lineTo(-SLIT.rx - 6, 24);
      x.closePath();
      x.restore();
    }
    x.fill();
  });

/** The eyes and the lids move behind these holes. */
export const cutEyes = (head) =>
  paint((x) => {
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(head, 0, 0);
    x.restore();
    x.globalCompositeOperation = 'destination-out';
    for (const [i, [ex, ey]] of EYES.entries()) {
      x.save();
      x.translate(ex, ey);
      if (i) x.scale(-1, 1);
      x.rotate(0.1);
      blurFill(x, 0.18, () =>
        x.fill(
          P(
            'M-11.2-.6C-8-6.8-2-8.4 3.5-7.3 8-6 10.5-2.6 12.5 3.3 9 4 7.8 8 1 8-5.5 8-9.8 4.3-11.2-.6Z',
          ),
        ),
      );
      x.restore();
    }
  });

/** Cuts the empty edges off and gives the place in the units of the drawing. */
export const crop = (c, scale) => {
  const d = c.getContext('2d').getImageData(0, 0, W, H).data;
  let l = W,
    t = H,
    r = 0,
    b = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (d[(y * W + x) * 4 + 3] > 6) {
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
  const q = S;
  l = Math.floor(l / q) * q;
  t = Math.floor(t / q) * q;
  r = Math.min(W, Math.ceil((r + 1) / q) * q);
  b = Math.min(H, Math.ceil((b + 1) / q) * q);
  const o = canvas(((r - l) * scale) | 0, ((b - t) * scale) | 0),
    x = o.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(c, l, t, r - l, b - t, 0, 0, o.width, o.height);
  return {
    canvas: o,
    box: [l / S - PAD, t / S - PAD, (r - l) / S, (b - t) / S],
  };
};

export const exportAll = () => {
  const made = Object.fromEntries(
    Object.entries(layers).map(([k, f]) => [k, f()]),
  );
  made.lip = cutLip(made.head);
  made.muzzle = cutMuzzle(made.head);
  made.brim = cutBrim(made.hat);
  made.head = cutEyes(layers.head(false));
  return Object.fromEntries(
    Object.entries(made).map(([k, c]) => [
      k,
      crop(c, k === 'eye' || k === 'shine' ? 1 : 0.5),
    ]),
  );
};
