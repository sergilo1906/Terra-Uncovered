// Límits conservadors per comptar només temps sostingut per dues lectures GPS.
export const placeSampling = {
  intervalMs: 5_000,
  maxAccuracy: 22,
  countedGapMs: 27_000,
  toleratedGapMs: 65_000,
  repeatMs: 30 * 60_000,
  minSamples: 7,
  landmarkSpeed: 4.5,
  citySpeed: 14,
  maxHeightAboveSite: 120,
};
