// Afegeix fotos opcionals des del selector del sistema i les desa amb el diari local.
import { launchImageLibraryAsync } from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { useCallback, useRef, useState } from 'react';
import { Alert, Image, StyleSheet, View } from 'react-native';
import { Button, Card, SectionHeader, Type } from '../components/v2/Primitives';
import { radiusV2, spaceV2 } from '../design/tokens';
import { deleteTripPhoto, listTripPhotos, saveTripPhoto } from '../database/atlasRepository';
import { fieldTrips } from '../i18n/passport';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';
import { photoMimeType } from '../utils/photoFormat';

export function JourneyPhotos({ id }: { id: number }) {
  const { scope, fogEpoch, lang, t } = useExploration();
  const words = fieldTrips[lang];
  const load = useCallback(() => listTripPhotos(id, scope), [id, scope]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${id}`, load);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function add() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    let temporary: File | undefined;
    try {
      const photo = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, base64: true, exif: false });
      if (photo.canceled) return;
      const asset = photo.assets[0];
      if (asset?.uri.startsWith(Paths.cache.uri)) temporary = new File(asset.uri);
      const base64 = asset?.base64;
      if (!base64 || !photoMimeType(base64)) {
        Alert.alert(words.photoFormatError);
        return;
      }
      if (!(await saveTripPhoto(id, base64, scope)).changes) throw new Error('Could not add photo.');
      refresh();
    } catch {
      Alert.alert(words.photoError);
    } finally {
      try {
        // La còpia comprimida de la galeria ja és a SQLite. La foto original continua a la galeria.
        if (temporary?.exists) temporary.delete();
      } catch { /* El sistema gestiona el fitxer temporal si ja no és accessible. */ }
      finally {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  function remove(photo: number) {
    Alert.alert(words.deletePhoto, undefined, [
      { text: t.cancel, style: 'cancel' },
      { text: t.erase, style: 'destructive', onPress: async () => {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        try { await deleteTripPhoto(id, photo, scope); refresh(); }
        catch { Alert.alert(t.databaseError); }
        finally {
          pending.current = false;
          setBusy(false);
        }
      } },
    ]);
  }

  return <Card>
    <SectionHeader title={words.photos} />
    {!!data?.length && <View style={styles.grid}>
      {data?.map((photo, index) => {
        const mime = photoMimeType(photo.base64);
        return <View key={photo.id} style={styles.leaf}>
          {mime ? <Image source={{ uri: `data:${mime};base64,${photo.base64}` }} resizeMode="contain"
            resizeMethod="resize" accessibilityLabel={`${words.photos} ${index + 1}`} accessible style={styles.photo} />
            : <Type>{words.photoFormatError}</Type>}
          <Button compact variant="quiet" disabled={busy} label={words.deletePhoto} accessibilityLabel={`${words.deletePhoto} ${index + 1}`}
            onPress={() => remove(photo.id)} />
        </View>;
      })}
    </View>}
    {!data?.length && <Type tone="textSecondary">{failed ? t.databaseError : data ? words.noPhotos : t.loadingRecords}</Type>}
    {failed && <Button compact label={t.retry} onPress={refresh} />}
    {data && data.length < 4 && <Button compact icon="photo" variant="secondary" label={words.addPhoto} disabled={busy} onPress={add} />}
  </Card>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spaceV2.md },
  leaf: { flexBasis: 160, flexGrow: 1, gap: spaceV2.xs },
  photo: { width: '100%', aspectRatio: 1.4, borderRadius: radiusV2.md },
});
