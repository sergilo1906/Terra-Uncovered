// La postal general és la primera opció. Qualsevol imatge amb detall demana una selecció explícita.
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { experience } from '../i18n/experience';
import { useAtlasSession } from '../services/ExplorationProvider';
import { EntryRow } from './Editorial';
import { FieldIcon } from './FieldIcon';
import { palette, radius, space, typography } from './theme';
import { Action, Panel } from './ui';
import { useReducedMotion } from './useReducedMotion';

export type AtlasShareMode = 'private' | 'region' | 'detail';

export function ShareAtlasDialog({ close, share, region }: {
  close: () => void; share: (mode: AtlasShareMode) => void; region?: string;
}) {
  const { t, lang } = useAtlasSession();
  const words = experience[lang];
  const reduced = useReducedMotion();
  return <Modal visible transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={close}
    supportedOrientations={['portrait', 'landscape-left', 'landscape-right']}>
    <SafeAreaView style={styles.backdrop}>
      <ScrollView contentContainerStyle={styles.position}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <Panel>
            <Text accessibilityRole="header" style={typography.title}>{words.privacyPreview}</Text>
            <EntryRow title={words.privateShare} detail={words.privateShareHelp}
              icon={<FieldIcon name="shield" color={palette.rust} />} onPress={() => share('private')} />
            {region && <EntryRow title={region} detail={words.regionShareHelp}
              icon={<FieldIcon name="territory" color={palette.rust} />} onPress={() => share('region')} />}
            <EntryRow title={words.detailedShare} detail={words.detailedShareHelp}
              icon={<FieldIcon name="trail" color={palette.rust} />} onPress={() => share('detail')} />
            <Action label={t.cancel} secondary compact onPress={close} />
          </Panel>
        </View>
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: palette.scrim },
  position: { flexGrow: 1, justifyContent: 'flex-end', padding: space.md },
  sheet: { borderRadius: radius.sheet, overflow: 'hidden', width: '100%', maxWidth: 530, alignSelf: 'center' },
});
