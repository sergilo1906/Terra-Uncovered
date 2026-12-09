# Arquitectura Técnica 2.0 — Terra Uncovered

## 1. Principio rector: Evolución incremental y límites claros

Terra Uncovered 2.0 evoluciona sobre la base sólida verificada en las fases 22–34 (**React Native `0.88.1`, Expo SDK `58`, TypeScript, MapLibre `11.5.1`, Expo SQLite + WAL, H3-js `4.5.0`, catálogos Python/SQLite y copias `.terra` AES-256-GCM**) sin reescrituras totales innecesarias ([ADR-001](DECISIONS.md#adr-001--evolución-incremental-sobre-el-stack-actual-rn--expo--maplibre--sqlite--h3)).

### Límites estrictos entre los 10 dominios del sistema

| Dominio | Módulos objetivo | Responsabilidad exclusiva | Prohibiciones explícitas |
| --- | --- | --- | --- |
| **1. Interfaz (UI)** | `app/`, `src/screens/`, `src/components/` | Presentación, navegación, accesibilidad, gestos, estado visual local. | Prohibido abrir SQLite directamente o llamar a `expo-location`. |
| **2. Captura nativa** | `src/location/` (+ puente nativo si procede) | Permisos, suscripción primer/segundo plano, recuperación de entregas del SO, cola bruta. | Prohibido calcular H3, polígonos de niebla o reglas territoriales. |
| **3. Exploración física** | `src/exploration/` | Geodesia, radio 40 m, validación de salto/vuelo, segmentos e indexación H3. | Código puro TypeScript; sin imports de React Native ni Expo. |
| **4. Geografía y catálogos** | `src/geography/`, `src/landmarks/`, `tools/geography/` | Polígonos Admin 0/1/local, índice espacial, paquetes descargables y detección de visitas. | Sin estado de UI; catálogos públicos separados de SQLite personal. |
| **5. Recompensas** | `src/unlock/`, `src/services/achievements.ts`, `src/database/unlocks.ts` | Reglas Aventurero/Explorador/Viajero, distancias únicas, 52 logros, 10 rangos y XP. | Sin modificación de huellas físicas; idempotencia estricta. |
| **6. Recuerdos** | `src/memories/` (nuevo en F41–43) + `src/database/discoveryLedger.ts` | Álbumes, diario, gestión de fotos/EXIF/miniaturas, sugerencias y notas. | Sin inflar estadísticas físicas ni mezclar fotos sin ruta con `route_points`. |
| **7. Importación histórica** | `src/imports/` (nuevo en F41–42) | Parsers EXIF/GPX/GeoJSON/Timeline, deduplicación, lotes reversibles y procedencia. | Sin escribir directo en estadísticas sin pasar por validación y confirmación. |
| **8. Persistencia** | `src/database/`, `src/services/localBackup.ts` | Esquema SQLite WAL, migraciones v14+, instantáneas, copias `.terra` y ledger de novedades. | Toda escritura debe ser transaccional y compatible hacia atrás. |
| **9. Cartografía** | `src/maps/` | Estilos MapLibre 4 escalas, cámara, niebla orgánica, caché de teselas, marcadores y MBTiles. | Mover cámara o cambiar estilo nunca altera progreso ni crea huellas. |
| **10. Configuración** | `src/database/preferences.ts`, `src/services/ExplorationProvider.tsx` | Preferencias, idioma, unidades, perfiles GPS y coordinación de sesión. | Evitar re-renders globales por cada tick GPS mediante contextos acotados. |

---

## 2. Auditoría prioritaria del GPS y arquitectura para Fase 36

### 2.1 Diagnóstico de los fallos reales observados

El análisis de `src/location/*`, `src/database/gpsInbox.ts`, `src/maps/ExplorationMap.tsx`, `src/services/ExplorationProvider.tsx` y `app.json` revela **cinco causas encadenadas** (detalladas en [KNOWN_ISSUES.md](KNOWN_ISSUES.md)):

1. **Versión instalada vs código local (`ISS-001`, `ISS-002`):** El IPA instalado en iPhone desde `origin/main` (`1b728b4`, v1.0.2 build 3) no incluía `nativeMilliseconds()` ni las correcciones de fase 23–34. En iOS, Core Location entrega timestamps `Double` fraccionarios, por lo que `Number.isSafeInteger(timestamp)` rechazaba **todas** las ubicaciones nativas en `locateForMap()` y `recordLocations()`.
2. **Bloqueo mutuo en `locateForMap()` (`ISS-003`):** En `src/location/tracking.ts#L65-L69`, si `visibleSubscription || isBackgroundTrackingRegistered()` es cierto, `locateForMap()` omite `getCurrentPositionAsync()` y solo acepta `getLastKnownPositionAsync({ maxAge: 30_000, requiredAccuracy: 50 })`. Si la última muestra tiene > 30 s o > 50 m (habitual en interiores), el botón de ubicación devuelve `noPosition`.
3. **Ausencia de ubicación automática al abrir el mapa (`ISS-004`):** `ExplorationMap.tsx#L176-L181` arranca en `[0, 16]` (zoom 0) si SQLite no tiene un `fix` reciente, no dispara localización inicial al montar y cancela el auto-centrado si el usuario toca la pantalla (`cameraTouched.current = true`) antes de que llegue la primera muestra.
4. **Invisibilidad en reposo y rechazo > 22 m (`ISS-005`, `ISS-006`):** `gpsInbox.ts` descarta fixes > 22 m antes de guardar y no actualiza el `fix` visual cuando el usuario está quieto sin viaje abierto (`!current && !moving`). Resultado: el usuario abre la app en casa con permiso concedido y ni se ve en el mapa ni ve su primera zona revelada.
5. **Dualidad de captura en primer/segundo plano y limitaciones de `expo-location` en iOS (`ISS-007`):** En el perfil predeterminado `background`, `captureService.ts#L101` detiene `watchPositionAsync` incluso con la app abierta y confía en `startLocationUpdatesAsync` (`TaskManager`). Además, `adaptVisibleCapture` solo ajusta cadencia desde primer plano con ventana mínima de 90 s, y `startBackgroundTracking` fija `ActivityType.OtherNavigation` con `timeInterval`, parámetro que Core Location en iOS no garantiza cuando hay suspensión o cierre de app.

### 2.2 Arquitectura objetivo de 5 responsabilidades separadas

```
[1. Captura GPS Nativa] ──▶ [2. Persistencia & Caché Visual] ──▶ [3. Validación Evidencias] ──▶ [4. Procesamiento Exploración] ──▶ [5. Representación Visual]
  (Foreground Watch +          (gps_inbox WAL +                    (Frescura, precisión <=22m,      (Celdas H3, strokes 40m,          (Posición en vivo <=250m,
   Background Task /            last_visual_fix rápido)             vuelo, reposo, gaps)            viajes, lugares, premios)         halo, niebla orgánica, cámara)
   SignificantChange)
```

1. **Captura GPS nativa (`src/location/`):**
   - **Lectura inmediata al abrir / centrar:** Obtener `getLastKnownPositionAsync` sin rechazo duro por edad/precisión para mostrar posición rápida (atenuada si es antigua/imprecisa) mientras se dispara `getCurrentPositionAsync` / stream activo.
   - **Primer plano:** Mantener un `watchPositionAsync` ligero y reactivo mientras la app está en `active` (con permiso *When In Use* o *Always*), independientemente de si el perfil de fondo está activo, deduplicando por timestamp con el canal de fondo.
   - **Segundo plano:** `Location.startLocationUpdatesAsync(EXPLORATION_TASK)` cuando el usuario autoriza exploración automática y permiso *Always* (iOS) / *Background + Foreground Service* (Android).
   - **Normalización:** Sanitizar `nativeMilliseconds` en la frontera de entrada para todo `LocationObject` (iOS y Android) antes de cualquier comprobación.
2. **Persistencia de muestras:**
   - Separar `last_visual_fix` (posición reciente hasta ~250 m para mostrar dónde estás en el mapa y centrar cámara) de `gps_inbox` (cola WAL durable para exploración física).
   - No descartar silenciosamente el diagnóstico cuando llegan muestras de 25–100 m; registrar telemetría local de diagnóstico (`last_received`, `accuracy`) para distinguir «sin señal» de «señal imprecisa».
3. **Validación de evidencias:**
   - Conservar `MAX_GPS_ACCURACY_METERS = 22 m` para revelar niebla y acreditar metros/visitas (cero progreso falso).
   - Permitir una **primera revelación puntual en reposo** cuando llega el primer fix preciso válido (`<= 22 m`) tras activar la ubicación, sin abrir una expedición vacía en bucle (evitando viajes de 0 m en casa).
   - Mantener filtros de saltos imposibles, vuelos probables (`isProbableFlight`) y exclusión de ubicaciones simuladas (`mocked === true`).
4. **Procesamiento de exploración:**
   - Drenaje transaccional por lotes (`gpsBatchSize = 16`), cálculo H3 res. 13, trazos de 40 m, detección de tramos y colas separadas para territorios y monumentos.
   - **Simulación vs Real:** Aislamiento total de archivos SQLite y estado en `__DEV__`.
5. **Representación visual:**
   - Mapa arranca centrado en la última posición conocida o real sin esperar a pulsar centrar; el seguimiento visual de cámara (`follow`) no bloquea al usuario si mueve el mapa (pasa a `free` con botón claro de recentrar).
   - Si la precisión es > 22 m (ej. 45 m en interior), mostrar marcador y halo de incertidumbre suave con estado «Precisión aproximada · Esperando señal precisa para revelar».

### 2.3 Evaluación técnica: ¿JS mejorado (`expo-location`) o módulo nativo Swift?

| Criterio | Mejora incremental en `expo-location` + `expo-task-manager` | Módulo nativo Swift (`CoreLocation` dedicado) |
| --- | --- | --- |
| **Causa de los fallos actuales** | Resuelve 100 % de `ISS-002`, `ISS-003`, `ISS-004`, `ISS-005`, `ISS-006` y la falta de stream reactivo en primer plano de `ISS-007`. | Necesario solo si `expo-location` en iOS pierde entregas tras suspensión o limita `allowsBackgroundLocationUpdates` / `CLVisit` / `startMonitoringSignificantLocationChanges`. |
| **Complejidad de compilación (Windows + GH Actions)** | Cero impacto nuevo en `ios/`; compatible 100 % con `expo prebuild` y `ios-personal.yml`. | Exige mantener código Swift, bridging Expo Module, Podspec y pruebas sin Mac local (depende de CI macOS). |
| **Limitaciones inevitables de iOS** | iOS puede suspender apps en segundo plano y **no relanza automáticamente** tras un cierre forzado (*swipe-kill*) salvo eventos específicos (`SignificantLocationChange` / `CLVisit` con permiso *Siempre*). | Mismas restricciones del SO Apple; un módulo Swift permite usar `startMonitoringSignificantLocationChanges()` y `CLActivityType.fitness`/`other` dinámicamente sin pasar por JS. |

**Decisión técnica (ADR-003):**
- **Fase 36A (obligatoria primero):** Implementar la arquitectura de 5 capas en TypeScript sobre `expo-location` + `expo-task-manager` (ubicación inicial inmediata, dual foreground watcher + background task, separación visual vs exploración, primera revelación en reposo sin viajes basura, caché de última posición visual, diagnóstico enriquecido) y compilar IPA de prueba para el iPhone del propietario.
- **Fase 36B (condicionada a evidencia física):** Introducir un módulo nativo Swift ligero (Expo Module local en `modules/terra-location-ios/`) **únicamente si** el protocolo en iPhone físico demuestra cortes recurrentes de `CLLocationManager` en segundo plano o imposibilidad de recuperación automática tras suspensión prolongada del sistema. En ningún caso se prometerá captura tras *force-quit* si iOS la restringe.

### 2.4 Plan detallado de preparación para Fase 36

1. Auditar y refactorizar `src/location/tracking.ts` y `src/location/captureService.ts`: separar `getImmediateVisualPosition()` de `reconcileCapture()`, eliminar el bloqueo de `locateForMap()` cuando `recording === true`, activar `watchPositionAsync` en primer plano aunque el perfil sea `background` (evitando duplicados con `gps_inbox` por timestamp).
2. Actualizar `src/location/fixes.ts` y `src/database/gpsInbox.ts`: separar la tabla/preferencia ligera `last_visual_fix` (hasta 250 m para mostrar posición en mapa/Explorar) de la cola física `gps_inbox` (`<= 22 m`); añadir revelación inicial puntual segura si hay fix `<= 22 m` en reposo en primera exploración.
3. Actualizar `src/maps/ExplorationMap.tsx`: al abrir por primera vez sin viewport guardado (o con permiso recién concedido), solicitar y volar a la ubicación real sin cancelar el centrado por toques accidentales previos al primer fix; mostrar estado claro de precisión reducida o búsqueda GPS.
4. Añadir pruebas unitarias e integración en `tests/tracking.test.ts` y `tests/persistence.test.ts`: timestamps decimales iOS, `locateForMap` con captura activa, fix > 22 m visual sin huella, primer fix estacionario sin viaje falso, transición offline y recuperación tras interrupción.
5. Compilar en `.github/workflows/ios-personal.yml` (o verificar workflow) para ejecutar el protocolo físico de iPhone en [QUALITY_GATES.md](QUALITY_GATES.md).

---

## 3. Nuevo concepto cartográfico en 4 escalas (Fase 38)

El mapa pasa de una capa gris uniforme a un **Atlas Cartográfico Clásico con acabado móvil moderno** sobre MapLibre `11.5.1`.

### Jerarquía de las 4 escalas

| Escala | Rango Zoom | Elementos visibles y jerarquía | Comportamiento de la niebla y marcas |
| --- | --- | --- | --- |
| **1. MUNDIAL** | `0 – 4.4` | Continentes, océanos con tono sereno (`#78939B`), silueta de países, rótulos mayores y puntos/clusters de presencia global. | La niebla cubre el mundo con textura sutil de atlas antiguo dejando entrever geografía/relieve base suave; los países visitados/desbloqueados brillan en tono cálido pergamino/oro. |
| **2. NACIONAL** | `4.5 – 7.9` | Regiones, fronteras oficiales vs zonas de juego, ciudades principales, relieve continental (`Mapzen` hillshade) y grandes ríos/lagos. | Territorios desbloqueados muestran su silueta tintada suave; corredores de viajes principales visibles como trazos finos. |
| **3. REGIONAL** | `8.0 – 12.9` | Localidades, relieve topográfico detallado, carreteras primarias/secundarias, parques, costas y monumentos emblemáticos. | La niebla adquiere profundidad atmosférica; las áreas exploradas revelan el mapa físico detallado con bordes orgánicos suaves. |
| **4. LOCAL** | `13.0 – 20.0` | Calles, senderos, edificios, ríos/arroyos, marcadores personales, pines de fotos/recuerdos, posición precisa y halo GPS. | Revelación total al detalle de calle en el corredor de 40 m con **transición difuminada orgánica** (cero hexágonos visibles), animación suave al caminar y huella física claramente distinguible de premios territoriales. |

### Reglas cartográficas y offline
- **Atractivo al 0 %:** Incluso sin haber explorado nada, el mapa mantiene relieve continental/oceánico suave y proporciones equilibradas (no un muro gris muerto).
- **Controles compactos:** Cabecera flotante ligera, brújula discreta (visible al rotar o compacta), zoom/ubicación con gestos naturales (pellizco, rotación, doble toque), atribución colapsada en `ⓘ`.
- **Offline y caché:** Conservar MBTiles regionales (`mbtiles://`), límite de caché ambiental de 32 MiB y degradación automática transparente a Natural Earth local sin recargar la cámara abruptamente.
- **Honestidad visual vs matemática:** La suavización del borde y la niebla orgánica nunca añaden m² ni XP ni simulan polígonos no pisados (`H3` res. 13 sigue siendo la única fuente contable).

---

## 4. Evolución compatible de SQLite (V14 -> V2)

Las migraciones incrementales partirán siempre de `currentSchemaVersion = 14` (`src/database/schema.ts`), garantizando 100 % de compatibilidad con bases existentes y copias `.terra` v6–v14:

| Fase | Extensión prevista de esquema | Tablas / columnas | Compatibilidad garantizada |
| --- | --- | --- | --- |
| **F36** | Preferencia/estado ligero de última posición visual | `gps_runtime` (campos opcionales o `preferences` `last_visual_fix`) | Migración no destructiva o almacenamiento en preferencia JSON validada. |
| **F39** | Ledger de novedades pendientes al regresar | `unseen_discoveries` (`id`, `kind`, `ref_id`, `created_at`, `seen_at`) + flag bienvenida | No altera `cells`, `trips` ni `statistics`. |
| **F41–42** | Procedencia e importación histórica reversible | `import_batches`, `route_points.batch_id` (nullable), `imported_points` | `batch_id IS NULL` = exploración física real existente; borrar lote revierte sin tocar datos reales. |
| **F43** | Álbumes, recuerdos editoriales y media optimizada | `memories`, `memory_items`, `media_assets` (SHA-256, EXIF, ruta de miniatura local) | `trip_photos` antiguo sigue leyéndose y migrándose de forma transparente. |

---

## 5. Rendimiento, escalabilidad y línea base

### Qué está medido hoy (Evidencia real) vs Qué falta medir

| Métrica | Medición real disponible | Estado / Fuente | Objetivo V2 (a validar en iPhone físico) |
| --- | --- | --- | --- |
| **TypeScript / ESLint / Release Check** | `0` errores, `0` warnings, config válida | Medido hoy (Fase 35, Windows) | Mantener en `0` en cada fase. |
| **Suite Jest** | `299` pasadas, `2` omitidas (stress opt-in), `23` suites en `84,7 s` | Medido hoy (Fase 35, Node 22) | `100 %` verde en todas las fases. |
| **Arranque en frío Android (emulador)** | `1.217 ms` (muestra única fase 33) / `856 ms` actividad (fase 27) | Emulador API 36 (no teléfono real) | Arranque en caliente `< 1,5 s`; frío cercano a `~3 s` en dispositivo real. |
| **Cola GPS SQLite (1.000–1M entradas)** | Mediana `8–9 ms` / página de 16; máx `13–18 ms` (Node) | Medido en fase 33 (Node/SQLite) | `< 20 ms` por lote en iPhone/Android sin bloquear UI. |
| **Niebla en ciudad densa (100k–1M celdas)** | `1.135–1.265 ms` en frío (Node, `polygon-clipping`); `0,3–0,7 ms` incremental | Medido en fase 23 (Node) | `< 300 ms` carga inicial de vista y `~60 FPS` en pan/zoom en dispositivo real. |
| **Arranque, FPS, RAM, CPU, batería y IPA en iPhone real** | **NO MEDIDO TODAVÍA** | Pendiente de dispositivo físico | Medir con protocolo [QUALITY_GATES.md](QUALITY_GATES.md) en Fase 36 y Fase 49 (`< 0,5 %/h` reposo, `< 2 %/h` movimiento sobre control, respuesta táctil `< 100 ms`). |

### Cómo se comprobará el rendimiento en Fases 36–49
- **Pruebas automatizadas:** Mantener `scripts/benchmark-fog.cjs`, `scripts/benchmark-backup.cjs` y `scripts/qa/benchmark-*.cjs` para detectar regresiones algorítmicas en Node/SQLite.
- **Dispositivo real (iPhone):** Tiempos de arranque cronometrados (frío/caliente), registros de batería por hora con pantalla bloqueada (`Settings -> Battery` / protocolo 24 h), inspección del tamaño final del IPA de GitHub Actions y perfiles de memoria/FPS en Xcode Instruments cuando haya acceso a Mac/Instruments (o métricas de fotogramas/diagnóstico integrado en beta).
