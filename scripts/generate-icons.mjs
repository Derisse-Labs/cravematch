// Generates the placeholder PWA icons in public/ (a white heart on the CraveMatch basil green).
// Run with `pnpm icons`. Replace the PNGs with real artwork whenever you have it.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// Flat fill: TOP and BOTTOM are kept so a vertical gradient stays one edit away.
const TOP = [31, 107, 69];
const BOTTOM = [31, 107, 69];
const SAMPLES = 4;

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// Heart curve (x^2 + y^2 - 1)^3 - x^2 y^3 <= 0, scaled to ~55% of the icon so it sits in the maskable safe zone.
function inHeart(px, py, size) {
  const scale = size * 0.21;
  const x = (px - size / 2) / scale;
  const y = -(py - size * 0.53) / scale;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 3 + 1);
    const t = y / (size - 1);
    const bg = TOP.map((c, i) => c + (BOTTOM[i] - c) * t);
    for (let x = 0; x < size; x += 1) {
      let hits = 0;
      for (let sy = 0; sy < SAMPLES; sy += 1) {
        for (let sx = 0; sx < SAMPLES; sx += 1) {
          if (inHeart(x + (sx + 0.5) / SAMPLES, y + (sy + 0.5) / SAMPLES, size)) hits += 1;
        }
      }
      const cover = hits / (SAMPLES * SAMPLES);
      for (let i = 0; i < 3; i += 1) raw[row + 1 + x * 3 + i] = Math.round(bg[i] + (255 - bg[i]) * cover);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [
  ["pwa-192x192.png", 192],
  ["pwa-512x512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  writeFileSync(new URL(`../public/${name}`, import.meta.url), png(size));
  console.log(`public/${name}`);
}
