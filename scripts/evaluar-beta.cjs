// Resumeix una còpia del full de cohort sense escriure ni enviar cap registre.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const columns = ['codigo', 'plataforma', 'version', 'compilacion', 'origen'];
const metrics = [
  'instalacion', 'primera_apertura', 'fin_bienvenida', 'comprension', 'ubicacion_precisa', 'seguimiento_automatico',
  'primera_ubicacion_valida', 'primer_descubrimiento', 'primer_desplazamiento', 'primer_lugar', 'primer_desbloqueo',
  'seguimiento_autorizado', 'seguimiento_operativo', 'movimiento_reciente',
  ...[1, 7, 14, 30].flatMap((day) => ['activa', 'pasiva', 'combinada'].map((type) => `d${day}_${type}`)),
  'muy_decepcionado', 'interes_en_oferta',
];
const header = [...columns, ...metrics];

function summarize(csv) {
  const [first, ...lines] = csv.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  const delimiter = [',', ';'].find((separator) => first === header.join(separator));
  if (!delimiter) throw Error('Usa la plantilla de cohorte y conserva sus columnas.');
  const groups = new Map();
  const rows = new Set();
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    const values = line.split(delimiter).map((part) => part.trim());
    const [code, platform, version, build, source, ...answers] = values;
    if (values.length !== columns.length + metrics.length || !/^B-\d{3,5}$/.test(code) ||
      !['android', 'ios'].includes(platform) || !/^\d+\.\d+\.\d+$/.test(version) ||
      !/^\d+$/.test(build) || !['informe', 'observacion', 'encuesta'].includes(source) ||
      !answers.every((answer) => ['', '0', '1'].includes(answer))) {
      throw Error(`Revisa el código, plataforma, compilación, origen y valores de la fila ${index + 2}.`);
    }
    const key = `${platform} ${version} (${build}) · ${source}`;
    const identity = `${key}:${code}`;
    if (rows.has(identity)) throw Error(`Fila duplicada en ${index + 2}.`);
    rows.add(identity);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(answers);
  }
  return [...groups].map(([group, entries]) => ({
    group, rows: entries.length, metrics: Object.fromEntries(metrics.map((name, index) => {
      const observed = entries.flatMap((entry) => entry[index] ? [Number(entry[index])] : []);
      const yes = observed.reduce((sum, value) => sum + value, 0);
      return [name, { yes, no: observed.length - yes, observed: observed.length, missing: entries.length - observed.length,
        percent: observed.length ? Math.round(1000 * yes / observed.length) / 10 : null }];
    })),
  }));
}

if (require.main === module) {
  try {
    const source = process.argv[2] ?? join(__dirname, '../beta/plantillas/cohorte.csv');
    const result = summarize(readFileSync(source, 'utf8'));
    console.log(JSON.stringify({ groups: result, empty: result.length === 0 }, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { summarize };
