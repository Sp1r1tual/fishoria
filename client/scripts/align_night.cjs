/**
 * A day and a night picture of a lake go over into each other, so the shore has
 * to be in the same place on both. This finds how to cut a night picture for
 * its shore to lie on the shore of the day, and cuts it: nothing is stretched.
 *
 *   npm run align:night              only measures all the lakes
 *   npm run align:night -- --write   cuts those that do not match
 *   npm run align:night -- canal     only the pictures with this in their name
 *
 * What is already cut matches, so it can be run again. Stars of a cut picture
 * move, and so have to do those in skies.config.ts: the command prints how.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ASSETS = path.join(__dirname, '../src/assets');
const LOCATIONS = path.join(ASSETS, 'locations');
const THUMBNAILS = path.join(ASSETS, 'thumbnails');
const THUMBNAIL_WIDTH = 480;
const QUALITY = { picture: 88, thumbnail: 80 };

/** Pictures are compared at this size. */
const SIZE = { width: 500, height: 1000 };
/** The shore is somewhere here on every lake, in shares of the height. */
const SHORE = { from: 0.38, to: 0.62 };
/** Every part of the shore is compared on its own. */
const PARTS = 5;

const MAX_ZOOM = 1.085;
/** A bigger cut has to be worth it. */
const ZOOM_PRICE = 0.8;
/** Below this the difference is not seen. */
const MIN_GAIN = 0.03;

/** Edges that lie flat, whatever the light is: a shore, a skyline. */
async function readEdges(file) {
  const { width, height } = SIZE;
  const read = (image) =>
    image.greyscale().raw().toBuffer({ resolveWithObject: true });
  const source = fs.readFileSync(file);
  const small = () => sharp(source).resize(width, height, { fit: 'fill' });
  const [{ data }, { data: around }] = await Promise.all([
    read(small()),
    read(small().blur(10)),
  ]);

  const edges = new Float32Array(width * height);
  for (let i = width; i < edges.length - width; i++) {
    edges[i] = Math.abs(data[i + width] - data[i - width]) / (around[i] + 15);
  }
  const limit =
    Float32Array.from(edges).sort()[Math.floor(edges.length * 0.993)];
  const bytes = Uint8Array.from(edges, (edge) =>
    Math.round(Math.min(1, edge / limit) * 255),
  );
  const soft = await read(
    sharp(bytes, { raw: { width, height, channels: 1 } }).blur(1.5),
  );
  const { channels } = soft.info;
  return Float32Array.from(edges, (_, i) => soft.data[i * channels]);
}

/** From -1 to 1. */
function correlate(a, b) {
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
  const [meanA, meanB] = [mean(a), mean(b)];
  let [both, ownA, ownB] = [0, 0, 0];
  for (let i = 0; i < a.length; i++) {
    const [x, y] = [a[i] - meanA, b[i] - meanB];
    both += x * y;
    ownA += x * x;
    ownB += y * y;
  }
  return both / (Math.sqrt(ownA * ownB) || 1);
}

const top = Math.round(SHORE.from * SIZE.height);
const rows = Math.round(SHORE.to * SIZE.height) - top;
const columns = SIZE.width / PARTS;

/** `cut`: how many times the night is enlarged, and what is cut off first. */
function getMatch(day, night, { zoom, left, up }) {
  const { width, height } = SIZE;
  let match = 0;
  for (let part = 0; part < PARTS; part++) {
    const a = new Float32Array(rows * columns);
    const b = new Float32Array(rows * columns);
    const lines = [new Float32Array(rows), new Float32Array(rows)];
    for (let row = 0; row < rows; row++) {
      const y = Math.round((top + row) / zoom + up * height);
      for (let column = 0; column < columns; column++) {
        const x = part * columns + column;
        const i = row * columns + column;
        a[i] = day[(top + row) * width + x];
        b[i] = night[y * width + Math.round(x / zoom + left * width)];
        lines[0][row] += a[i];
        lines[1][row] += b[i];
      }
    }
    // Long lines count more than leaves: those are different anyway.
    match += (correlate(a, b) + correlate(...lines)) / 2 / PARTS;
  }
  return match - (zoom - 1) * ZOOM_PRICE;
}

const range = (from, to, step) =>
  Array.from(
    { length: Math.max(1, Math.floor((to - from) / step + 1.001)) },
    (_, i) => from + i * step,
  );

function findCut(day, night) {
  let best = { zoom: 1, left: 0, up: 0 };
  best.match = getMatch(day, night, best);
  const before = best.match;

  const search = (zooms, near, step) => {
    const { left: nearLeft, up: nearUp } = best;
    for (const zoom of zooms) {
      const spare = 1 - 1 / zoom;
      const around = (middle, size) =>
        near
          ? range(
              Math.max(0, Math.min(spare, middle) - size * 3),
              Math.min(spare, middle + size * 3),
              size,
            )
          : range(0, spare, size);
      for (const up of around(nearUp, step)) {
        for (const left of around(nearLeft, step * 2)) {
          const match = getMatch(day, night, { zoom, left, up });
          if (match > best.match) best = { zoom, left, up, match };
        }
      }
    }
  };
  search(range(1.01, MAX_ZOOM, 0.01), false, 0.003);
  const { zoom } = best;
  search(
    range(Math.max(1, zoom - 0.008), Math.min(MAX_ZOOM, zoom + 0.008), 0.002),
    true,
    0.001,
  );
  return { ...best, gain: best.match - before };
}

async function cutPicture(file, { zoom, left, up }) {
  // Windows does not let a file be written over while sharp has it open.
  const source = fs.readFileSync(file);
  const { width, height } = await sharp(source).metadata();
  const size = {
    width: Math.round(width / zoom),
    height: Math.round(height / zoom),
  };
  const picture = await sharp(source)
    .extract({
      left: Math.min(width - size.width, Math.round(left * width)),
      top: Math.min(height - size.height, Math.round(up * height)),
      ...size,
    })
    .resize(width, height, { fit: 'fill', kernel: 'lanczos3' })
    .webp({ quality: QUALITY.picture, effort: 6 })
    .toBuffer();
  fs.writeFileSync(file, picture);
  await sharp(picture)
    .resize(THUMBNAIL_WIDTH)
    .webp({ quality: QUALITY.thumbnail })
    .toFile(path.join(THUMBNAILS, path.basename(file)));
}

async function main() {
  const words = process.argv.slice(2);
  const isWriting = words.includes('--write');
  const names = words.filter((word) => !word.startsWith('--'));
  const lakes = fs
    .readdirSync(LOCATIONS)
    .filter((file) => file.endsWith('_day.webp'))
    .map((file) => file.replace('_day.webp', ''))
    .filter((lake) => !names.length || names.some((n) => lake.includes(n)));

  for (const lake of lakes) {
    const nightFile = path.join(LOCATIONS, `${lake}_night.webp`);
    if (!fs.existsSync(nightFile)) continue;
    const cut = findCut(
      await readEdges(path.join(LOCATIONS, `${lake}_day.webp`)),
      await readEdges(nightFile),
    );
    if (cut.gain < MIN_GAIN) {
      console.log(`${lake}: matches`);
      continue;
    }
    const [zoom, left, up] = [cut.zoom, cut.left, cut.up].map((n) =>
      Number(n.toFixed(4)),
    );
    if (isWriting) await cutPicture(nightFile, { zoom, left, up });
    console.log(
      `${lake}: ${isWriting ? 'cut' : 'does not match'}, ` +
        `stars: x = (x - ${left}) * ${zoom}, y = (y - ${up}) * ${zoom}`,
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
