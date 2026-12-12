# AGENTS.md — Terra Uncovered 2.0

Contrato operativo compartido para todos los agentes que trabajen en **Terra Uncovered** (Codex, Gemini y colaboradores futuros). No dupliques aquí especificaciones completas; consulta los documentos canónicos en `docs/`.

## 1. Documentación canónica (fuente única de verdad)

| Documento | Propósito |
| --- | --- |
| [PRODUCT_V2.md](docs/PRODUCT_V2.md) | Visión «El mapa de tu vida», 5 pilares, ciclo principal, onboarding, novedades, 5 pestañas, fotos, importación histórica, diario y gamificación. |
| [ARCHITECTURE_V2.md](docs/ARCHITECTURE_V2.md) | Límites técnicos, arquitectura GPS de 5 capas, plan de Fase 36, cartografía en 4 escalas, evolución SQLite compatible y rendimiento. |
| [DESIGN_SYSTEM_V2.md](docs/DESIGN_SYSTEM_V2.md) | Paleta 2.0 evaluada (contrastes WCAG), tipografía, iconografía, texturas, componentes, movimiento reducido y modos claro/oscuro. |
| [ROADMAP_V2.md](docs/ROADMAP_V2.md) | Planificación oficial de las Fases 35 a 50 con alcance, dependencias, entregables y criterios de aceptación. |
| [TASKS.md](docs/TASKS.md) | Tablero operativo de tareas activas, preparación de la fase siguiente y bloqueos de coordinación. |
| [DECISIONS.md](docs/DECISIONS.md) | Registro único de decisiones de arquitectura y producto (ADR) y alternativas descartadas. |
| [KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | Registro único de incidencias (P0–P3) con evidencia, causa confirmada/probable y fase responsable. |
| [QUALITY_GATES.md](docs/QUALITY_GATES.md) | Matriz de calidad de 100 puntos, reglas de veto y protocolo de pruebas en iPhone real. |
| [FASE_35_AUDITORIA_Y_REPLANTEAMIENTO.md](docs/FASE_35_AUDITORIA_Y_REPLANTEAMIENTO.md) | Auditoría de partida: sincronización Git, versión instalada vs código actual, inventario A–F y líneas base medidas. |

Documentación histórica de referencia (fases 12–34): [PLAN_MAESTRO_100_BLOQUES.md](docs/PLAN_MAESTRO_100_BLOQUES.md), [FASE_33_AUDITORIA_INTEGRAL.md](docs/FASE_33_AUDITORIA_INTEGRAL.md), [SEGURIDAD-Y-PRIVACIDAD.md](docs/SEGURIDAD-Y-PRIVACIDAD.md), [INSTALAR_IPHONE_GRATIS.md](docs/INSTALAR_IPHONE_GRATIS.md).

## 2. Reglas innegociables de preservación de datos

1. **Identificadores nativos:** Conservar `app.terrauncovered.mobile` (`ios.bundleIdentifier` y `android.package` en `app.json`) y la compatibilidad de firma y actualización.
2. **Base de datos y progreso:** Nunca eliminar ni invalidar datos existentes (`cells`, `trips`, `route_points`, `territory_strokes`, `statistics`, `daily_exploration`, `visited_places`, `place_visits`, `expedition_archive`, `achievements`, `markers`, `personal_goals`, `preferences`, `trip_photos`, `geography_*`, `poi_*`, `unlock_*`). Toda evolución del esquema SQLite (actualmente **v16**) debe usar migraciones incrementales idempotentes en `src/database/schema.ts` y pruebas en `tests/persistence.test.ts`.
3. **Copias `.terra` y exportaciones:** Mantener compatibilidad de importación con copias v6+ cifradas con AES-256-GCM (`src/services/localBackup.ts`) y exportaciones GPX/GeoJSON (`src/services/routeFormats.ts`).
4. **Honestidad geográfica y gamificación:** No inventar kilómetros, superficie física ni trazados entre puntos desconectados; separar siempre exploración física confirmada, recompensa territorial, visita declarada y recuerdo histórico importado. Conservar los 52 IDs de logros y los 10 rangos.
5. **No desinstalar ni borrar datos** en dispositivos del propietario ni ejecutar `git reset --hard`, `git clean -fd` o `git push --force`.

## 3. Convenciones de código y arquitectura

- **Comentarios nuevos en catalán natural**, claros y centrados en el *porqué* (manteniendo la coherencia con `src/` y `app/`).
- **Textos de interfaz** en `src/i18n/` con paridad estricta `es` / `en` y sin texto suelto en JSX.
- **Separación de capas:** UI (`app/`, `src/screens/`, `src/components/`) no accede a SQLite ni a `expo-location` directamente; pasa por `src/services/` y `src/database/`. El motor geográfico puro (`src/exploration/`, `src/geography/`, `src/unlock/`) no importa React Native ni Expo.
- **Aislamiento de simulación:** La base de simulación (`scope === 'simulation'`) y sus rutas de desarrollo deben quedar estrictamente aisladas de `real` y excluidas de producción (`__DEV__`).
- **Dependencias:** No añadir paquetes npm ni módulos nativos Swift/Kotlin sin un ADR en `docs/DECISIONS.md` que justifique por qué no basta la arquitectura Expo/RN existente.
- **Cambios nativos (`app.json`, `plugins/`, código Swift/Kotlin):** Todo cambio nativo requiere validar `node scripts/check-release.cjs`, revisar impacto en `.github/workflows/ios-personal.yml` (compilación gratuita en GitHub Actions + firma Sideloadly) y no introducir servicios o capacidades de pago.

## 4. Flujo multiagente y control de ramas

- **Interfaz 2.0:** Usar los tokens de `src/design/`, los componentes de `src/components/v2/` y las reglas de [DESIGN_SYSTEM_V2.md](docs/DESIGN_SYSTEM_V2.md). Documentar excepciones de paleta, tipografía, iconos o navegación en un ADR. Mantener el estudio fuera del punto de entrada de producción.

- **Rama por fase:** Trabajar en ramas dedicadas (`fase36/...`, `fase37/...`), sin sobrescribir la historia compartida.
- **Coordinación entre Codex y Gemini:**
  - En las fases actuales en cola, **Codex** ejecuta la implementación principal; **Gemini** actúa en revisión cruzada, diseño, especificación y verificación cuando se incorpore.
  - Dos agentes **no** deben editar simultáneamente los mismos archivos. Antes de editar un módulo compartido, registrar la propiedad temporal en `docs/TASKS.md`.
  - No ejecutar una fase siguiente sin recibir su instrucción explícita.
- **Revisión cruzada:** Todo cambio no trivial debe contrastarse contra `docs/KNOWN_ISSUES.md`, `docs/QUALITY_GATES.md` y la regla de preservación de datos.

## 5. Seguridad, privacidad y pruebas obligatorias

- **Local-first y privacidad:** Sin cuentas obligatorias, sin telemetría oculta, sin publicidad, sin servidores propios. Las coordenadas del usuario nunca salen del dispositivo salvo exportación explícita del usuario.
- **Verificación mínima tras cambios de código (Windows):**
  ```powershell
  . .\scripts\windows-env.ps1
  node scripts/check-release.cjs
  npm.cmd run typecheck
  npm.cmd run lint
  npm.cmd test
  ```
- **Honestidad en los reportes:** Distinguir siempre entre comprobaciones ejecutadas en Node/Jest/emulador y verificaciones pendientes en iPhone real. Nunca inventar mediciones ni dar por probadas capacidades nativas iOS sin evidencia física.
