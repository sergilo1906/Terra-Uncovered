# Fase 35 — Auditoría Profesional, Especificación Funcional y Replanteamiento Integral

Documento ejecutivo de partida de **Terra Uncovered 2.0**. Reúne la auditoría real del estado actual del repositorio, el contraste entre la versión instalada en el iPhone del propietario y el código local, el inventario clasificado (`A–F`) de todos los sistemas, la auditoría UX/UI con evidencia visual disponible y las mediciones base ejecutadas en esta sesión.

Las especificaciones detalladas de producto, arquitectura, diseño, decisiones, incidencias, hoja de ruta y calidad viven en sus documentos canónicos enlazados desde [AGENTS.md](../AGENTS.md).

---

## 1. Sincronización Git y diferencia entre la versión instalada y el código actual

### Comprobación de repositorio
- **Rama inicial local:** `fase34/instalacion-personal-iphone` (`b693db4`).
- **Remoto (`origin/main`):** `1b728b4` (*Repair npm lock resolution in personal iOS workflow*).
- **Ancestro común (`git merge-base`):** `bf08bd8` (*Phase 34: prepare smaller EAS upload and personal iPhone installation checks*).
- **Integración ejecutada:** Se creó la rama `fase35/auditoria-y-replanteamiento` desde `fase34/instalacion-personal-iphone` y se integró `origin/main` limpiamente sin conflictos (`git merge origin/main`), incorporando `.github/workflows/ios-personal.yml`, `scripts/build-ios-unsigned.sh` y `docs/INSTALAR_IPHONE_GRATIS.md` mientras se conservan íntegras todas las modificaciones locales de las fases 22–34. No se ejecutó ningún comando destructivo (`reset --hard`, `clean -fd`, `push --force`).

### Evidencia de la versión instalada en el iPhone del propietario vs código actual

| Aspecto | Versión instalada (`origin/main` `1b728b4` vía GH Actions + Sideloadly) | Código actual integrado (`fase35/auditoria-y-replanteamiento`) |
| --- | --- | --- |
| **Versión / Build** | `1.0.2` · `ios.buildNumber: "3"` · `android.versionCode: 3` | `1.1.1` · `ios.buildNumber: "5"` · `android.versionCode: 5` |
| **Bundle ID** | `app.terrauncovered.mobile` | `app.terrauncovered.mobile` (conservado) |
| **Alcance de fases** | Línea remota `bf08bd8` + flujo de IPA sin firmar (`b239341`, `1b728b4`), **sin** los 187 archivos de trabajo local consolidado de fases 22–34. | Incluye las fases 22–34 completas + workflow gratuito de iOS (`ios-personal.yml`). |
| **Bug crítico iOS en `src/location/`** | `fixes.ts`, `tracking.ts` y `recordings.ts` **carecen** de `nativeMilliseconds()`. Core Location entrega timestamps decimales en iOS que fallan `Number.isSafeInteger()` (`ISS-002`). | Incluye `nativeMilliseconds()` en `1.1.1`, aunque persisten `ISS-003`..`ISS-007` (bloqueo de `locateForMap` con captura activa, falta de centrado inicial, descarte en reposo y de muestras > 22 m). |
| **Niebla y snapshot SQLite** | Sin recuperación de cancelación de niebla ni instantáneas WAL de fase 33. | Incluye correcciones de `useFog.ts`, `useTerritoryFog.ts` y `readSnapshot` de fase 33. |

---

## 2. Inventario real del estado actual y clasificación (A–F)

Criterios de clasificación: **A** Conservar · **B** Mejorar · **C** Rediseñar · **D** Sustituir · **E** Eliminar (solo si es redundante y justificado) · **F** Pendiente de comprobación física en dispositivo.

### 2.1 Rutas y navegación (`app/`)

| Sistema / Archivo | Estado real observado | Clasificación | Justificación |
| --- | --- | :---: | --- |
| `app/_layout.tsx` | Splash seguro, `ErrorBoundary`, `ExplorationProvider`, Stack protegido por `welcomed`. | **B** | Sólido y probado; adaptar en F40 a las 5 pestañas y rutas nuevas de Recuerdos/Perfil. |
| `app/index.tsx` | Redirige a `/explore` si `welcomed=true`, si no abre `WelcomeScreen`. | **B** | Mantener guardia, pero alinear con nuevo onboarding breve (F39). |
| `app/(field)/_layout.tsx` | Tab bar inferior con 4 pestañas (`explore`, `discover`, `passport`, `progress`). | **C** | Rediseñar a 5 pestañas (`MAPA`, `EXPLORAR`, `RECUERDOS`, `PASAPORTE`, `PERFIL`) en F40 (`ADR-005`). |
| `app/(field)/explore.tsx`..`progress.tsx` | Puntos de entrada de las 4 pestañas. | **C** | Reemplazar `progress` por `memories` y `profile` manteniendo aliases de rutas por compatibilidad. |
| `app/journal.tsx`, `stats.tsx`, `settings.tsx` | Rutas sueltas en Stack fuera del tab bar. | **B / E parcial** | `journal` y `stats`/`settings` pasan al árbol principal de `RECUERDOS` y `PERFIL` (conservar redirecciones ligeras si hay enlaces previos). |
| `app/places.tsx`, `territories.tsx`, `achievements.tsx`, `history.tsx`, `summary/[id].tsx`, `+not-found.tsx`, `geography-diagnostics.tsx` | Rutas secundarias funcionales con validación de parámetros. | **B** | Conservar comportamiento robusto de retorno/errores; actualizar presentación a Diseño 2.0 (F40–F46). |

### 2.2 Pantallas (`src/screens/`)

| Pantalla | Estado real observado (código / capturas Android) | Clasificación | Justificación |
| --- | --- | :---: | --- |
| `WelcomeScreen.tsx` | 4 pasos informativos; permite entrar al mapa sin pedir ni mostrar ubicación (`01-bienvenida.png`). | **C** | Rediseñar onboarding en F39 para localizar al usuario en segundos y revelar la primera zona. |
| `ExploreScreen.tsx` | Mapa + panel inferior `ExpeditionPanel` + tarjeta `useAtlasBrief` (`06-mapa-parcial.png`). | **C** | Rediseñar UX del panel inferior (quitar sensación de «obligatorio iniciar expedición») y mejorar tarjeta de novedades (F38–F39). |
| `DiscoverScreen.tsx` | Buscador local + ubicación manual (`Your GPS location`) + textos algorítmicos (`07-explorar.png`). | **C** | Rediseñar en F45: ubicación automática compartida, recomendaciones inspiradoras sin jerga de distancia requerida. |
| `PassportScreen.tsx` + `PassportCollections.tsx` | Portada oscura + tabla `Ledger` de ceros + muchas filas de chips (`12-pasaporte.png`). | **C** | Rediseñar en F44: menos tabla administrativa, mayor protagonismo visual a sellos y 7 tipos de hitos. |
| `StatsScreen.tsx` + `PersonalGoals.tsx` | Métricas duplicadas con Pasaporte + rejilla de filtros envolventes (`14-progreso.png`). | **C** | Transformar en pestaña `PERFIL` limpia en F47 (integrando ajustes y metas opcionales sin duplicar Pasaporte). |
| `JournalScreen.tsx` + `ExpeditionSummaryScreen.tsx` | Tarjetas de ruta con mini SVG beige, notas y enlace a fotos enterrado (`16-diario.png`). | **C** | Evolucionar en F43 a pestaña `RECUERDOS` protagonizada por fotos, álbumes y recuerdos editoriales sin exigir GPS. |
| `JourneyPhotos.tsx` | Máximo 4 fotos `base64` en SQLite, `exif: false`, sin cámara. | **D** | Sustituir almacenamiento `base64` en SQLite por gestión de media local + EXIF + cámara + sugerencias (F41, F43). |
| `HistoryScreen.tsx` | Mapa de solo lectura con filtros por fecha y comparación. | **B** | Base lógica buena; mejorar línea temporal interactiva y filtro físico/importado en F46. |
| `AchievementsScreen.tsx` | 52 logros con sellos y barra; muestra `"celdas únicas"` como texto técnico. | **B / C** | Conservar los 52 logros/reglas; mejorar visual y explicaciones humanas en F44. |
| `TerritoriesScreen.tsx` + `LandmarksScreen.tsx` | Directorios completos con búsqueda cancelable, cobertura y fichas reales. | **B** | Lógica muy sólida; refinar UX visual y fichas en F45. |
| `SettingsScreen.tsx` + subpantallas (`BackupSettings`, `OfflineMapSettings`, `GeographySettings`, `StorageSettings`, `TrackingDiagnostics`, `BetaDiagnostics`) | 9 filas densas en menú plano (`21-ajustes.png`); diagnóstico GPS muy útil en beta. | **C (menú) / B (motores)** | Reagrupar bajo `PERFIL` en 4–5 bloques claros (F47); conservar herramientas de diagnóstico, copias y mapas offline. |

### 2.3 Componentes UI (`src/components/`)

| Componente | Estado real | Clasificación | Justificación |
| --- | --- | :---: | --- |
| `theme.ts`, `ui.tsx`, `Editorial.tsx`, `AtlasFields.tsx` | Sistema 1.0 funcional y accesible (contrastes verificados), pero rígido y administrativo (`Ledger`, `AtlasChoices` en bloque). | **C** | Evolucionar a Sistema de Diseño 2.0 en `src/design/` y `src/components/v2/` en F37 (`DESIGN_SYSTEM_V2.md`). |
| `AreaChart.tsx`, `CalendarFilter.tsx`, `RoutePreview.tsx` | Gráficos y filtros correctos en fechas/unidades. | **B** | Conservar lógica de intervalos; refinar acabado visual en F37/F46/F47. |
| `useReducedMotion.ts`, `reducedMotionPreference.ts`, `FieldFeedback.tsx` | Gestión unificada de movimiento reducido y háptica en primer plano. | **B / F** | Conservar; verificar háptica física en iPhone (`F`) y refinar en F48. |
| `ShareAtlasDialog.tsx`, `TerritoryObjectives.tsx`, `TerritoryRecord.tsx`, `ExpeditionFinds.tsx` | Componentes de negocio bien acoplados a reglas de F24–F30. | **B** | Conservar reglas; adaptar diseño de tarjetas/diálogos en F37–F45. |

### 2.4 Motor GPS (`src/location/` y `src/database/gpsInbox.ts`)

| Módulo | Estado real | Clasificación | Justificación |
| --- | --- | :---: | --- |
| `tracking.ts` (`locateForMap`, `trackingPermission`, `startBackgroundTracking`) | `locateForMap` se bloquea si hay captura activa; permisos bien estructurados pero sin stream dual. | **C / F** | Rediseñar urgente en F36 (`ISS-003`, `ISS-007`) y probar en iPhone físico (`F`). |
| `captureService.ts` | Serialización por cola; pero desactiva watcher en primer plano para perfil `background`. | **C / F** | Rediseñar en F36 para mantener observador reactivo en primer plano + fondo coordinados (`ISS-007`). |
| `fixes.ts` (`nativeMilliseconds`, `receivedFixes`, `usableFix`) | `nativeMilliseconds` falta en `origin/main` 1.0.2; `usableFix` bloquea > 22 m incluso para vista. | **B / C** | Conservar filtros físicos estrictos; separar validación visual (`<= 250 m`) de validación física (`<= 22 m`) en F36. |
| `trackingPolicy.ts` | Lógica de vuelos, reposo, anclaje y cadencias adaptativas. | **B / F** | Lógica probada en laboratorio; validar comportamiento y batería real en iPhone (`F`). |
| `backgroundTask.ts`, `recordings.ts`, `status.ts`, `gpsNotices.ts`, `useExpeditionTracking.ts` | Cola durable por lotes de 16 y protección ante revocación/disco lleno. | **B / F** | Conservar pipeline transaccional WAL; adaptar en F36 a separación visual/física y diagnóstico. |
| `gpsInbox.ts` | Descarta muestras en reposo sin viaje abierto (`ISS-005`) y fija umbral 22 m en tabla. | **C** | Permitir actualización visual y primer descubrimiento puntual honesto en reposo sin abrir expediciones falsas (F36). |

### 2.5 Motores geográficos, niebla y cartografía (`src/exploration/`, `src/maps/`, `src/geography/`, `src/landmarks/`, `src/unlock/`)

| Módulo | Estado real | Clasificación | Justificación |
| --- | --- | :---: | --- |
| `src/exploration/*` (`engine.ts`, `footprint.ts`, `sphere.ts`, `territory.ts`, `config.ts`, `places.ts`) | Motor geodésico y H3 res. 13 (40 m radio) verificado con PROJ/WGS84 y antimeridiano. | **A** | Núcleo matemático excelente; conservar intacto sin inflar áreas ni cambiar radio. |
| `src/geography/*`, `src/landmarks/*`, `src/unlock/*`, `tools/geography/*` | 258 países, 1.189 zonas, 12.498 fichas visitables, reglas `rules.json`, descargas verificadas SHA-256. | **A / B** | Conservar arquitectura y catálogos; mejorar cobertura y comunicación de parcialidad en F44–F45. |
| `src/maps/fog.ts`, `fogTiles.ts`, `useFog.ts`, `useTerritoryFog.ts` | Geometría inversa sin hexágonos, caché de 36 regiones, recuperación tras cancelación; coste > 1 s en ciudad densa en frío. | **B** | Conservar exactitud geométrica; optimizar caché/rendimiento en F38/F49. |
| `src/maps/atlasStyle.ts`, `atlasDetail.ts`, `atlasPalette.ts`, `FogLayers.tsx`, `AtlasHud.tsx`, `AtlasOptions.tsx` | Estilo funcional pero niebla plana gris (`06-mapa-parcial.png`), atribución invasiva y controles densos. | **C** | Rediseñar en F38 para las 4 escalas, niebla orgánica y HUD limpio. |
| `src/maps/ExplorationMap.tsx` | Arranca en `[0, 16]` sin localizar automáticamente y cancela auto-centrado al primer toque. | **C / F** | Corregir centrado inicial en F36; pulir cámara, marcadores y Safe Areas iOS en F38. |
| `src/maps/offlineRegion.ts`, `regionDownloads.ts`, `mapCache.ts`, `MarkerBook.tsx`, `TerritorySheet.tsx` | Mapas MBTiles offline (hasta 3.000 teselas/50 MB), marcadores agrupados en MapLibre. | **B / F** | Conservar y verificar MBTiles nativamente en iPhone (`F`); pulir UI en F38. |

### 2.6 Estado global, base de datos, copias y compilación

| Módulo | Estado real | Clasificación | Justificación |
| --- | --- | :---: | --- |
| `src/services/ExplorationProvider.tsx` + `useAtlasQuery.ts` + `progressRefresh.ts` | Contexto amplio centralizado; `AtlasSession` y `AtlasMessages` separados; serialización de refrescos. | **B** | Conservar base; en F36 integrar posición visual y en F49 perfilar renders React. |
| `src/services/useAtlasBrief.ts` | Solo ventana temporal en preferencias sin ledger persistente de vistos. | **D** | Sustituir en F39 por tabla `unseen_discoveries` con estados A–F. |
| `src/database/schema.ts` + repositorios (`explorationRepository`, `atlasRepository`, `discoveryLedger`, `unlocks`, `landmarkVisits`, `passport`, `daily`) | SQLite WAL v14 muy robusto, migraciones v0->v14 probadas, instantáneas `readSnapshot`. | **A / B** | Conservar todas las tablas/datos existentes; extender incrementalmente desde v15 en F39/F41/F43. |
| `src/services/localBackup.ts`, `backupCipher.ts`, `backupSchedule.ts`, `routeFormats.ts`, `shareExports.ts` | Copias `.terra` AES-256-GCM en bloques 256 KiB; exportaciones GPX 1.1 / GeoJSON RFC 7946 streaming. | **A / B / F** | Conservar compatibilidad total; ampliar en F43 para incluir media optimizada y verificar iOS Archivos (`F`). |
| `app.json`, `eas.json`, `plugins/*`, `.github/workflows/ios-personal.yml`, `scripts/build-ios-unsigned.sh` | Config reproducible Expo 58, protección SQLite Swift (`withLocalDataProtection`), workflow IPA gratis. | **A / B / F** | Conservar `app.terrauncovered.mobile` y workflow gratuito; en F41/F43 revisar permisos de cámara/galería y evaluar F36B. |

---

## 3. Auditoría UX/UI (evidencia visual + revisión estática)

### Evidencia visual observada en capturas reales Android (Fase 27, `dist/QA-Fase27/despues/`)
Se inspeccionaron directamente `01-bienvenida.png`, `06-mapa-parcial.png`, `07-explorar.png`, `12-pasaporte.png`, `14-progreso.png`, `16-diario.png` y `21-ajustes.png`. *(Nota: las capturas pertenecen a Android emulado; la apariencia exacta en iPhone físico y las notas subjetivas en iOS quedan marcadas como revisión estática / pendiente de dispositivo físico).*

1. **Aspecto administrativo y saturación (`14-progreso.png`, `12-pasaporte.png`, `21-ajustes.png`):**
   - `Progreso` y `Pasaporte` replican grandes cuadrículas `Ledger` con múltiples contadores en `0` y etiquetas largas que rompen a 2–3 líneas.
   - Los filtros (`All history`, `Day`, `Week`, `Month`, `Year` en `Progreso`; `Stamps`/`Collections` + filtros de tipo y orden en `Pasaporte`) crean hileras pesadas de cajas rectangulares.
   - `Ajustes` (`21-ajustes.png`) apila 9 filas homogéneas con iconos repetidos en una sola tarjeta plana.
2. **Mapa y HUD (`06-mapa-parcial.png`):**
   - La niebla sólida `#89837A` oscurece y aplana gran parte de la pantalla; las zonas sin descubrir no transmiten sensación de atlas vivo.
   - La píldora de atribuciones ocupa casi todo el ancho inferior en 2 líneas justo encima de un panel inferior oscuro con botón rojo `"Start expedition"`.
3. **Búsqueda y descubrimiento (`07-explorar.png`):**
   - Muestra un bloque vacío pidiendo pulsar `"Your GPS location"` y textos crudos de motor (`"New distance still required · 37.113 km"`).
4. **Recuerdos invisibles (`16-diario.png` + revisión estática de `JourneyPhotos.tsx`):**
   - El Diario muestra `"Exploration trip"` + 3 métricas numéricas + un recuadro SVG minimalista, sin protagonismo fotográfico. Las fotos están enterradas al final de la ficha individual y sin cámara ni EXIF.
5. **Onboarding (`01-bienvenida.png` + revisión estática `WelcomeScreen.tsx`):**
   - Estética sobria correcta en paso 1, pero requiere 4 pasos antes de pedir ubicación y permite aterrizar en un mapa vacío `[0, 16]` sin localización.

### Síntesis de deficiencias UX/UI (revisión estática adicional)
- Duplicación funcional de métricas entre `StatsScreen` y `PassportScreen`.
- Ausencia de modo oscuro/claro equilibrado para tarjetas editoriales vs controles modernos.
- Icono de perfil/ajustes arriba a la derecha desconectado de la barra de navegación inferior.
- Falta de estados vacíos inspiradores y de celebraciones diferenciadas para descubrimientos vs logros vs recuerdos.

---

## 4. Mediciones de línea base ejecutadas en Fase 35

Ejecutadas directamente en esta sesión sobre la rama `fase35/auditoria-y-replanteamiento` (Windows, Node `v22.23.5`):

| Comprobación | Resultado medido | Observaciones / Alcance |
| --- | --- | --- |
| `node scripts/check-release.cjs` | **PASS** (exit `0`) | Versiones `1.1.1`, `app.terrauncovered.mobile` y perfiles EAS coherentes. |
| `npm.cmd run typecheck` (`tsc --noEmit`) | **PASS** (exit `0`) | `0` errores de TypeScript en todo el proyecto. |
| `npm.cmd run lint` (`eslint . --max-warnings 0`) | **PASS** (exit `0`) | `0` errores y `0` advertencias. |
| `npm.cmd test` (`jest`) | **PASS** (exit `0`) — `23/23` suites | **`299 passed`, `2 skipped`**, `301 total` en **`84,726 s`** (los 2 skipped son los benchmarks de estrés opt-in de GPS y desbloqueos). |
| Cálculo WCAG 2.2 de paleta 2.0 | **PASS con restricciones** | Detectados fallos de contraste si se usase `#66765C` (`4,40:1`) o `#78939B` (`2,95:1`) como texto sobre `#F8F3E9`; documentados derivados seguros en `DESIGN_SYSTEM_V2.md` y `ADR-006`. |

**Aspectos explícitamente NO medidos en esta fase (pendientes de dispositivo físico):**
- FPS reales de MapLibre en iPhone, arranque en frío/caliente en iPhone, RAM/CPU de Xcode Instruments, consumo de batería 24 h con pantalla bloqueada, tamaño final del IPA de 2.0, comportamiento físico de `CLLocationManager`, Safe Areas en Dynamic Island y VoiceOver/háptica real.

---

## 5. Preparación inmediata para la Fase 36

La Fase 36 (**GPS, ubicación inmediata y seguimiento automático**) queda completamente especificada y lista para ejecutarse al recibir su prompt:
- **Plan técnico:** [ARCHITECTURE_V2.md §2](ARCHITECTURE_V2.md#2-auditoría-prioritaria-del-gps-y-arquitectura-para-fase-36).
- **Incidencias objetivo:** `ISS-001` a `ISS-008` en [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
- **Tareas preparadas:** `T36-01` a `T36-07` en [TASKS.md](TASKS.md).
- **Validación física posterior:** Protocolo de 16 puntos en [QUALITY_GATES.md §3](QUALITY_GATES.md#3-protocolo-sencillo-de-pruebas-en-el-iphone-real-para-el-propietario).
