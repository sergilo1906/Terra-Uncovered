# Hoja de Ruta — Terra Uncovered 2.0 (Fases 35–50)

Planificación por fases de calidad comercial. **No se avanza automáticamente a una fase sin instrucción explícita del propietario.**

---

## FASE 35 — Auditoría profesional y replanteamiento integral
- **Objetivo:** Establecer los cimientos de Terra Uncovered 2.0, sincronizar el repositorio, diagnosticar el GPS y UX/UI reales y especificar producto, arquitectura, diseño, calidad y roadmap.
- **Dependencias:** Fases 12–34.
- **Alcance:** Sincronización con `origin/main`, inventario A–F, auditoría GPS/UX/UI, definición de producto 2.0, documentación compartida multiagente (`AGENTS.md`, `GEMINI.md`, `docs/*`). Sin implementación de producto.
- **Sistemas afectados:** Documentación y configuración de colaboración (`AGENTS.md`, `GEMINI.md`, `docs/`).
- **Entregables:** Los 11 documentos especificados en `AGENTS.md`.
- **Pruebas:** `check-release.cjs`, `typecheck`, `lint`, `jest` (línea base verificada).
- **Criterios de aceptación:** Todos los documentos completos, coherentes y con distinción clara entre hechos medidos e hipótesis pendientes.
- **Riesgos:** Asumir comportamiento físico iOS sin medirlo tras corregir `ISS-001`..`ISS-007`.

## FASE 36 — GPS, ubicación inmediata y seguimiento automático
- **Objetivo:** Conseguir ubicación inmediata fiable al abrir la app y seguimiento automático continuo y honesto en primer y segundo plano (iOS y Android).
- **Dependencias:** Fase 35 (`ARCHITECTURE_V2.md` §2, `KNOWN_ISSUES.md` `ISS-001`..`ISS-007`).
- **Alcance implementado:** Lectura de caché del sistema y lectura visual acotada, una captura física según el perfil, cola SQLite y visitas sin expedición. La cámara diferencia la caché de una lectura nueva y respeta los gestos y la vista guardada. El umbral físico se mantiene en 22 m.
- **Sistemas afectados:** `src/location/*`, `src/database/gpsInbox.ts`, `src/maps/ExplorationMap.tsx`, `src/services/ExplorationProvider.tsx`, `tests/tracking.test.ts`, `tests/persistence.test.ts`.
- **Entrega local:** Código, migración v15 y regresiones. Se mantiene el flujo gratuito de IPA para una compilación agrupada posterior. [Resultados y protocolo](FASE_36_GPS_Y_EXPLORACION_AUTOMATICA.md)
- **Criterios de aceptación física:** Mostrar la caché reciente si existe, medir el tiempo hasta la posición precisa con objetivo orientativo de 5 s y registrar caminata de 1 km y trayecto en coche con pantalla bloqueada.
- **Estado:** Validación en teléfono pendiente. La fase 37 puede avanzar en sus tareas de diseño independientes con su propia instrucción. Swift queda condicionado a evidencia física y a una carencia concreta del puente Expo (`ADR-003`).

## FASE 37 — Sistema de diseño profesional y prototipos
- **Objetivo:** Crear la librería visual 2.0 (tokens, tipografía dual, iconografía, componentes modernos + acabados de atlas) cumpliendo WCAG 2.2.
- **Dependencias:** Fase 35 (`DESIGN_SYSTEM_V2.md`).
- **Alcance:** Tokens claro/oscuro (`Carbón #211C17`, `Marfil #F8F3E9`, derivados accesibles), nuevo logotipo/firma vectorial, componentes `src/components/v2/` (botones, tarjetas, bottom sheets, segmented controls, estados vacío/carga/error), galería de validación.
- **Sistemas afectados:** `src/design/`, `src/components/v2/`, `assets/`, `tests/interface.test.ts`.
- **Entregables:** Sistema de componentes 2.0 y pruebas de contraste/accesibilidad/fontScale 200 %.
- **Pruebas:** Pruebas Jest de tokens/contraste/accesibilidad + inspección visual de prototipos en iOS/Android.
- **Criterios de aceptación:** Todos los pares textuales >= 4,5:1, componentes utilizables al 200 % de fuente y aprobados visualmente antes de migrar pantallas.
- **Riesgos:** Sobrecargar los controles funcionales con exceso de ornamentación antigua.

## FASE 38 — Rediseño cartográfico, niebla, cámara y controles
- **Objetivo:** Convertir el mapa en el protagonista visual de calidad comercial en 4 escalas, con niebla orgánica, controles ligeros y fluidez.
- **Dependencias:** Fases 36 y 37.
- **Alcance:** Rediseño de estilos MapLibre (`atlasStyle.ts`, `atlasDetail.ts`), jerarquía visual Mundial/Nacional/Regional/Local, niebla orgánica con bordes suaves (sin hexágonos visibles), relieve integrado, HUD flotante compacto (`AtlasHud`, `AtlasOptions`, atribución `ⓘ`), transiciones suaves de cámara y verificación de Safe Areas iPhone.
- **Sistemas afectados:** `src/maps/*`, `src/screens/ExploreScreen.tsx`, `tests/fog.test.ts`, `tests/fogLifecycle.test.ts`.
- **Entregables:** Nuevo motor visual MapLibre 2.0 y HUD cartográfico limpio.
- **Pruebas:** Pruebas de geometría/antimeridiano/offline MBTiles + comprobación visual de las 4 escalas en dispositivo real.
- **Criterios de aceptación:** Mapa atractivo al 0 %, > 85 % de área despejada, separación nítida huella vs premio vs niebla, cero inflación matemática H3.
- **Riesgos:** Coste de `polygon-clipping` o capas complejas degradando FPS en zooms medios.
- **Estado:** Integración local y comprobaciones automatizadas. La validación cartográfica y las pruebas físicas se registran en el informe. El contrato de eventos queda disponible para la Fase 39. [Evidencia de la fase 38](FASE_38_REDISENO_CARTOGRAFICO.md)

## FASE 39 — Bienvenida, primera exploración y novedades al regresar
- **Objetivo:** Lograr una primera apertura memorable en < 20 segundos y un regreso gratificante tras cada salida sin bloquear el mapa.
- **Dependencias:** Fases 36, 37 y 38.
- **Alcance:** Nuevo onboarding breve (7 pasos: bienvenida -> permiso -> posición real -> primera revelación -> sello inicial honesto -> opt-in automático -> mapa), ledger persistente `unseen_discoveries` en SQLite, panel compacto descartable «Desde tu última visita» (estados A–F).
- **Sistemas afectados:** `src/screens/WelcomeScreen.tsx`, `src/services/useAtlasBrief.ts`, `src/database/schema.ts` (migración v15), `src/screens/ExploreScreen.tsx`.
- **Entregables:** Onboarding 2.0, migración v15 y sistema de novedades sin repeticiones.
- **Pruebas:** Flujos Jest/React de primer inicio, permiso denegado, precisión reducida y no repetición tras reinicio.
- **Criterios de aceptación:** Cero km/m² ficticios en bienvenida; novedades se muestran una sola vez y nunca bloquean el mapa.
- **Riesgos:** Que el permiso *Siempre* en onboarding genere rechazo si no se explica tras la primera revelación.

## FASE 40 — Navegación y pantallas principales
- **Objetivo:** Implantar la arquitectura de 5 pestañas (`MAPA`, `EXPLORAR`, `RECUERDOS`, `PASAPORTE`, `PERFIL`) y retirar la estructura fragmentada de 4 pestañas.
- **Dependencias:** Fases 37, 38 y 39.
- **Alcance:** Nuevo enrutado en `app/`, barra inferior 2.0, preservación de aliases de rutas históricas, navegación cruzada (mapa <-> lugar <-> recuerdo <-> pasaporte) y retorno Android/iOS sin bucles.
- **Sistemas afectados:** `app/*`, `src/screens/*`, `src/i18n/*`.
- **Entregables:** Esqueleto completo de 5 pestañas y rutas secundarias/modales unificados.
- **Pruebas:** Pruebas de navegación, parámetros inválidos, `BackHandler` y gestos atrás iOS.
- **Criterios de aceptación:** Cero pantallas duplicadas o huérfanas; acceso a Recuerdos y Perfil en 1 toque.
- **Riesgos:** Regresiones en deep links internos o pérdida de estado de búsqueda al cambiar de pestaña.

## FASE 41 — Importación histórica de fotografías
- **Objetivo:** Permitir recuperar recuerdos y ubicaciones anteriores a la instalación desde fotografías autorizadas (PhotoKit / MediaStore) de forma local, incremental y reversible.
- **Dependencias:** Fases 37 y 40 (`ADR-007`, `ADR-010`).
- **Alcance:** Lectura de permisos (incluido acceso limitado iOS), extracción por lotes cancelables de metadatos EXIF (fecha + GPS), miniaturas bajo demanda sin descargar iCloud completo, deduplicación SHA-256, tabla de lotes `import_batches` reversible y diferenciación estricta de `imported_photo_point`.
- **Sistemas afectados:** `app.json` (permisos de fototeca adecuados), `src/imports/`, `src/database/schema.ts`, `tests/persistence.test.ts`.
- **Entregables:** Asistente de importación fotográfica histórica con vista previa, confirmación y deshacer.
- **Pruebas:** Pruebas con fotos con EXIF, sin EXIF, editadas, duplicadas y cancelación a mitad de lote.
- **Criterios de aceptación:** Cero descarga masiva no solicitada; una foto nunca inventa rutas ni desbloquea países enteros; deshacer lote restaura estado exacto.
- **Riesgos:** Bloqueos de memoria al procesar miles de activos o fotos HEIC sin coordenadas.

## FASE 42 — Importación de Google Maps y rutas históricas
- **Objetivo:** Ampliar la importación histórica reversible a Google Maps Timeline, GPX y GeoJSON (y estudio de factibilidad final de Apple Health / Health Connect).
- **Dependencias:** Fase 41 (modelo de procedencia e `import_batches`).
- **Alcance:** Parsers locales para GPX, GeoJSON y exportaciones JSON de Google Maps Timeline; previsualización sobre el mapa, filtrado de saltos imposibles, deduplicación espacio-temporal, diferenciación visual/contable entre `physical_gps` e `imported_track`.
- **Sistemas afectados:** `src/imports/`, `src/services/routeFormats.ts`, `src/database/`.
- **Entregables:** Importador multi-formato seguro, reversible y validado.
- **Pruebas:** Casos reales/sintéticos de GPX 1.1, GeoJSON RFC 7946, Google Timeline y reversión de lotes.
- **Criterios de aceptación:** Importación limpia sin corrupción, sin unir saltos desconectados y totalmente reversible.
- **Riesgos:** Cambios de formato en exportaciones recientes de Google Timeline.

## FASE 43 — Recuerdos, cámara, fotografías y diario
- **Objetivo:** Convertir la pestaña `RECUERDOS` en un álbum de vida emocional con cámara integrada, asociación sugerida de galería, viajes y recuerdos editoriales sin GPS.
- **Dependencias:** Fases 37, 40 y 41.
- **Alcance:** Activación controlada de cámara (`app.json` + captura rápida), almacenamiento local optimizado de media + migración compatible de `trip_photos`, sugerencias inteligentes de fotos por fecha/lugar (aceptar/rechazar), diario cronológico con tarjetas fotográficas, álbumes/viajes especiales sin requerir ruta GPS, resúmenes mensuales/anuales y notas/favoritos.
- **Sistemas afectados:** `app.json`, `src/memories/`, `src/screens/JournalScreen.tsx` -> `MemoriesScreen`, `src/screens/JourneyPhotos.tsx`, `src/database/`.
- **Entregables:** Pestaña `RECUERDOS` completa, cámara local y motor de sugerencias.
- **Pruebas:** Captura, asociación, sugerencias, backups `.terra` con media y eliminación segura.
- **Criterios de aceptación:** Los recuerdos y fotografías son protagonistas; crear un recuerdo editorial funciona incluso sin expedición GPS.
- **Riesgos:** Crecimiento del peso de copias `.terra` si no se comprimen y deduplican bien las miniaturas/fotos.

## FASE 44 — Pasaporte, sellos, colecciones y gamificación
- **Objetivo:** Elevar el valor emocional y visual del Pasaporte y los logros conservando íntegros los 52 IDs, 10 rangos y premios existentes.
- **Dependencias:** Fases 37, 40 y 43.
- **Alcance:** Rediseño editorial de portada de Pasaporte, sellos diferenciados por tipo (primer descubrimiento, visita, logro, desbloqueo territorial, colección, rango, recuerdo histórico), colecciones ilustradas con cobertura clara y explicaciones humanas de métricas técnicas (sin cambiar requisitos ni perder premios).
- **Sistemas afectados:** `src/screens/PassportScreen.tsx`, `src/screens/PassportCollections.tsx`, `src/screens/AchievementsScreen.tsx`, `src/i18n/gamification.ts`.
- **Entregables:** Nueva experiencia de Pasaporte, Colecciones y Logros.
- **Pruebas:** `tests/gamification.test.ts` + preservación de 52 IDs y 10 rangos.
- **Criterios de aceptación:** Cero pérdidas de sellos/logros; diferenciación visual inmediata de los 7 tipos de hitos.
- **Riesgos:** Confundir al usuario entre presencia histórica, desbloqueo territorial y área física pisada.

## FASE 45 — Descobrir (Explorar), recomendaciones y objetivos
- **Objetivo:** Transformar `EXPLORAR` en un descubridor atractivo e intuitivo de lugares cercanos, rutas sugeridas y objetivos territoriales con lenguaje natural.
- **Dependencias:** Fases 36, 37, 38 y 40.
- **Alcance:** Rediseño de `DiscoverScreen`, `TerritoriesScreen` y `LandmarksScreen` eliminando jerga algorítmica, uso automático de ubicación visual compartida, recomendaciones útiles tanto en viajes como cerca de casa y fichas visuales conectadas con el mapa.
- **Sistemas afectados:** `src/screens/DiscoverScreen.tsx`, `src/screens/TerritoriesScreen.tsx`, `src/screens/LandmarksScreen.tsx`, `src/services/discoverAtlas.ts`.
- **Entregables:** Pestaña `EXPLORAR` y fichas territoriales/lugares 2.0.
- **Pruebas:** `tests/discovery.test.ts`, búsqueda Unicode/offline y cancelación entre lotes.
- **Criterios de aceptación:** Cero textos técnicos crudos; recomendaciones útiles incluso con cobertura parcial de catálogo.
- **Riesgos:** Cobertura geográfica limitada en zonas rurales sin monumentos catalogados.

## FASE 46 — Historial interactivo y evolución temporal
- **Objetivo:** Hacer memorable la revisión de la evolución del mapa personal a lo largo de meses y años.
- **Dependencias:** Fases 38, 40 y 43.
- **Alcance:** Rediseño de `HistoryScreen` con línea temporal fluida (meses, años, viajes), comparación antes/ahora clara, filtro por origen (físico vs importado) y exportación de postales/mapas comparativos.
- **Sistemas afectados:** `src/screens/HistoryScreen.tsx`, `src/maps/ExplorationMap.tsx`, `src/maps/fog.ts`.
- **Entregables:** Historial cartográfico interactivo 2.0.
- **Pruebas:** Pruebas de cortes temporales, rendimiento con historiales de años y comparación de solo lectura.
- **Criterios de aceptación:** Fluidez al deslizar fechas y lectura fiel sin alterar datos reales.
- **Riesgos:** Latencia de `discoveriesInPeriod` en historiales multi-anuales muy densos.

## FASE 47 — Perfil y estadísticas personales
- **Objetivo:** Reunir nivel, estadísticas limpias (sin aspecto contable), récords, metas opcionales, mapas offline, copias `.terra`, privacidad y ajustes en una pestaña `PERFIL` clara.
- **Dependencias:** Fases 37, 40 y 44.
- **Alcance:** Nuevo `ProfileScreen`, simplificación de estadísticas sin duplicar el Pasaporte, agrupación de los 9 bloques de Ajustes en 4–5 secciones claras, flujo guiado de copias `.terra` y almacenamiento.
- **Sistemas afectados:** `src/screens/StatsScreen.tsx` -> `ProfileScreen`, `src/screens/SettingsScreen.tsx` y subpantallas de ajustes.
- **Entregables:** Pestaña `PERFIL` unificada y ajustes simplificados.
- **Pruebas:** Restauración `.terra`, unidades métricas/imperiales, gestión de mapas offline y privacidad.
- **Criterios de aceptación:** Cero datos duplicados con Pasaporte; flujo de copia/restauración comprensible para cualquier usuario.
- **Riesgos:** Romper accesos esperados por usuarios avanzados a diagnósticos GPS o gestión de almacenamiento.

## FASE 48 — Animaciones, transiciones y acabado premium
- **Objetivo:** Pulir micro-interacciones, transiciones entre pantallas/láminas, respuesta háptica iOS/Android y coherencia visual global.
- **Dependencias:** Fases 38–47.
- **Alcance:** Refinamiento de curvas de animación, revelación orgánica de niebla, feedback háptico contextual en iPhone real, transiciones de tarjetas de recuerdos y verificación estricta de `prefers-reduced-motion`.
- **Sistemas afectados:** `src/components/FieldFeedback.tsx`, `src/maps/FogLayers.tsx`, pantallas principales.
- **Entregables:** Capa de pulido visual y sensorial 2.0.
- **Pruebas:** Pruebas en dispositivo real con movimiento normal y movimiento reducido activado.
- **Criterios de aceptación:** Sensación de app nativa comercial fluida; cero animaciones molestas o bloqueantes.
- **Riesgos:** Sobrecarga de GPU o consumo extra por animaciones simultáneas al navegar rápido.

## FASE 49 — Optimización integral, batería y rendimiento
- **Objetivo:** Alcanzar los objetivos de arranque, FPS, RAM, consultas SQLite, tamaño de IPA y autonomía en iPhone y Android reales.
- **Dependencias:** Fases 36–48.
- **Alcance:** Perfilado real en dispositivos, optimización de `polygon-clipping` / caché cartográfica para ciudades densas (< 300 ms), revisión de renders de `ExplorationProvider` (división de contextos si el perfilado lo justifica), ajuste fino de cadencia GPS según mediciones físicas de batería, optimización de peso de assets/IPA.
- **Sistemas afectados:** `src/maps/useFog.ts`, `src/services/ExplorationProvider.tsx`, `src/database/*`, `src/location/*`, `assets/`.
- **Entregables:** Informe comparativo antes/después con mediciones reales y benchmarks actualizados.
- **Pruebas:** Benchmarks Node (1k–1M) + mediciones físicas de arranque, FPS, RAM y batería 24 h.
- **Criterios de aceptación:** Cumplimiento de objetivos de rendimiento y batería en `QUALITY_GATES.md` sin regresiones funcionales.
- **Riesgos:** Cuellos de botella en dispositivos antiguos o historiales > 500k celdas.

## FASE 50 — Auditoría final, seguridad, privacidad y preparación comercial
- **Objetivo:** Cerrar la auditoría integral 2.0 (incluido el antiguo bloque 096 de seguridad), validar cumplimiento de tiendas y certificar la excelencia comercial del producto.
- **Dependencias:** Fases 36–49.
- **Alcance:** Auditoría de seguridad y criptografía `.terra` (antiguo bloque 096), revisión de privacidad/permisos/manifiestos Apple & Google Play, prueba completa de actualización sin pérdida de datos sobre versiones previas, puntuación final de la matriz de 100 puntos en `QUALITY_GATES.md`.
- **Sistemas afectados:** Todo el repositorio, `app.json`, `eas.json`, `docs/SEGURIDAD-Y-PRIVACIDAD.md`.
- **Entregables:** Acta de cierre comercial Terra Uncovered 2.0, matriz de calidad final verificada y compilación candidata a lanzamiento.
- **Pruebas:** Suite completa, protocolo iPhone real completo, actualización limpia desde v1.x, pruebas de seguridad/restauración.
- **Criterios de aceptación:** Cero vetos activos, matriz >= umbral comercial aprobado y 100 % de pruebas físicas documentadas.
- **Riesgos:** Requisitos específicos de revisión de App Store (permiso ubicación *Siempre*, PhotoKit, Privacy Manifest).

## Traspaso de diseño

La fase 37 deja un estudio React Native independiente y la referencia de tokens y componentes. La fase 38 consume la paleta cartográfica y las reglas de posición, etiquetas, paneles y transiciones. [Entrega de la fase 37](FASE_37_DISENO_PROFESIONAL_Y_PROTOTIPOS.md)
