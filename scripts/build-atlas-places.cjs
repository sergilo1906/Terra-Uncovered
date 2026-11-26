// Converteix les capes de Natural Earth en un fitxer petit que es pot consultar sense Internet.
const fs = require('node:fs');
const path = require('node:path');

// Llegeix les capes GeoJSON de la versió 5.1.2 de Natural Earth.
const input = process.argv[2];
if (!input) throw Error('Pass the directory with the three Natural Earth GeoJSON layers.');
const read = (name) => JSON.parse(fs.readFileSync(path.join(input, `${name}.geojson`), 'utf8')).features;
const bank = read('ne_50m_admin_0_countries');
const urban = read('ne_50m_urban_areas');
const centres = read('ne_10m_populated_places').filter(({ properties }) => properties.POP_MAX >= 50_000);

function packPolygon(polygon) {
  let west = 180;
  let south = 90;
  let east = -180;
  let north = -90;
  const rings = polygon.map((ring) => ring.flatMap(([x, y]) => {
    x = Math.round(x * 100_000) / 100_000;
    y = Math.round(y * 100_000) / 100_000;
    west = Math.min(west, x);
    south = Math.min(south, y);
    east = Math.max(east, x);
    north = Math.max(north, y);
    return [x, y];
  }));
  return [west, south, east, north, rings];
}

function polygons({ type, coordinates }) {
  return (type === 'Polygon' ? [coordinates] : coordinates).map(packPolygon);
}

function insideRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i + 1];
    const yj = ring[j + 1];
    if ((yi > y) !== (yj > y) && x < ring[i] + (y - yi) * (ring[j] - ring[i]) / (yj - yi)) inside = !inside;
  }
  return inside;
}

const sovereign = new Map();
for (const { properties: p, geometry } of bank) {
  if (!geometry || !p.SOV_A3 || p.ADM0_A3 === 'ATA') continue;
  let row = sovereign.get(p.SOV_A3);
  if (!row) {
    row = [p.SOV_A3, p.SOVEREIGNT, p.SOVEREIGNT, []];
    sovereign.set(p.SOV_A3, row);
  }
  if (p.ADMIN === p.SOVEREIGNT) {
    row[1] = p.NAME_EN || p.SOVEREIGNT;
    row[2] = p.NAME_ES || row[1];
  }
  row[3].push(...polygons(geometry));
}

const cities = new Map();
for (const { geometry } of urban) {
  if (!geometry) continue;
  for (const polygon of polygons(geometry)) {
    const [west, south, east, north, rings] = polygon;
    const candidates = centres.filter(({ geometry: { coordinates: [x, y] } }) =>
      x >= west && x <= east && y >= south && y <= north && insideRing(x, y, rings[0]) &&
      !rings.slice(1).some((ring) => insideRing(x, y, ring)));
    if (candidates.length !== 1) continue;
    const { properties: p, geometry: { coordinates: [lon, lat] } } = candidates[0];
    const id = String(p.NE_ID);
    const name = p.NAME_EN || p.NAME;
    if (!p.NE_ID || !name) continue;
    const row = cities.get(id) ?? [id, name, p.NAME_ES || name, [], lon, lat];
    row[3].push(polygon);
    cities.set(id, row);
  }
}

const output = JSON.stringify({ countries: [...sovereign.values()], cities: [...cities.values()] });
fs.writeFileSync(path.join(__dirname, '../assets/atlas-places.json'), output + '\n');
console.log(`${sovereign.size} country entries and ${cities.size} verified urban matches (${output.length} characters).`);
