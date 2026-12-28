// Packs the shots of frames.py for the game: node pack.cjs <folder with the pictures>
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const from = path.resolve(process.argv[2]);
const to = path.join(__dirname, '../../../src/assets/rudi');

// The fur has a soft edge, and an edge kept without loss weighs more than the cat.
const OPTIONS = { quality: 80, alphaQuality: 60, effort: 6 };

async function pack() {
  for (const file of fs.readdirSync(from).filter((f) => f.endsWith('.png'))) {
    const name = `${path.basename(file, '.png')}.webp`;
    const { size } = await sharp(path.join(from, file))
      .webp(OPTIONS)
      .toFile(path.join(to, name));
    console.log(`${name}: ${(size / 1024).toFixed(1)} KB`);
  }
}

pack();
