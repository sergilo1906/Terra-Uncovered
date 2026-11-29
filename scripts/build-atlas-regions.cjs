// Prepara els polígons Natural Earth Admin 1 per a la consulta local del passaport.
const fs = require('node:fs');
const input = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const rad = Math.PI / 180;
const radius = 6_371_008.8;

function ringArea(ring) {
  let sum = 0;
  for (let i = 1; i < ring.length; i++) {
    const [x, y] = ring[i - 1], [u, v] = ring[i];
    sum += (((u - x + 540) % 360) - 180) * rad * (Math.sin(y * rad) + Math.sin(v * rad));
  }
  return Math.abs(sum) * radius ** 2 / 2;
}

function simplify(ring) {
  const result = [ring[0]];
  for (const point of ring.slice(1, -1)) {
    const before = result[result.length - 1];
    if (Math.hypot(point[0] - before[0], point[1] - before[1]) >= 0.017) result.push(point);
  }
  const selected = result.length >= 3 ? [...result, result[0]] : ring;
  return selected.flatMap(([x, y]) => [Number(x.toFixed(4)), Number(y.toFixed(4))]);
}

const rows = Array.isArray(input) ? input : input.features.flatMap(({ properties: p, geometry }) => {
  if (!geometry || !p.adm1_code || !p.name || !p.adm0_a3) return [];
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const area = polygons.reduce((sum, [outer, ...holes]) => sum + ringArea(outer) -
    holes.reduce((total, hole) => total + ringArea(hole), 0), 0);
  const shapes = polygons.filter(([outer]) => outer.length >= 4).map((polygon) => {
    const xs = polygon[0].map(([x]) => x);
    const ys = polygon[0].map(([, y]) => y);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), polygon.map(simplify)];
  });
  // La capa de països s'agrupa per sobirania, també per als territoris d'ultramar.
  return shapes.length ? [[p.adm1_code, p.name_en || p.name, p.name_es || p.name, p.sov_a3 || p.adm0_a3, Math.round(area), shapes]] : [];
});
const folder = 'assets/atlas-regions';
const byCountry = new Map();
for (const row of rows) {
  const id = row[3];
  if (!byCountry.has(id)) byCountry.set(id, []);
  byCountry.get(id).push(row);
}
const chunks = Array.from({ length: 16 }, () => ({ rows: [], bytes: 0 }));
const countries = {};
const regions = {};
const sorted = [...byCountry.entries()].map(([id, entries]) => ({ id, entries, bytes: JSON.stringify(entries).length }))
  .sort((a, b) => b.bytes - a.bytes || a.id.localeCompare(b.id));
for (const { id, entries, bytes } of sorted) {
  const target = chunks.reduce((best, chunk, index) => chunk.bytes < chunks[best].bytes ? index : best, 0);
  chunks[target].rows.push(...entries);
  chunks[target].bytes += bytes;
  countries[id] = target;
  for (const [sourceId] of entries) regions[sourceId] = target;
}
fs.mkdirSync(folder, { recursive: true });
for (const [index, chunk] of chunks.entries()) fs.writeFileSync(`${folder}/pack-${index}.json`, JSON.stringify(chunk.rows) + '\n');
fs.writeFileSync(`${folder}/index.json`, JSON.stringify({ countries, regions }) + '\n');
fs.writeFileSync(`${folder}/load.js`, '// Carrega només el paquet de polígons que necessita el passaport.\nmodule.exports = [\n' +
  chunks.map((_, index) => `  () => require('./pack-${index}.json'),`).join('\n') + '\n];\n');
console.log(rows.length);
