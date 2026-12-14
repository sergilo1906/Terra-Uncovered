# Arquitectura Técnica 2.0 — Terra Uncovered

## 1. Principio rector: Evolución incremental y límites claros

Terra Uncovered 2.0 conserva Expo SDK 58, React Native 0.88, TypeScript, MapLibre 11.5.1, Expo SQLite con WAL, H3-js 4.5.0, catálogos Python/SQLite y copias `.terra` con AES-256-GCM. [ADR-001](DECISIONS.md#adr-001--evolución-incremental-sobre-el-stack-actual-rn--expo--maplibre--sqlite--h3)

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

## Navegación principal

Expo Router monta cinco pestañas en `app/(field)/_layout.tsx`, en orden `/explore` (Mapa), `/discover` (Explorar), `/memories`, `/passport` y `/profile`. Mapa conserva la entrada tras la bienvenida y los parámetros de foco. La barra usa los eventos y `navigateToTab` de Expo Router. El historial conserva Atrás, los filtros y la cámara. Las pantallas anteriores quedan montadas y sus vistas nativas siguen adjuntas. Las consultas y lecturas visuales que dependen del foco usan sus condiciones existentes. El proveedor de exploración sigue situado por encima de las rutas.

- `/memories` presenta el diario y enlaza al mapa histórico (`/history`). La ficha y sus notas y fotos se abren en la pila existente con `/journal?openTrip=<id>`. Ese enlace conserva el modo de edición anterior. Una selección en la lista abre la ficha en lectura. `/journal` sin identificador abre Recuerdos.
- `/profile` reutiliza las estadísticas y abre `/settings` y `/achievements`. El detalle de un logro admite su identificador de catálogo desde una novedad. `/progress` y `/stats` redirigen al Perfil.
- `/places` y `/territories` conservan sus identificadores y coordenadas de encuadre. Una expedición con puntos guardados puede centrar el mapa en su inicio. El retorno usa la ficha correspondiente y abre las expediciones en lectura. El mapa consume el retorno una vez.
- Explorar monta el editor de metas existente al abrirlo. Las consultas de metas y de la lista del diario se activan con la pantalla visible. El esquema y la configuración nativa permanecen en la base anterior.

## 2. Captura GPS y exploración automática

Los fallos de partida se documentan en [KNOWN_ISSUES.md](KNOWN_ISSUES.md). El [informe de la fase 36](FASE_36_GPS_Y_EXPLORACION_AUTOMATICA.md) registra las decisiones, las comprobaciones y la validación física pendiente.

| Responsabilidad | Implementación |
| --- | --- |
| Captura y permisos | `tracking.ts`, `captureService.ts` y `backgroundTask.ts` coordinan un observador físico en primer plano o la tarea global de Expo. El arranque, la adaptación y la parada se serializan. |
| Persistencia | `gpsInbox.ts` guarda muestras ordenadas en SQLite WAL antes de calcular huellas. Un lote elimina sus entradas solamente al confirmar la misma transacción que guarda sus efectos. |
| Validación | `fixes.ts` sanea las muestras nativas. `trackingPolicy.ts` distingue reposo, movimiento y posible vuelo. `exploration/engine.ts` limita unión de puntos, salto, radio y precisión. |
| Exploración | `explorationRepository.ts` guarda una primera huella de reposo corroborada, expediciones y trazos. Las colas de geografía y lugares conservan las muestras válidas si falta un catálogo local. |
| Presentación | `mapPosition.ts` consulta permiso y caché del sistema y escucha actualizaciones durante una ventana breve. El indicador visual se conserva en memoria. `ExplorationMap.tsx` lo consume sin cambiar el progreso. |
| Recuperación | El proveedor de aplicación reconcilia preferencia, permisos, registro nativo y cola al abrir. El diagnóstico distingue registro nativo, última entrega, última muestra válida y movimiento estimado. |

El radio de huella sigue en **40 m**, el límite físico en **22 m** y la indexación en **H3 resolución 13**. El mapa puede mostrar posiciones aproximadas. Un viaje agrupa evidencias y se abre al confirmar movimiento. Al pausarlo con la exploración automática activa, la huella y los contadores globales siguen avanzando con muestras válidas. Después de reanudar, el diario abre un tramo nuevo. La pausa global detiene la entrada de nuevas muestras.

Expo Location y Task Manager conservan la integración nativa multiplataforma. El consumidor instalado de iOS usa actualizaciones estándar y cambios significativos de Core Location. La app aplica los límites de la plataforma, con un único registro físico y una lectura visual breve. Los tiempos de actualización, la batería y la entrega con pantalla bloqueada se comprobarán en dispositivos. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Core Location en segundo plano](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background)

---

## 3. Nuevo concepto cartográfico en 4 escalas (Fase 38)

El mapa pasa de una capa gris uniforme a un **Atlas Cartográfico Clásico con acabado móvil moderno** sobre MapLibre `11.5.1`.

### Jerarquía de las 4 escalas

| Escala | Rango Zoom | Elementos visibles y jerarquía | Comportamiento de la niebla y marcas |
| --- | --- | --- | --- |
| **1. MUNDIAL** | `0 – 3.5` | Continentes, océanos con tono sereno (`#78939B`), silueta de países, rótulos mayores y puntos/clusters de presencia global. | La niebla cubre el mundo con textura sutil de atlas antiguo dejando entrever geografía/relieve base suave; los países visitados/desbloqueados brillan en tono cálido pergamino/oro. |
| **2. NACIONAL** | `3.5 – 7` | Regiones, fronteras oficiales vs zonas de juego, ciudades principales, relieve continental (`Mapzen` hillshade) y grandes ríos/lagos. | Territorios desbloqueados muestran su silueta tintada suave; corredores de viajes principales visibles como trazos finos. |
| **3. REGIONAL** | `7 – 12.5` | Localidades, relieve topográfico detallado, carreteras primarias/secundarias, parques, costas y monumentos emblemáticos. | La niebla adquiere profundidad atmosférica; las áreas exploradas revelan el mapa físico detallado con bordes orgánicos suaves. |
| **4. LOCAL** | `12.5 – 20.0` | Calles, senderos, edificios, ríos/arroyos, marcadores personales, posición precisa y halo GPS. | Revelación total al detalle de calle en el corredor de 40 m con **transición difuminada orgánica** (cero hexágonos visibles), animación suave al caminar y huella física claramente distinguible de premios territoriales. |

### Reglas cartográficas y offline
- **Atractivo al 0 %:** Incluso sin haber explorado nada, el mapa mantiene costas, océanos despejados y relieve terrestre general donde hay DEM.
- **Controles compactos:** Cabecera flotante ligera, brújula discreta (visible al rotar o compacta), zoom/ubicación con gestos naturales (pellizco, rotación, doble toque), atribución visible con enlaces y panel temático de capas.
- **Offline y caché:** Conservar MBTiles regionales (`mbtiles://`), límite de caché ambiental de 32 MiB y degradación automática transparente a Natural Earth local sin recargar la cámara abruptamente.
- **Honestidad visual vs matemática:** La suavización del borde y la niebla orgánica nunca añaden m² ni XP ni simulan polígonos no pisados (H3 res. 13 y evidencias GPS mantienen sus funciones actuales).

---

El mapa comunica hitos visuales mediante un contrato opcional que no toca el seguimiento. La composición y las restricciones por proveedor se describen en la fase 38. [Atlas cartográfico](FASE_38_REDISENO_CARTOGRAFICO.md)

## 4. Evolución compatible de SQLite

El esquema vigente es v16. Las migraciones conservan las tablas de progreso y mantienen la importación de copias `.terra` desde v6.

| Fase | Extensión de esquema | Tablas o columnas | Compatibilidad |
| --- | --- | --- | --- |
| **F36** | Evidencia geográfica sin expedición, cursor de pausa y diagnóstico local | `poi_evidence`, `poi_candidates`, `geography_pending`, `gps_runtime.detached_path`, `gps_diagnostics` | La migración copia las evidencias v14, conserva el borrado en cascada donde hay expedición y mantiene el formato cifrado de las copias. |
| **F39** | Novedades confirmadas y cursor de revisión | `discovery_presentations`, `discovery_review`, preferencia `welcomeStage` | Los disparadores guardan referencias dentro de la transacción de origen. La restauración cambia la generación y toma un nuevo punto de referencia. |
| **F41–42** | Procedencia e importación histórica reversible | `import_batches`, `route_points.batch_id` (nullable), `imported_points` | `batch_id IS NULL` = exploración física real existente; borrar lote revierte sin tocar datos reales. |
| **F43** | Álbumes, recuerdos editoriales y media optimizada | `memories`, `memory_items`, `media_assets` (SHA-256, EXIF, ruta de miniatura local) | `trip_photos` antiguo sigue leyéndose y migrándose de forma transparente. |

---

## 5. Rendimiento, escalabilidad y línea base

### Qué está medido hoy (Evidencia real) vs Qué falta medir

| Métrica | Medición real disponible | Estado / Fuente | Objetivo V2 (a validar en iPhone físico) |
| --- | --- | --- | --- |
| **TypeScript / ESLint / Release Check** | Sin errores ni avisos. Expo Doctor 20/20. | Fase 36, Windows | Mantener las comprobaciones al cerrar cada fase. |
| **Suite Jest** | 307 pruebas y 2 bancos optativos en 23 suites. Los bancos también pasaron. | [Fase 36, Node 22](FASE_36_GPS_Y_EXPLORACION_AUTOMATICA.md#verificación) | Comprobar las regresiones de cada fase. |
| **Arranque en frío Android (emulador)** | `1.217 ms` (muestra única fase 33) / `856 ms` actividad (fase 27) | Emulador API 36 (no teléfono real) | Arranque en caliente `< 1,5 s`; frío cercano a `~3 s` en dispositivo real. |
| **Cola GPS SQLite (1.000–1M entradas)** | Mediana `8–9 ms` / página de 16; máx `13–18 ms` (Node) | Medido en fase 33 (Node/SQLite) | `< 20 ms` por lote en iPhone/Android sin bloquear UI. |
| **Niebla en ciudad densa (100k–1M celdas)** | `1.135–1.265 ms` en frío (Node, `polygon-clipping`); `0,3–0,7 ms` incremental | Medido en fase 23 (Node) | `< 300 ms` carga inicial de vista y `~60 FPS` en pan/zoom en dispositivo real. |
| **Arranque, FPS, RAM, CPU, batería y IPA en iPhone real** | **NO MEDIDO TODAVÍA** | Pendiente de dispositivo físico | Medir con protocolo [QUALITY_GATES.md](QUALITY_GATES.md) en Fase 36 y Fase 49 (`< 0,5 %/h` reposo, `< 2 %/h` movimiento sobre control, respuesta táctil `< 100 ms`). |

### Cómo se comprobará el rendimiento en Fases 36–49
- **Pruebas automatizadas:** Mantener `scripts/benchmark-fog.cjs`, `scripts/benchmark-backup.cjs` y `scripts/qa/benchmark-*.cjs` para detectar regresiones algorítmicas en Node/SQLite.
- **Dispositivo real (iPhone):** Tiempos de arranque cronometrados (frío/caliente), registros de batería por hora con pantalla bloqueada (`Settings -> Battery` / protocolo 24 h), inspección del tamaño final del IPA de GitHub Actions y perfiles de memoria/FPS en Xcode Instruments cuando haya acceso a Mac/Instruments (o métricas de fotogramas/diagnóstico integrado en beta).
