// La clau només viu mentre l'usuari confirma la còpia o escriu la clau per restaurar-la.
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { atlasFields } from '../components/AtlasFields';
import { palette, space, typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import { normalizeRecoveryKey } from '../services/backupCipher';
import type { RequestBackupKey } from '../services/localBackup';
import { useExploration } from '../services/ExplorationProvider';

export function useBackupKeyDialog() {
  const pending = useRef<((value: string | null) => void) | null>(null);
  const closing = useRef<{ value: string | null } | null>(null);
  const [dialog, setDialog] = useState<{ key?: string } | null>(null);
  const requestKey: RequestBackupKey = (key) => new Promise((resolve) => {
    pending.current?.(null);
    pending.current = resolve;
    setDialog({ key });
  });
  function finish(value: string | null) {
    closing.current = { value };
    setDialog(null);
  }
  const complete = useCallback(() => {
    if (!closing.current) return;
    pending.current?.(closing.current.value);
    pending.current = null;
    closing.current = null;
  }, []);
  useEffect(() => {
    // El selector del sistema s'obre després de tancar el diàleg React Native.
    if (Platform.OS !== 'android' || dialog || !closing.current) return;
    const timer = setTimeout(complete, 0);
    return () => clearTimeout(timer);
  }, [dialog, complete]);
  useEffect(() => () => { pending.current?.(null); }, []);
  return { requestKey, keyDialog: (
    <Modal visible={!!dialog} transparent animationType="none" onRequestClose={() => finish(null)} onDismiss={complete}>
      {dialog && <BackupKeyDialog recoveryKey={dialog.key} finish={finish} />}
    </Modal>
  ) };
}

function BackupKeyDialog({ recoveryKey, finish }: { recoveryKey?: string; finish: (value: string | null) => void }) {
  const { t } = useExploration();
  const [input, setInput] = useState('');
  const candidate = normalizeRecoveryKey(input);
  return (
    <KeyboardAvoidingView style={styles.shade} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheet}>
          <Panel>
            <Text accessibilityRole="header" style={typography.title}>{t.recoveryKey}</Text>
            <Text style={typography.body}>{recoveryKey ? t.keepRecoveryKey : t.enterRecoveryKey}</Text>
            {recoveryKey
              ? <Text selectable style={styles.key}>{recoveryKey}</Text>
              : <TextInput accessibilityLabel={t.recoveryKey} value={input} onChangeText={setInput} maxLength={95}
                autoCapitalize="none" autoCorrect={false} autoComplete="off" secureTextEntry style={atlasFields.input} />}
            <Action label={recoveryKey ? t.savedRecoveryKey : t.continue} disabled={!recoveryKey && !candidate}
              onPress={() => finish(recoveryKey ?? candidate)} />
            <Action label={t.cancel} secondary onPress={() => finish(null)} />
          </Panel>
        </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  shade: { flex: 1, backgroundColor: 'rgba(22,17,13,0.84)' },
  sheet: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
  key: { ...typography.subheading, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', color: palette.ink },
});
