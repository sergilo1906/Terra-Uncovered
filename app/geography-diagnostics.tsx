// Aquesta ruta es tanca automàticament a les compilacions de producció.
import { Redirect } from 'expo-router';

export default function GeographyDiagnosticsRoute() {
  if (!__DEV__) return <Redirect href="/explore" />;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- El mapa de control es carrega només en desenvolupament.
  const { GeographyDiagnostics } = require('../src/development/GeographyDiagnostics') as typeof import('../src/development/GeographyDiagnostics');
  return <GeographyDiagnostics />;
}
