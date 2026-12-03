// Draws the placeholder app icon and splash (a bobber on the sea, in the game's palette) and
// writes them to assets/images. No dependencies. Run once: `node scripts/make-icons.js`.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const SKY_TOP = hex('#2E9BF0');
const SKY_HORIZON = hex('#BFE9FF');
const SEA_FAR = hex('#0B5FB0');
const SEA_NEAR = hex('#1FA3E0');
const RED = hex('#F03A2E');
const WHITE = hex('#FFFFFF');
const INK = hex('#1B2F4B');

const HORIZON = 0.5;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Everything is in unit coordinates (0–1 across the image). Returns [r, g, b, a] with a 0–1.
function sea(y) {
  return y < HORIZON ? mix(SKY_TOP, SKY_HORIZON, y / HORIZON) : mix(SEA_FAR, SEA_NEAR, (y - HORIZON) / (1 - HORIZON));
}

// The bobber: red over white with an ink outline and a stem. `mono` gives a flat silhouette.
function bobber(x, y, { cx, cy, r, mono, afloat }) {
  const dx = (x - cx) / r;
  const dy = (y - cy) / r;
  const d = Math.hypot(dx, dy);
  const inStem = Math.abs(dx) < 0.13 && dy > -1.5 && dy < -0.9;
  if (d > 1 && !inStem) return null;
  if (mono) return [...WHITE, 1];
  let colour;
  if (d > 1) colour = Math.abs(dx) > 0.06 || dy < -1.43 ? INK : RED;
  else if (d > 0.93 || Math.abs(dy) < 0.035) colour = INK;
  else if (Math.hypot(dx + 0.4, dy + 0.45) < 0.13) colour = mix(RED, WHITE, 0.55);
  else colour = dy < 0 ? RED : WHITE;
  // The part below the waterline shows through the water.
  if (afloat && dy > 0.62) colour = mix(colour, SEA_NEAR, 0.6);
  return [...colour, 1];
}

function pixel(x, y, { background, float }) {
  let out = background ? [...sea(y), 1] : [0, 0, 0, 0];
  if (!float) return out;
  if (float.afloat) {
    // Foam ring where the bobber meets the water.
    const fx = (x - float.cx) / (float.r * 1.55);
    const fy = (y - float.cy - float.r * 0.62) / (float.r * 0.3);
    if (fx * fx + fy * fy < 1) out = [...WHITE, 1];
  }
  return bobber(x, y, float) ?? out;
}

function render(size, scene) {
  const SS = 3; // supersampling per axis
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const [r, g, b, a] = pixel((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size, scene);
          sum[0] += r * a;
          sum[1] += g * a;
          sum[2] += b * a;
          sum[3] += a;
        }
      }
      const i = (py * size + px) * 4;
      for (let c = 0; c < 3; c++) rgba[i + c] = sum[3] ? Math.round(sum[c] / sum[3]) : 0;
      rgba[i + 3] = Math.round((sum[3] / (SS * SS)) * 255);
    }
  }
  return rgba;
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = CRC[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
function png(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1)); // each row starts with filter byte 0
  for (let y = 0; y < size; y++) rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const OUT = path.join(__dirname, '..', 'assets', 'images');
// Android adaptive icons are masked to the middle two thirds, so that float is smaller.
const big = { cx: 0.5, cy: 0.55, r: 0.24, afloat: true };
const small = { cx: 0.5, cy: 0.54, r: 0.15, afloat: true };
const FILES = {
  'icon.png': [1024, { background: true, float: big }],
  'android-icon-background.png': [1024, { background: true }],
  'android-icon-foreground.png': [1024, { float: small }],
  'android-icon-monochrome.png': [1024, { float: { ...small, afloat: false, mono: true } }],
  'splash-icon.png': [512, { float: { cx: 0.5, cy: 0.58, r: 0.38, afloat: false } }],
};
for (const [name, [size, scene]] of Object.entries(FILES)) {
  fs.writeFileSync(path.join(OUT, name), png(size, render(size, scene)));
  console.log(name);
}
