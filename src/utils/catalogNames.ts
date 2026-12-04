// Comparem els noms sense accents i conservem el text original del catàleg per mostrar-lo.
export function catalogName(value: string) {
  return value.normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
    .toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
}

const latinVariants = new Map<string, Set<string>>();
for (const [first, last] of [[0x41, 0x7a], [0xc0, 0x24f], [0x1e00, 0x1eff]]) {
  for (let code = first; code <= last; code++) {
    const character = String.fromCharCode(code);
    const letter = catalogName(character);
    if (!/^[a-z]$/.test(letter)) continue;
    let variants = latinVariants.get(letter);
    if (!variants) latinVariants.set(letter, variants = new Set());
    variants.add(character);
  }
}

// SQLite no plega els accents amb LIKE. GLOB rep els patrons com a paràmetres i limita la sortida al catàleg.
export function catalogNameQuery(value: string, columns: readonly string[]) {
  const term = catalogName(value);
  const literal = [...term].map((letter) => {
    if (letter === ' ') return "[ ./:'’_‐‑–—-]";
    const variants = latinVariants.get(letter);
    if (variants) return `[${[...variants].join('')}]`;
    const upper = letter.toUpperCase();
    return upper !== letter && [...upper].length === 1 ? `[${letter}${upper}]` : letter;
  }).join('');
  // Moltes fitxes repeteixen el mateix nom als tres camps. Evitem provar el patró Unicode més d'una vegada.
  const match = columns.map((column, index) => {
    const distinct = columns.slice(0, index).map((prior) => `${column}<>${prior}`);
    return `(${[...distinct, `${column} GLOB ?`].join(' AND ')})`;
  }).join(' OR ');
  const patterns = (pattern: string) => columns.map(() => pattern);
  const aliases = columns.includes('name');
  return {
    where: `(${match})`,
    rank: `CASE WHEN ${match} THEN 0 ${aliases ? 'WHEN name GLOB ? OR name GLOB ? THEN 1' : ''} WHEN ${match} THEN 2 ELSE 3 END`,
    values: [...patterns(`*${literal}*`), ...patterns(literal),
      ...(aliases ? [`*/${literal}`, `${literal}/*`] : []), ...patterns(`${literal}*`)],
  };
}

export function catalogMatchRank(term: string, names: { en?: string; es?: string; name: string }) {
  const primary = [names.en, names.es].filter((name): name is string => !!name).map(catalogName);
  if (primary.includes(term)) return 0;
  const alternate = names.name.split('/').map(catalogName);
  if (alternate.includes(term)) return 1;
  return [...primary, ...alternate].some((name) => name.startsWith(term)) ? 2 : 3;
}
