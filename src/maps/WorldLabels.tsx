// Fixa els grans rètols geogràfics a les seves coordenades, amb recursos locals.
import { Marker } from '@maplibre/maplibre-react-native';
import { memo } from 'react';
import { Image } from 'react-native';
import type { Language } from '../i18n/strings';
import { worldLabelImages, worldLabelPositions } from './atlasWorld';

export const WorldLabels = memo(function WorldLabels({ zoom, lang }: { zoom: number; lang: Language }) {
  if (zoom >= 4.5) return null;
  const continents = zoom < 2.6;
  return worldLabelPositions.filter(({ kind }) => continents || kind === 'ocean').map(({ id, x, y }) => {
    const image = worldLabelImages[`${lang}-${id}` as keyof typeof worldLabelImages];
    const asset = Image.resolveAssetSource(image);
    if (!asset?.width || !asset.height) return null;
    return <Marker key={id} id={`world:${id}`} lngLat={[x, y]} pointerEvents="none">
      <Image accessible={false} source={image} style={{ width: asset.width * 0.44, height: asset.height * 0.44 }} />
    </Marker>;
  });
});
