// Mostra els grans rètols de l'atles amb les imatges locals i el gra de tinta originals.
import { Marker } from '@maplibre/maplibre-react-native';
import { memo } from 'react';
import { Image } from 'react-native';
import type { Language } from '../i18n/strings';
import { type worldLabelBand, worldLabelImages, worldLabelPositions } from './atlasWorld';

// Canviar el zoom dins de la mateixa franja no reconstrueix els rètols.
export const WorldLabels = memo(function WorldLabels({ band, lang }: { band: ReturnType<typeof worldLabelBand>; lang: Language }) {
  if (band === 'hidden') return null;
  return worldLabelPositions.filter(({ kind }) => band === 'world' || kind === 'ocean').map(({ id, x, y }) => {
    const image = worldLabelImages[`${lang}-${id}` as keyof typeof worldLabelImages];
    const asset = Image.resolveAssetSource(image);
    if (!asset?.width || !asset.height) return null;
    return <Marker key={id} id={`world:${id}`} lngLat={[x, y]} pointerEvents="none">
      <Image accessible={false} source={image} style={{ width: asset.width * 0.34, height: asset.height * 0.34 }} />
    </Marker>;
  });
});
