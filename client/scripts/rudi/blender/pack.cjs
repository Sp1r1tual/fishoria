// Packs the shots of frames.py for the game: node pack.cjs <folder with the pictures>
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const from = path.resolve(process.argv[2]);
const to = path.join(__dirname, '../../../src/assets/rudi');

// The fur has a soft edge, and an edge kept without loss weighs more than the cat.
const OPTIONS = { quality: 80, alphaQuality: 60, effort: 6 };

// Room round the cat for the contour; the styles of RudiFigure know it too.
const ROOM = 60;

/** Where the page behind him is out of focus: his outline in all the moods, a little wider and with a soft edge. */
async function packContour(files) {
  const alphas = await Promise.all(
    files.map((file) =>
      sharp(path.join(from, file)).extractChannel(3).png().toBuffer(),
    ),
  );
  const all = await sharp(alphas[0])
    .composite(alphas.slice(1).map((input) => ({ input, blend: 'lighten' })))
    .toColourspace('b-w')
    .png()
    .toBuffer();
  const wide = await sharp(all)
    .extend({
      top: ROOM,
      bottom: ROOM,
      left: ROOM,
      right: ROOM,
      background: '#000',
    })
    .png()
    .toBuffer();
  const thick = await sharp(wide).blur(12).linear(8, -60).png().toBuffer();
  const { data, info } = await sharp(thick)
    .blur(8)
    .resize({ width: (318 + 2 * ROOM) / 2 })
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const { size } = await sharp({
    create: { width, height, channels: 3, background: '#000' },
  })
    .joinChannel(data, { raw: { width, height, channels: 1 } })
    .webp({ quality: 50, alphaQuality: 60, effort: 6 })
    .toFile(path.join(to, 'contour.webp'));
  console.log(`contour.webp: ${(size / 1024).toFixed(1)} KB`);
}

async function pack() {
  const files = fs.readdirSync(from).filter((f) => f.endsWith('.png'));
  for (const file of files) {
    const name = `${path.basename(file, '.png')}.webp`;
    const { size } = await sharp(path.join(from, file))
      .webp(OPTIONS)
      .toFile(path.join(to, name));
    console.log(`${name}: ${(size / 1024).toFixed(1)} KB`);
  }
  await packContour(files);
}

pack();
