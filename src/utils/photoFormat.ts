// El selector pot conservar el format original. Llegim la signatura, també a les còpies antigues.
export function photoMimeType(base64: string) {
  if (base64.startsWith('/9j/')) return 'image/jpeg';
  if (base64.startsWith('iVBORw0KGgo')) return 'image/png';
  if (/^R0lGOD[lh]/.test(base64)) return 'image/gif';
  if (/^UklGR[\w+/]{5}[BFRV]XRUJQ/.test(base64)) return 'image/webp';
  return undefined;
}
