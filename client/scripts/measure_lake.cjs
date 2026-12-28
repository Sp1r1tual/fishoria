/**
 * The scenes have to know what the pictures of a lake show: where the sky ends,
 * where the stars and the lit windows are. This measures it.
 *
 *   npm run measure:lake -- 07_new_lake               a picture of the shore at 0.55
 *   npm run measure:lake -- 07_new_lake --water 0.48  the water begins higher
 *
 * It prints the rows for skies.config.ts and shores.config.ts and draws them
 * over the pictures: look at these before you trust the numbers. Snow or a pale
 * cloud at the shore may lead the skyline astray, and bright leaves or lamps in
 * the water look like windows: correct such things by hand.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');

const LOCATIONS = path.join(__dirname, '../src/assets/locations');

const SIZE = { width: 768, height: 512 };
const SKYLINE_STEPS = 33;
/** How far the skyline may jump from one column to the next, and its price. */
const JUMP = { most: 7, price: 5 };

const STARS = { most: 44, apart: 0.028, over: 45 };
/** A picture without stars gets these. */
const SOWN = { count: 90, seed: 7, brightest: 0.75, darkSky: 70 };
const WINDOWS = { most: 90, apart: 0.0045, over: 48, least: 95 };

const EYE = [0.299, 0.587, 0.114];
const round = (value, digits = 3) => Number(value.toFixed(digits));

const readPixels = async (file, size) => {
  const image = sharp(file).removeAlpha();
  const { data, info } = await (
    size ? image.resize(size.width, size.height, { fit: 'fill' }) : image
  )
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const at = (x, y, channel) => data[(y * width + x) * 3 + channel];
  const lights = new Float32Array(width * height);
  for (let i = 0; i < lights.length; i++) {
    lights[i] = EYE.reduce((sum, eye, c) => sum + eye * data[i * 3 + c], 0);
  }
  return {
    width,
    height,
    at,
    light: (x, y) => lights[y * width + x],
    warmth: (x, y) => at(x, y, 0) - at(x, y, 2),
  };
};

/** The cheapest line from left to right that goes between the sky and the land. */
async function findSkyline(file, isNight, waterY) {
  const { width, height } = SIZE;
  const { at } = await readPixels(file, SIZE);
  const bottom = Math.round(waterY * height) + 2;
  const REACH = 5;
  const average = (x, y, step) =>
    [0, 1, 2].map((channel) => {
      let sum = 0;
      for (let k = 1; k <= REACH; k++) {
        sum += at(x, Math.max(0, Math.min(height - 1, y + k * step)), channel);
      }
      return sum / REACH;
    });
  // The sky is brighter and bluer than the land under it.
  const weigh = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b + 0.7 * (b - r);

  const cost = new Float64Array(width * height).fill(1e9);
  for (let x = 0; x < width; x++) {
    for (let y = Math.round(height * 0.08); y < bottom; y++) {
      const step = weigh(average(x, y, -1)) - weigh(average(x, y, 1));
      const clear = step * (isNight ? 3.2 : 1);
      cost[y * width + x] = -Math.min(110, Math.max(-40, clear));
    }
  }

  const total = new Float64Array(width * height).fill(1e18);
  const from = new Int32Array(width * height);
  for (let y = 0; y < height; y++) total[y * width] = cost[y * width];
  for (let x = 1; x < width; x++) {
    for (let y = 0; y < bottom; y++) {
      let best = 1e18;
      for (let jump = -JUMP.most; jump <= JUMP.most; jump++) {
        const before = y + jump;
        if (before < 0 || before >= height) continue;
        const sum = total[before * width + x - 1] + Math.abs(jump) * JUMP.price;
        if (sum >= best) continue;
        best = sum;
        from[y * width + x] = before;
      }
      total[y * width + x] = best + cost[y * width + x];
    }
  }

  let y = 0;
  for (let k = 1; k < bottom; k++) {
    if (total[k * width + width - 1] < total[y * width + width - 1]) y = k;
  }
  const line = new Array(width);
  for (let x = width - 1; x >= 0; x--) {
    line[x] = y / height;
    y = from[y * width + x];
  }
  return line;
}

/** The higher one of the day and the night, at even steps. */
const joinSkylines = (lines) =>
  Array.from({ length: SKYLINE_STEPS }, (_, i) => {
    const place = (shift) => ((i + shift) / (SKYLINE_STEPS - 1)) * SIZE.width;
    const from = Math.max(0, Math.floor(place(-0.5)));
    const to = Math.min(SIZE.width, Math.ceil(place(0.5)) + 1);
    const highest = Math.min(...lines.flatMap((line) => line.slice(from, to)));
    return round(highest - 0.004);
  });

const createSkylineReader = (skyline) => (x) => {
  const place = x * (skyline.length - 1);
  const left = Math.min(skyline.length - 2, Math.floor(place));
  return skyline[left] + (skyline[left + 1] - skyline[left]) * (place - left);
};

/** Small spots that are brighter than the ring around them. */
function findSpots(
  { width, height, light, warmth },
  { least, over, ring, isAlone },
  isPlace,
) {
  const spots = [];
  const edge = Math.ceil(ring);
  for (let y = edge; y < height - edge; y++) {
    for (let x = edge; x < width - edge; x++) {
      const own = light(x, y);
      if (own < least || !isPlace(x / width, y / height)) continue;
      let isTop = true;
      for (let dy = -3; dy <= 3 && isTop; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const other = light(x + dx, y + dy);
          const isEarlier = dy < 0 || (dy === 0 && dx < 0);
          if (other > own || (other === own && isEarlier)) {
            isTop = false;
            break;
          }
        }
      }
      if (!isTop) continue;
      let around = 0;
      let brightest = 0;
      for (let turn = 0; turn < 16; turn++) {
        const angle = (turn * Math.PI) / 8;
        const other = light(
          Math.round(x + ring * Math.cos(angle)),
          Math.round(y + ring * Math.sin(angle)),
        );
        around += other / 16;
        brightest = Math.max(brightest, other);
      }
      const contrast = own - around;
      // The edge of a cloud is dark on one side only.
      if (contrast < over || (isAlone && own - brightest < over * 0.8))
        continue;
      spots.push({
        x: x / width,
        y: y / height,
        contrast,
        weight: contrast + (isAlone ? 0 : Math.max(0, warmth(x, y))),
      });
    }
  }
  return spots.sort((a, b) => b.weight - a.weight);
}

const choose = (spots, { most, apart }) => {
  const chosen = [];
  for (const spot of spots) {
    if (chosen.length === most) break;
    const isNear = chosen.some(
      ({ x, y }) => Math.hypot((x - spot.x) * 1.5, y - spot.y) < apart,
    );
    if (!isNear) chosen.push(spot);
  }
  return chosen;
};

function sowStars({ width, height, light }, getSkyline) {
  let seed = SOWN.seed;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < SOWN.count * 40 && stars.length < SOWN.count; i++) {
    const x = random();
    // The air is thick at the horizon: there are fewer of them there.
    const y = Math.pow(random(), 1.4) * (getSkyline(x) - 0.04);
    const [column, row] = [Math.floor(x * width), Math.floor(y * height)];
    if (light(column, row) > SOWN.darkSky) continue;
    stars.push({ x, y, brightness: 0.12 + SOWN.brightest * random() ** 4 });
  }
  return stars.sort((a, b) => b.brightness - a.brightness);
}

const print = (name, rows) =>
  console.log(`    ${name}: [${rows.flat().join(', ')}],`);

const drawCheck = async (file, out, { skyline, stars, windows }, isNight) => {
  const [width, height] = [1500, 1000];
  const line = skyline
    .map((y, i) => `${(i / (skyline.length - 1)) * width},${y * height}`)
    .join(' ');
  const circle = (color) => (spot) =>
    `<circle cx="${spot.x * width}" cy="${spot.y * height}" r="5" fill="none" stroke="${color}"/>`;
  const marks = Buffer.from(
    `<svg width="${width}" height="${height}">
      <polyline fill="none" stroke="#0f0" stroke-width="1.5" points="${line}"/>
      ${stars.map(circle('#f80')).join('')}${windows.map(circle('#0ff')).join('')}
    </svg>`,
  );
  await sharp(file)
    .resize(width, height, { fit: 'fill' })
    .modulate({ brightness: isNight ? 1.6 : 1 })
    .composite([{ input: marks }])
    .jpeg({ quality: 88 })
    .toFile(out);
  console.log('Check', out);
};

async function measure(name, waterY) {
  const [day, night] = ['day', 'night'].map((time) =>
    path.join(LOCATIONS, `${name}_${time}.webp`),
  );
  for (const file of [day, night]) {
    if (!fs.existsSync(file)) throw new Error(`There is no ${file}`);
  }

  const skyline = joinSkylines([
    await findSkyline(day, false, waterY),
    await findSkyline(night, true, waterY),
  ]);
  const getSkyline = createSkylineReader(skyline);
  const picture = await readPixels(night);

  const isSky = (x, y) => y < getSkyline(x) - 0.012;
  const found = choose(
    findSpots(
      picture,
      { least: 90, over: STARS.over, ring: 7.5, isAlone: true },
      isSky,
    ),
    STARS,
  );
  const isStarry = found.length > 8;
  const stars = isStarry
    ? found.map((spot) => ({
        ...spot,
        brightness: Math.min(1, spot.contrast / 200),
      }))
    : sowStars(picture, getSkyline);

  const isShore = (x, y) => y > getSkyline(x) + 0.008 && y < waterY - 0.004;
  const windows = choose(
    findSpots(picture, { ...WINDOWS, ring: 9 }, isShore),
    WINDOWS,
  ).map((spot) => ({ ...spot, brightness: Math.min(1, spot.contrast / 170) }));

  const toRow = ({ x, y, brightness }) => [
    round(x),
    round(y),
    round(brightness, 2),
  ];
  console.log(`\n${name}: skies.config.ts`);
  print('skyline', skyline);
  if (!isStarry) console.log('    areStarsPainted: false,');
  print('stars', stars.map(toRow));
  console.log('\nshores.config.ts');
  print('windows', windows.map(toRow));
  console.log();

  for (const [file, isNight] of [
    [day, false],
    [night, true],
  ]) {
    const out = path.join(
      os.tmpdir(),
      `${path.basename(file, '.webp')}_check.jpg`,
    );
    await drawCheck(file, out, { skyline, stars, windows }, isNight);
  }
}

const args = process.argv.slice(2);
const waterAt = args.indexOf('--water');
const waterY = waterAt < 0 ? 0.55 : Number(args.splice(waterAt, 2)[1]);
if (args.length !== 1 || !(waterY > 0 && waterY < 1)) {
  console.error(
    'npm run measure:lake -- <name of the pictures> [--water 0.55]',
  );
  process.exit(1);
}
measure(args[0], waterY).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
