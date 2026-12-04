// Generates the PWA icons in public/: a white heart holding a bowl-and-chopsticks outline,
// on the CraveMatch accent. The geometry matches public/favicon.svg (64-unit grid).
// Run with `pnpm icons` after changing BG or the shapes below.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const BG = [31, 107, 69]; // keep in step with favicon.svg fill
const HEART = [255, 255, 255];
const SAMPLES = 4;
const STROKE = 2.5;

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

// Heart = diamond (16,33)-(32,17)-(48,33)-(32,49) plus two circles on its upper edges.
// It stays inside the maskable safe zone (radius 25.6 around the centre).
const R = Math.SQRT2 * 8;
function inHeart(x, y) {
  if (Math.abs(x - 32) + Math.abs(y - 33) <= 16) return true;
  return Math.hypot(x - 24, y - 25) <= R || Math.hypot(x - 40, y - 25) <= R;
}

function segmentDistance(x, y, [ax, ay, bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

// Bowl: rim line, lower half-circle, small foot. Chopsticks: two lines rising from the rim.
const SEGMENTS = [
  [21.5, 30, 42.5, 30],
  [29.5, 43, 34.5, 43],
  [30, 30, 41, 17],
  [34, 30, 45, 20],
];
const BOWL = { cx: 32, cy: 30, r: 10.5 };

function onOutline(x, y) {
  const half = STROKE / 2;
  if (SEGMENTS.some((segment) => segmentDistance(x, y, segment) <= half)) return true;
  return y >= BOWL.cy && Math.abs(Math.hypot(x - BOWL.cx, y - BOWL.cy) - BOWL.r) <= half;
}

function colorAt(x, y) {
  return inHeart(x, y) && !onOutline(x, y) ? HEART : BG;
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const unit = 64 / size;
  for (let py = 0; py < size; py += 1) {
    const row = py * (size * 3 + 1);
    for (let px = 0; px < size; px += 1) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SAMPLES; sy += 1) {
        for (let sx = 0; sx < SAMPLES; sx += 1) {
          const color = colorAt((px + (sx + 0.5) / SAMPLES) * unit, (py + (sy + 0.5) / SAMPLES) * unit);
          for (let i = 0; i < 3; i += 1) sum[i] += color[i];
        }
      }
      for (let i = 0; i < 3; i += 1) raw[row + 1 + px * 3 + i] = Math.round(sum[i] / (SAMPLES * SAMPLES));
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
