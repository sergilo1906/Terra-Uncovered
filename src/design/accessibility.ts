// Defineix regles pures que podem comprovar sense un dispositiu.
export function contrastRatio(first: string, second: string) {
  function luminance(hex: string) {
    const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
      .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Distingim un valor desconegut d'un progrés que realment és zero.
export function progressPercent(value: number): number | undefined {
  if (!Number.isFinite(value)) return;
  return value >= 1 ? 100 : Math.min(99, Math.round(Math.max(0, value) * 100));
}

export function roomyLayout(width: number, fontScale: number) {
  return width >= 360 && width / Math.max(1, fontScale) >= 300;
}
