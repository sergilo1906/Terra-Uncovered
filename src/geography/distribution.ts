// El manifest inclòs és l'autoritat. L'adreça apunta exactament al catàleg publicat en aquesta revisió.
const revision = '2f2cfe771adab1312e45d7d636155fd044252527';

export function catalogAddress(kind: 'geography' | 'landmarks', code: string, file: string) {
  if (!/^[A-Z0-9]{3}$/.test(code) || file !== `${code}.db`) return;
  return `https://raw.githubusercontent.com/sergilo1906/Terra-Uncovered/${revision}/catalogs/${kind}/${file}`;
}
