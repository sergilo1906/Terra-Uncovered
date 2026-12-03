// Manté les etiquetes i les fronteres separades dels renders de posició i de la càmera.
import { Layer } from '@maplibre/maplibre-react-native';
import { memo, useMemo } from 'react';
import type { Language } from '../i18n/strings';
import { atlasBoundaries, atlasCountryLabels, atlasDetailedLabels, atlasInkAnchor, atlasReferenceAnchor } from './atlasStyle';

const basicBorders = atlasBoundaries(true);
const onlineBorders = atlasBoundaries(false);

export const AtlasReferenceLayers = memo(function AtlasReferenceLayers({ basic, vectorLabels, lang, frontiers }: {
  basic: boolean; vectorLabels: boolean; lang: Language; frontiers: boolean;
}) {
  const labels = useMemo(() => vectorLabels ? { details: atlasDetailedLabels(lang), country: atlasCountryLabels(lang) } : undefined,
    [lang, vectorLabels]);
  return <>
    {frontiers && (basic ? basicBorders : onlineBorders).map(({ id, ...layer }) =>
      <Layer key={id} id={id} {...layer} beforeId={atlasReferenceAnchor} />)}
    {labels && <>
      <Layer {...labels.country} beforeId={atlasReferenceAnchor} />
      {labels.details.map(({ id, ...layer }) => <Layer key={id} id={id} {...layer} beforeId={atlasInkAnchor} />)}
    </>}
  </>;
});
