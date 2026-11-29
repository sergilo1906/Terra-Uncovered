// Genera el gra original i la silueta oceànica a partir de Natural Earth.
const { writeFileSync } = require('node:fs');
const { Buffer } = require('node:buffer');
const { join } = require('node:path');
const { crc32, deflateSync } = require('node:zlib');
const { difference } = require('polygon-clipping');
const land = require('../assets/world-110m.json');
const assets = join(__dirname, '../assets');

const size = 256;
let seed = 1928;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

// Els nodes es repeteixen a les vores i s'interpolen suaument per evitar juntes.
function grain(grid) {
  const nodes = Array.from({ length: grid ** 2 }, random);
  const smooth = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a * (1 - t) + b * t;
  const at = (x, y) => nodes[(y % grid) * grid + (x % grid)];
  return (x, y) => {
    const gx = x * grid / size, gy = y * grid / size;
    const left = Math.floor(gx), top = Math.floor(gy);
    const tx = smooth(gx - left), ty = smooth(gy - top);
    return mix(mix(at(left, top), at(left + 1, top), tx),
      mix(at(left, top + 1), at(left + 1, top + 1), tx), ty) - 0.5;
  };
}

const fiber = grain(64), speckles = grain(16), tone = grain(4);
const pixels = Buffer.alloc(size * (size * 3 + 1));
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const offset = y * (size * 3 + 1) + x * 3 + 1;
    const shade = fiber(x, y) * 22 + speckles(x, y) * 15 + tone(x, y) * 11 + (random() - 0.5) * 22;
    pixels.set([191, 171, 143].map((color) => Math.round(color + shade)), offset);
  }
}

function pngChunk(type, bytes) {
  const chunk = Buffer.alloc(bytes.length + 12);
  chunk.writeUInt32BE(bytes.length);
  chunk.write(type, 4, 'ascii');
  bytes.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return chunk;
}

function writePng(name, width, height, alpha, data) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, alpha ? 6 : 2], 8);
  writeFileSync(join(assets, name), Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(data, { level: 9 })), pngChunk('IEND', Buffer.alloc(0)),
  ]));
}

writePng('atlas-print-grain.png', size, size, false, pixels);

// La fletxa té el centre a la posició GPS i apunta al nord abans de girar-la.
const arrow = Buffer.alloc(64 * (64 * 4 + 1));
for (let y = 3; y <= 20; y++) {
  const spread = (y - 2) * 0.5;
  for (let x = Math.ceil(31.5 - spread); x <= Math.floor(31.5 + spread); x++) {
    const outline = Math.abs(x - 31.5) > spread - 1.35 || y <= 5 || y >= 19;
    arrow.set(outline ? [240, 225, 196, 255] : [145, 60, 45, 255], y * 257 + x * 4 + 1);
  }
}
writePng('atlas-course.png', 64, 64, true, arrow);

const coastlines = land.features.map(({ geometry }) => geometry.coordinates);
const features = [];
for (let west = -180; west < 180; west += 60) {
  const east = west + 60;
  const south = -85.05112878, north = 85.05112878;
  const strip = [[[west, south], [east, south], [east, north], [west, north], [west, south]]];
  for (const coordinates of difference(strip, ...coastlines)) {
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates } });
  }
}
writeFileSync(join(assets, 'world-ocean.json'), JSON.stringify({ type: 'FeatureCollection', features }));
