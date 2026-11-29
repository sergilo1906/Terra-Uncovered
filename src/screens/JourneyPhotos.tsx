// Afegeix fotos opcionals des del selector del sistema i les desa amb el diari local.
import { launchImageLibraryAsync } from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { useCallback, useState } from 'react';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import { foundation, radius, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { deleteTripPhoto, listTripPhotos, saveTripPhoto } from '../database/atlasRepository';
import { fieldTrips } from '../i18n/passport';
import { useExploration } from '../services/ExplorationProvider';
import { useAtlasQuery } from '../services/useAtlasQuery';

export function JourneyPhotos({ id }: { id: number }) {
  const { scope, fogEpoch, lang, t } = useExploration();
  const words = fieldTrips[lang];
  const load = useCallback(() => listTripPhotos(id, scope), [id, scope]);
  const { data, failed, refresh } = useAtlasQuery(`${scope}:${fogEpoch}:${id}`, load);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    let temporary: File | undefined;
    try {
      const photo = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, base64: true, exif: false });
      if (photo.canceled) return;
      const asset = photo.assets[0];
      if (asset?.uri.startsWith(Paths.cache.uri)) temporary = new File(asset.uri);
      const base64 = asset?.base64;
      if (!base64 || !(await saveTripPhoto(id, base64, scope)).changes) throw new Error('Could not add photo.');
      refresh();
    } catch {
      Alert.alert(words.photoError);
    } finally {
      try {
        // La còpia comprimida de la galeria ja és a SQLite. La foto original continua a la galeria.
        if (temporary?.exists) temporary.delete();
      } catch { /* El sistema gestiona el fitxer temporal si ja no és accessible. */ }
      finally { setBusy(false); }
    }
  }

  function remove(photo: number) {
    Alert.alert(words.deletePhoto, undefined, [
      { text: t.cancel, style: 'cancel' },
      { text: t.erase, style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await deleteTripPhoto(id, photo, scope); refresh(); }
        catch { Alert.alert(t.databaseError); }
        finally { setBusy(false); }
      } },
    ]);
  }

  return <Panel>
    <Text style={typography.eyebrow}>{words.photos}</Text>
    <View style={foundation.actions}>
      {data?.map((photo, index) => <View key={photo.id} style={styles.leaf}>
        <Image source={{ uri: `data:image/jpeg;base64,${photo.base64}` }} resizeMode="contain"
          accessibilityLabel={`${words.photos} ${index + 1}`} accessible style={styles.photo} />
        <Action compact secondary disabled={busy} label={words.deletePhoto} accessibilityLabel={`${words.deletePhoto} ${index + 1}`}
          onPress={() => remove(photo.id)} />
      </View>)}
    </View>
    {!data?.length && <Text style={typography.body}>{failed ? t.databaseError : data ? words.noPhotos : t.loadingRecords}</Text>}
    {failed && <Action compact label={t.retry} onPress={refresh} />}
    {data && data.length < 4 && <Action compact label={words.addPhoto} disabled={busy} onPress={add} />}
  </Panel>;
}

const styles = StyleSheet.create({
  leaf: { flexBasis: 160, flexGrow: 1, gap: space.xs },
  photo: { width: '100%', aspectRatio: 1.4, borderRadius: radius.field },
});
