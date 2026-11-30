// La persona controla la recollida i veu l'informe complet abans d'obrir el selector natiu.
import { useState } from 'react';
import { Text } from 'react-native';
import { typography } from '../components/theme';
import { Action, Panel } from '../components/ui';
import type { Language } from '../i18n/strings';
import { enableBetaMetrics, eraseBetaMetrics, readBetaReport } from '../services/betaMetrics';
import { clearBetaExport, shareExport } from '../services/shareExports';
import { useAtlasQuery } from '../services/useAtlasQuery';

export const betaTitle = { es: 'Diagnóstico de la beta', en: 'Beta diagnostics' } as const;
const copy = {
  es: {
    privacy: 'Si participas, este teléfono cuenta aperturas, actividad confirmada, descubrimientos y errores durante 31 días. El informe no contiene coordenadas, fechas exactas, lugares, fotos ni identificadores. Tú decides si lo compartes.',
    enable: 'Aceptar y activar diagnóstico', enabled: 'Diagnóstico activado en este teléfono.',
    previousBuild: 'El informe pertenece a otra compilación. Puedes exportarlo, borrarlo y activar un nuevo diagnóstico.',
    disable: 'Desactivar y borrar diagnóstico', preview: 'Ver informe antes de compartir', share: 'Compartir este informe',
    failure: 'No se pudo completar la operación. Puedes volver a intentarlo.', sooner: 'Los datos se registran desde este momento.',
  },
  en: {
    privacy: 'If you opt in, this phone counts opens, recorded activity, discoveries and errors for 31 days. The report contains no coordinates, exact dates, places, photos or identifiers. You choose whether to share it.',
    enable: 'Agree and enable diagnostics', enabled: 'Diagnostics are enabled on this phone.',
    previousBuild: 'This report belongs to a different build. You can export it, erase it and start diagnostics again.',
    disable: 'Turn off and erase diagnostics', preview: 'Review report before sharing', share: 'Share this report',
    failure: 'The operation could not be completed. You can try again.', sooner: 'Counting begins from this point.',
  },
};

const loadReport = () => readBetaReport();

export function BetaDiagnostics({ lang, welcome = false }: { lang: Language; welcome?: boolean }) {
  const words = copy[lang];
  const report = useAtlasQuery('beta', loadReport);
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function perform(task: () => Promise<void>) {
    setBusy(true);
    setFailed(false);
    try { await task(); } catch { setFailed(true); } finally { setBusy(false); }
  }

  return <Panel>
    <Text accessibilityRole="header" style={typography.title}>{betaTitle[lang]}</Text>
    <Text style={typography.body}>{words.privacy}</Text>
    {report.data && <Text accessibilityLiveRegion="polite" style={typography.body}>
      {report.data.buildChanged ? words.previousBuild : words.enabled}
    </Text>}
    {report.data === null && <>
      <Text style={typography.small}>{words.sooner}</Text>
      <Action label={words.enable} disabled={busy} onPress={() => {
        void perform(async () => { await enableBetaMetrics(); report.refresh(); });
      }} />
    </>}
    {!!report.data && <>
      <Action label={words.disable} secondary disabled={busy} onPress={() => {
        void perform(async () => {
          await eraseBetaMetrics();
          setPreview(undefined);
          report.refresh();
          clearBetaExport();
        });
      }} />
      {!welcome && <Action label={words.preview} disabled={busy} onPress={() => {
        void perform(async () => {
          const current = await readBetaReport();
          setPreview(current ? JSON.stringify(current, null, 2) : undefined);
        });
      }} />}
      {!!preview && <>
        <Text selectable style={typography.small}>{preview}</Text>
        <Action label={words.share} disabled={busy} onPress={() => {
          void perform(() => shareExport('beta.json', preview, 'application/json', betaTitle[lang]));
        }} />
      </>}
    </>}
    {(failed || report.failed) && <Text accessibilityRole="alert" style={typography.body}>{words.failure}</Text>}
  </Panel>;
}
