# Registro Único de Problemas y Deficiencias (KNOWN_ISSUES.md)

Registro centralizado de incidencias de **Terra Uncovered 2.0**. Cada problema conserva un identificador estable (`ISS-XXX`). Las causas **confirmadas** proceden de lectura directa de código, historial Git, pruebas o capturas reales; las causas **probables** se marcan explícitamente hasta su verificación en iPhone físico.

---

## Resumen por prioridad

| Prioridad | Criterio | Cantidad |
| --- | --- | ---: |
| **P0** | Fallo crítico, pérdida de datos, corrupción, bloqueo de arranque o inutilización principal | 2 |
| **P1** | GPS, ubicación inicial, exploración, navegación o funcionalidad troncal defectuosa | 10 |
| **P2** | UX/UI, diseño visual, rendimiento, accesibilidad o funciones secundarias | 10 |
| **P3** | Refinamientos estéticos y detalles menores | 3 |

---

## Incidencias P0 — Críticas

### Seguimiento de las incidencias GPS tras la fase 36

La descripción de cada incidencia conserva la evidencia de partida de la fase 35. El estado actual y el protocolo de aceptación están en [la fase 36](FASE_36_GPS_Y_EXPLORACION_AUTOMATICA.md).

| Incidencia | Estado |
| --- | --- |
| ISS-001 | Compilación local configurada como iOS 1.1.1 (6). Pendiente generar el IPA agrupado y probar la actualización firmada. |
| ISS-002 | Conversión de las marcas iOS a milisegundos enteros en los flujos visual y físico. Regresión cubierta. Pendiente comprobar entrega en el iPhone actualizado. |
| ISS-003 | El botón inicia o comparte la consulta visual aunque haya una tarea registrada. Regresión cubierta. |
| ISS-004 | Lectura al volver al primer plano y centrado inicial condicionado a la cámara, la edad de la lectura y los gestos. Pendiente comprobar la transición nativa. |
| ISS-005 | Una primera huella de 40 m corroborada en reposo y las estancias elegibles se guardan sin abrir un viaje. Regresiones SQLite cubiertas. |
| ISS-006 | La posición visual admite precisión reducida. Evidencia física y permanencia mantienen el límite de 22 m. Regresiones cubiertas. |
| ISS-007 | Reconciliación y diagnóstico locales preparados. Los cortes informados en iPhone requieren una reproducción con la nueva compilación. Expo ya utiliza cambios significativos en su consumidor nativo. |
| ISS-008 | El mapa ofrece activar la exploración automática como acción principal y conserva el inicio manual en el panel. La fase 39 incorpora permisos progresivos y conserva el flujo existente para expediciones manuales. |

### ISS-001 · Divergencia entre el código instalado en iPhone (`origin/main` v1.0.2) y el código local auditado (v1.1.1)
- **Área:** Sincronización Git / Compilación iOS (`origin/main` vs `fase34/instalacion-personal-iphone`).
- **Descripción:** La compilación iOS instalada por el propietario desde GitHub Actions (`.github/workflows/ios-personal.yml` sobre `origin/main` `1b728b4`) corresponde a la versión `1.0.2` (`buildNumber: "3"`), sin las ~187 modificaciones locales de las Fases 22–34 (`1.1.1`, `buildNumber: "5"`).
- **Evidencia:** `git diff origin/main HEAD -- app.json package.json` muestra `version: 1.0.2 -> 1.1.1` y `48` archivos críticos cambiados en `src/location/`, `src/maps/`, `src/database/`, `src/exploration/`. En `origin/main`, `src/location/fixes.ts` carece de `nativeMilliseconds()`.
- **Causa (Confirmada):** Las ramas `fase22`..`fase34` fueron integradas localmente pero nunca subidas a `origin/main` antes de ejecutar el workflow `ios-personal.yml`.
- **Reproducción:** Comparar `git show origin/main:app.json` y `git show origin/main:src/location/fixes.ts` frente a `HEAD`.
- **Impacto:** El iPhone del propietario ejecuta una compilación sin correcciones críticas de iOS (marcas de tiempo fraccionarias de Core Location, recuperación de niebla cancelada, instantáneas WAL).
- **Solución propuesta:** Rama `fase35` ya integró `origin/main` conservando `1.1.1`. Al iniciar la compilación tras Fase 36, generar el IPA desde la rama actualizada manteniendo `app.terrauncovered.mobile` y copia `.terra` previa.
- **Dependencias:** Ninguna.
- **Fase responsable:** Fase 35 (diagnóstico e integración local completados) / Fase 36 (primera compilación validada para el iPhone).
- **Criterio de aceptación:** El iPhone ejecuta una build con `version >= 1.1.1`, `buildNumber > 5` (tras Fase 36) y conserva el progreso previo sin desinstalar.

### ISS-002 · Rechazo silencioso en iOS de todas las muestras GPS con timestamp decimal en la versión instalada (`1.0.2`)
- **Área:** Captura GPS iOS (`src/location/fixes.ts` en `origin/main` `1b728b4`).
- **Descripción:** Core Location en iOS entrega `LocationObject.timestamp` como `Double` en milisegundos con parte fraccionaria. `isFreshNativeFix` exige `Number.isSafeInteger(timestamp)`.
- **Evidencia:** En `origin/main` (`1b728b4`), ni `locateForMap()` ni `recordLocations()` normalizan el timestamp. En `1.1.1` (`HEAD`) se añadió `nativeMilliseconds()` en `src/location/fixes.ts`, `tracking.ts` y `recordings.ts`.
- **Causa (Confirmada):** `Number.isSafeInteger(1765000000123.456)` devuelve `false` en JavaScript.
- **Reproducción:** Recibir cualquier `LocationObject` de `expo-location` con timestamp no entero en iOS en la build `1.0.2`.
- **Impacto:** Inutilización total de ubicación inicial y grabación GPS en la build `1.0.2` instalada en el iPhone.
- **Solución propuesta:** Ya corregido parcialmente con `nativeMilliseconds()` en `1.1.1`; en Fase 36 reforzar validación y sanitización uniforme en la frontera nativa-JS antes de cualquier filtro de frescura.
- **Dependencias:** ISS-001.
- **Fase responsable:** Fase 36.
- **Criterio de aceptación:** 100 % de muestras iOS reales con timestamps decimales se normalizan a entero sin descartarse, verificado en Jest y en iPhone físico.

---

## Incidencias P1 — GPS, Ubicación, Exploración y Flujo Troncal

### ISS-003 · `locateForMap()` bloquea la obtención de posición activa cuando el seguimiento está registrado
- **Área:** Motor GPS (`src/location/tracking.ts#L56-L77`).
- **Descripción:** Al pulsar centrar (o intentar ubicar al usuario), `locateForMap()` comprueba `recording = visibleSubscription || await isBackgroundTrackingRegistered()`. Si es `true`, omite `Location.getCurrentPositionAsync()` y solo acepta `getLastKnownPositionAsync({ maxAge: 30_000, requiredAccuracy: 50 })`.
- **Evidencia:** Inspección estática de `src/location/tracking.ts#L61-L70`.
- **Causa (Confirmada):** Condición `recording ? null : Location.getCurrentPositionAsync(...)` + umbral restrictivo de 30 s / 50 m para caché.
- **Reproducción:** Activar exploración automática (`automatic = true`), esperar >30 s sin nueva muestra de fondo o en interior (>50 m), y pulsar el botón de centrar mapa.
- **Impacto:** Devuelve error `noPosition` aunque el dispositivo sí pueda obtener ubicación inmediata.
- **Solución propuesta:** Separar la lectura puntual/visual de posición del pipeline de grabación física; usar `getLastKnownPositionAsync` sin rechazo duro para mostrar posición aproximada inmediata mientras se solicita un fix fresco por `getCurrentPositionAsync` o stream activo compartido.
- **Dependencias:** Ninguna.
- **Fase responsable:** Fase 36.
- **Criterio de aceptación:** Pulsar centrar o abrir el mapa con seguimiento activo siempre obtiene y muestra posición actual o aproximada rápida en < 3 s en condiciones favorables.

### ISS-004 · La apertura del mapa no solicita ni centra la ubicación inicial del usuario (abre en `[0, 16]` zoom 0)
- **Área:** Mapa y Onboarding (`src/maps/ExplorationMap.tsx#L176-L181`, `#L351-L355`, `src/screens/WelcomeScreen.tsx`).
- **Descripción:** Si no hay `restored` viewport ni `nativeFix` reciente en SQLite, `ExplorationMap` inicializa la cámara en `[0, 16]` (Atlántico/África) con `minZoom` (0). No invoca localización automática al abrir; además, si el usuario toca la pantalla (`cameraTouched.current = true`) o hace zoom (`> 1.5`) antes de recibir una muestra, cancela para siempre el auto-centrado (`#L352-L354`).
- **Evidencia:** `src/maps/ExplorationMap.tsx#L176-L181`, `#L351-L355`; `src/screens/WelcomeScreen.tsx#L52-L62`.
- **Causa (Confirmada):** Falta de un flujo de localización inicial automático al entrar al mapa con permiso concedido y acoplamiento entre `nativeFix` de SQLite (solo escrito si hay movimiento) y cámara inicial.
- **Reproducción:** Instalar app limpia, completar bienvenida con "Abrir mapa" (o activar automática estando quieto), observar que el mapa muestra el globo completo en `[0, 16]` y no centra al usuario.
- **Impacto:** Primera impresión frustrante; el usuario no se ve en el mapa al abrir la app.
- **Solución propuesta:** Al abrir con permiso, centrar inmediatamente en la última ubicación conocida del sistema/caché y refinar al primer fix preciso sin bloquear la app.
- **Dependencias:** ISS-003.
- **Fase responsable:** Fase 36 (ubicación inmediata) y Fase 39 (onboarding).
- **Criterio de aceptación:** Con permiso concedido, el mapa centra en la ubicación real o última conocida del usuario en la primera apertura sin requerir pulsar el botón de objetivo.

### ISS-005 · Estando en reposo tras activar exploración automática, no se registra la primera huella ni se actualiza la posición visual
- **Área:** Cola GPS y Exploración (`src/database/gpsInbox.ts#L187-L202`, `src/location/tracking.ts`).
- **Descripción:** En modo automático sin expedición abierta (`!current`), `processGpsPage` exige movimiento sostenido (`observations >= 2` y `>= 4s` no estacionario) para abrir viaje y llamar a `applyFixes`. Estando en casa o en reposo, el usuario no descubre su primera zona ni actualiza `latestFixQuery`.
- **Evidencia:** `src/database/gpsInbox.ts#L187-L202` (`if (!current && !moving) { ... continue; }`).
- **Causa (Confirmada):** El código descarta toda creación de huella cuando `!current && !moving` para evitar abrir expediciones automáticas en casa.
- **Reproducción:** Activar exploración automática sin moverse del sitio; comprobar que no aparece el círculo de 40 m ni `fix` en `readExplorationProgress`.
- **Impacto:** El usuario siente que la app "no hace nada" o "no funciona el GPS" tras darle permiso.
- **Solución propuesta:** Desacoplar la posición visual en vivo (siempre actualizada en memoria/caché aunque esté en reposo) de la apertura de expedición, y permitir un descubrimiento puntual inicial válido (o primer anclaje estacionario confirmado) sin generar viajes basura.
- **Dependencias:** ISS-003.
- **Fase responsable:** Fase 36 / Fase 39.
- **Criterio de aceptación:** Al activar ubicación con señal válida (< 22 m), se muestra la posición al instante y la primera zona de 40 m queda revelada sin crear expediciones falsas de 0 m en bucle.

### ISS-006 · Rechazo de muestras GPS > 22 m impide ver el punto azul/posición del usuario en interiores o arranque en frío
- **Área:** Validación y Representación GPS (`src/location/fixes.ts#L47-L51`, `src/database/gpsInbox.ts#L104`, `src/exploration/config.ts#L6`).
- **Descripción:** `usableFix` descarta cualquier fix con `accuracy > 22 m` antes incluso de guardarlo en `gps_inbox` o enviarlo al mapa.
- **Evidencia:** `src/database/gpsInbox.ts#L104` (`const accepted = incoming.filter(usableFix);`).
- **Causa (Confirmada):** Se usa el mismo umbral estricto de revelación de niebla (`22 m`) como puerta de entrada para toda representación visual de ubicación.
- **Reproducción:** Abrir la app dentro de un edificio donde Core Location entrega precisión de `30–65 m`.
- **Impacto:** El usuario aparece sin ubicación ("Ubicación desconocida") en interiores o entornos urbanos densos, generando percepción de fallo.
- **Solución propuesta:** Mantener `<= 22 m` para revelar niebla/acreditar exploración física, pero aceptar muestras de menor precisión (p. ej. hasta 150–250 m) exclusivamente para la capa visual de posición + halo de incertidumbre en el mapa.
- **Dependencias:** ISS-003.
- **Fase responsable:** Fase 36.
- **Criterio de aceptación:** Con precisión de 35–100 m, el mapa muestra el marcador del usuario y su halo de precisión con etiqueta clara de "Precisión reducida", sin revelar niebla ni sumar metros.

### ISS-007 · Posible pérdida de seguimiento en segundo plano y demora en iOS con `Location.startLocationUpdatesAsync`
- **Área:** Captura nativa iOS (`src/location/captureService.ts#L76-L104`, `src/location/tracking.ts#L85-L95`, `src/location/trackingPolicy.ts`).
- **Descripción:** En modo `background` (predeterminado), `captureService` detiene `watchPositionAsync` incluso en primer plano (`stopWatcher()`) y delega todo en `TaskManager` (`startLocationUpdatesAsync`). Además, en `trackingPolicy.ts`, la adaptación de cadencia (`resting`/`fast`) solo se evalúa al volver al primer plano y con un bloqueo de 90 s (`adaptationIntervalMs`), y `timeInterval` no es honrado directamente por `CLLocationManager` en iOS.
- **Evidencia:** Código en `src/location/captureService.ts#L46-L108`, `src/location/tracking.ts#L88-L94`; reporte real del propietario ("el seguimiento GPS necesita mejorar considerablemente", "puede tardar en actualizar", "puede perder seguimiento").
- **Causa (Confirmada en parte / Probable en iOS físico):** Confirmado en código que en primer plano no hay `watchPositionAsync` activo para perfil `background`, que `adaptVisibleCapture` solo corre en `active` cada ≥30 s / 90 s, y que `startBackgroundTracking` usa `ActivityType.OtherNavigation` + `distanceInterval: 0`. Probable en iOS físico: suspensión de Core Location o latencia de entrega por lotes en `TaskManager`.
- **Reproducción:** Iniciar seguimiento automático en iPhone, caminar en primer plano y luego bloquear pantalla 15–30 min.
- **Impacto:** Posición lenta al moverse con la app abierta y cortes o retrasos en segundo plano.
- **Solución propuesta:** Usar observador de alta reactividad en primer plano + gestor nativo de segundo plano continuo, añadir `SignificantLocationChange` / recuperación al despertar, y evaluar en iPhone físico si hace falta módulo Swift dedicado para `CLLocationManager`.
- **Dependencias:** ISS-001, ISS-002.
- **Fase responsable:** Fase 36.
- **Criterio de aceptación:** Verificado en el protocolo de iPhone real (`QUALITY_GATES.md`): actualización < 2 s en primer plano y registro continuo en caminata de 1 km y coche con pantalla bloqueada.

### ISS-008 · Dependencia percibida de "Iniciar expedición" frente a exploración automática transparente
- **Área:** UX de exploración (`src/screens/ExploreScreen.tsx#L112-L150`).
- **Descripción:** Aunque existe la preferencia `automaticExploration`, por defecto viene en `false` (`preferences.ts`), y el botón principal del panel inferior dice **"Iniciar expedición"** (`startTrip`), comunicando al usuario que debe iniciar/parar manualmente cada salida.
- **Evidencia:** Captura `dist/QA-Fase27/despues/06-mapa-parcial.png` y `src/screens/ExploreScreen.tsx#L112-L150`.
- **Causa (Confirmada):** Modelo heredado centrado en "expediciones manuales" en lugar de exploración automática pasiva como experiencia base.
- **Reproducción:** Completar onboarding omitiendo el paso final o pulsando "Abrir mapa" y observar el panel inferior del mapa.
- **Impacto:** Si el usuario olvida pulsar "Iniciar expedición", camina todo el día sin descubrir nada.
- **Solución propuesta:** En el nuevo ciclo, la exploración automática voluntaria se activa claramente tras conceder ubicación y funciona en segundo plano generando tramos/recuerdos automáticamente sin obligar a pulsar "Iniciar".
- **Dependencias:** ISS-004, ISS-005.
- **Fase responsable:** Fase 36 / Fase 39.
- **Criterio de aceptación:** Un usuario nuevo que autoriza exploración automática registra paseos sin tocar ningún botón de inicio/parada.

### ISS-009 · Flujo de primera apertura con 4 pasos antes de pedir permiso de ubicación
- **Área:** Onboarding (`src/screens/WelcomeScreen.tsx`).
- **Descripción:** El usuario debe pulsar "Continuar" 3 veces antes de llegar a la acción de permisos, y la opción "Omitir" salta al mapa vacío `[0, 16]` sin explicar ni pedir ubicación.
- **Evidencia:** Captura `01-bienvenida.png` y `WelcomeScreen.tsx#L19-L62`.
- **Causa (Confirmada):** Diseño informativo lineal de fase 27 sin experiencia interactiva inmediata de mapa/ubicación.
- **Reproducción:** Abrir app en instalación limpia.
- **Impacto:** Fricción inicial y primera impresión fría al caer en un mapa sin posición ni descubrimiento.
- **Implementación:** Dos páginas, estado intermedio persistido y entrada al mapa con o sin permiso inicial. El objetivo de tiempo y la ubicación física quedan en el protocolo. [Fase 39](FASE_39_BIENVENIDA_Y_DESCUBRIMIENTOS.md)
- **Dependencias:** ISS-004, ISS-005.
- **Fase responsable:** Fase 39.
- **Criterio de aceptación:** El usuario comprende el producto, concede ubicación y ve su posición y primera revelación en un flujo fluido.

### ISS-010 · Navegación fragmentada y recuerdos fotográficos enterrados bajo 4 niveles de profundidad
- **Área:** Navegación y Recuerdos (`app/(field)/_layout.tsx`, `src/screens/StatsScreen.tsx`, `src/screens/JournalScreen.tsx`, `src/screens/JourneyPhotos.tsx`).
- **Descripción:** La fase 39 ocultaba el diario dentro de Progreso. El prompt 01 lo situó en Recuerdos y mantuvo las fotos en la ficha de cada expedición. No existe captura de cámara (`cameraPermission: false` en `app.json`) ni importación de galería con EXIF (`exif: false` en `JourneyPhotos.tsx`).
- **Evidencia:** `app/(field)/_layout.tsx`, `src/screens/JournalScreen.tsx`, `src/screens/JourneyPhotos.tsx` y `app.json`.
- **Causa (Confirmada):** Modelo centrado en expediciones GPS heredado de fases tempranas.
- **Reproducción:** Intentar añadir o ver una foto de un viaje desde la pantalla inicial.
- **Impacto:** Los recuerdos y fotografías apenas tienen presencia; la app no transmite "El mapa de tu vida".
- **Solución propuesta:** Recuerdos ya está en la barra inferior. La importación histórica, la cámara y los álbumes siguen en los bloques 3 y 4. La comprobación de la navegación en dispositivo queda para el hito 08.
- **Dependencias:** Ninguna.
- **Fase responsable:** Fases 40, 41, 43.
- **Criterio de aceptación:** Acceso en 1 toque a Recuerdos, captura de foto desde la app, álbumes cronológicos y mapa de recuerdos.

### ISS-011 · Sin sistema de novedades al regresar claro ni persistencia de ítems ya celebrados
- **Área:** Retorno a la app (`src/services/useAtlasBrief.ts`, `src/screens/ExploreScreen.tsx#L121-L133`).
- **Descripción:** `useAtlasBrief` usa solo `lastAtlasVisitAt` en memoria/preferencias con umbral fijo de `90_000 ms` y un panel de texto plano `surface · distance · places · awards`. No guarda qué descubrimientos concretos ya se mostraron tras cerrar la app, ni distingue si faltan permisos, si hay cola pendiente o si está pausado.
- **Evidencia:** `src/services/useAtlasBrief.ts#L12-L60`.
- **Causa (Confirmada):** Diseño minimalista temporal de fase 27 sin tabla/estado de novedades pendientes por ítem.
- **Reproducción:** Cerrar la app, volver tras 60 s con un hallazgo o cerrar antes de descartar el resumen.
- **Impacto:** Poca satisfacción al regresar tras caminar o viajar; posibles omisiones o falta de feedback visual.
- **Implementación:** Bandeja persistente, distinción entre anunciar y revisar, y cursor independiente de la apertura. [Fase 39](FASE_39_BIENVENIDA_Y_DESCUBRIMIENTOS.md)
- **Dependencias:** ISS-005.
- **Fase responsable:** Fase 39.
- **Criterio de aceptación:** Cada novedad relevante se muestra una sola vez en un panel compacto y descartable sobre el mapa.

---

### ISS-025 · El mapa interrumpe el recorrido al cambiar la capa de rumbo GPS

- **Estado vigente:** Reproducido en Android API 36 al reconectar y simular movimiento. «Reintentar» recuperó el mapa y mostró el progreso de prueba conservado. La verificación en iPhone está pendiente.
- **Seguimiento:** El [hallazgo UX-00](UX_AUDIT_V2.md#hallazgos-priorizados) registra la traza, la causa en las capas GPS y el criterio de regresión.

## Incidencias P2 — UX/UI, Cartografía, Rendimiento y Accesibilidad

### ISS-012 · Pantallas `Progreso` y `Pasaporte` con aspecto administrativo de hoja de cálculo y métricas duplicadas
- **Área:** UX/UI (`src/screens/StatsScreen.tsx`, `src/screens/PassportScreen.tsx`).
- **Descripción:** Ambas pantallas muestran grandes tablas `Ledger` llenas de ceros y etiquetas técnicas repetidas (`Países visitados`, `Países desbloqueados`, `Zonas`, `Regiones`, `Capitales`, `Lugares`), rodeadas de filas de botones rectangulares que envuelven en varias líneas (`All history / Day / Week / Month / Year`).
- **Evidencia:** Capturas reales `12-pasaporte.png` y `14-progreso.png`.
- **Causa (Confirmada):** Uso uniforme del componente tabular `Ledger` y `AtlasChoices` en bloque para todas las vistas.
- **Impacto:** Aspecto de beta técnica poco madura; baja emoción al abrir Pasaporte o Progreso.
- **Solución propuesta:** Rediseño en Sistema de Diseño 2.0 (Fase 37) y nuevas pantallas de Pasaporte (Fase 44) y Perfil (Fase 47).
- **Fase responsable:** Fases 37, 44, 47.
- **Criterio de aceptación:** Jerarquía visual clara, cero tablas repetidas entre pestañas y sellos visuales con peso protagonista.

### ISS-013 · Niebla plana sin profundidad atmosférica ni diferenciación por escala cartográfica
- **Área:** Cartografía (`src/maps/FogLayers.tsx`, `src/maps/atlasStyle.ts`, `src/maps/atlasPalette.ts`).
- **Descripción:** La niebla se renderiza con un relleno sólido `#89837A` y grano al 11 %, resultando en una superficie gris-marrón uniforme y poco atractiva en zonas extensas sin explorar.
- **Evidencia:** Captura real `06-mapa-parcial.png` y `src/maps/FogLayers.tsx#L35-L40`.
- **Causa (Confirmada):** Capas básicas de MapLibre de fase 25 sin tratamiento atmosférico multinivel ni jerarquía visual diferenciada para escalas mundial/nacional/regional/local.
- **Impacto:** Abrir el mapa por primera vez o en una ciudad nueva resulta visualmente apagado.
- **Solución propuesta:** Rediseño cartográfico en 4 escalas con niebla orgánica, relieve real integrado y transiciones suaves manteniendo intacta la contabilidad H3 (Fase 38).
- **Fase responsable:** Fase 38. Resuelta en el estilo y revisada en capturas cartográficas. Pendiente comprobar la transición y los efectos sobre el mapa nativo en teléfonos. [Evidencia](FASE_38_REDISENO_CARTOGRAFICO.md)
- **Criterio de aceptación:** Mapa atractivo incluso con 0 % explorado y transición orgánica clara entre niebla, territorio premiado y huella recorrida.

### ISS-014 · Barra de atribuciones del mapa invasiva y controles flotantes recargados
- **Área:** HUD Cartográfico (`src/maps/AtlasHud.tsx`, `src/maps/ExplorationMap.tsx#L679-L683`, `#L755-L760`).
- **Descripción:** La atribución en texto largo ocupa casi todo el ancho inferior en 2 líneas (`OpenFreeMap · © OpenMapTiles · © OpenStreetMap · Mapzen · Natural Earth`), mientras la cabecera superior y la pila derecha de botones oscuros compiten con el mapa.
- **Evidencia:** Captura real `06-mapa-parcial.png`.
- **Causa (Confirmada):** Chip textual completo permanente en lugar de icono/botón compacto de atribuciones.
- **Impacto:** Ruido visual sobre el mapa y pérdida de superficie cartográfica útil.
- **Implementación:** Iconos compactos de búsqueda y capas, panel editorial y atribución visible con enlaces. El [caso UX-03](UX_AUDIT_V2.md#hallazgos-priorizados) documenta la reducción de lienzo a 320 dp con fuentes al 150 %. Safe Areas y tamaños equivalentes siguen pendientes en iPhone. [Evidencia de fase 38](FASE_38_REDISENO_CARTOGRAFICO.md)
- **Fase responsable:** Fase 38.
- **Criterio de aceptación:** >85 % de área cartográfica despejada en reposo manteniendo acceso legal a todas las licencias.

### ISS-015 · Pantalla `Explorar` orientada al algoritmo ("Distancia nueva requerida · 37.113 km") y sin localización automática
- **Área:** Descubrir (`src/screens/DiscoverScreen.tsx`, `src/services/useDiscoveryLocation.ts`, `src/components/TerritoryObjectives.tsx`).
- **Descripción:** Al abrir `Explorar` sin posición en SQLite reciente, muestra un cuadro pidiendo pulsar `"Tu ubicación GPS"`, y las sugerencias muestran textos técnicos de requisitos de algoritmo (`New distance still required · 37.113 km`).
- **Evidencia:** Captura real `07-explorar.png`.
- **Causa (Confirmada):** Reutilización directa de cadenas técnicas de requisitos territoriales en la pantalla principal de inspiración.
- **Impacto:** Sensación administrativa y desconexión emocional para usuarios casuales.
- **Solución propuesta:** Ubicación compartida automática + rediseño de `Explorar` centrado en lugares inspiradores, cercanía real y objetivos comprensibles (Fase 45).
- **Fase responsable:** Fases 36 y 45.
- **Criterio de aceptación:** Recomendaciones legibles sin jerga interna y distancia actualizada automáticamente.

### ISS-016 · Menú `Ajustes` con 9 entradas densas e iconos repetidos
- **Área:** Ajustes (`src/screens/SettingsScreen.tsx#L35-L41`).
- **Descripción:** 9 secciones en una sola lista plana (`Seguimiento`, `Mapa y movimiento`, `Mapas sin conexión`, `Catálogos y descargas`, `Copias`, `Datos y almacenamiento`, `Privacidad y datos`, `Preferencias`, `Información`) con iconos repetidos y separación difusa entre `Datos y almacenamiento` y `Privacidad y datos`.
- **Evidencia:** Captura real `21-ajustes.png`.
- **Causa (Confirmada):** Crecimiento acumulativo por fases sin agrupación editorial.
- **Impacto:** Complejidad percibida innecesaria.
- **Solución propuesta:** Integrar preferencias y ajustes de forma estructurada bajo la pestaña `PERFIL` (Fases 40 y 47).
- **Fase responsable:** Fases 40, 47.
- **Criterio de aceptación:** Máximo 4–5 bloques claros en Perfil/Ajustes sin duplicidad conceptual.

### ISS-017 · Almacenamiento de fotos en `base64` dentro de SQLite limitado a 4 por viaje y sin EXIF ni galería completa
- **Área:** Persistencia de fotos (`src/database/passportMigration.ts#L52-L56`, `src/screens/JourneyPhotos.tsx`).
- **Descripción:** `trip_photos` guarda el `base64` íntegro en SQLite (hasta 1,4 MB c/u, máximo 4 por viaje) y descarta metadatos EXIF (`exif: false`).
- **Evidencia:** `JourneyPhotos.tsx#L28` y `atlasRepository.ts`.
- **Causa (Confirmada):** Solución provisional de fase 17–30 para portabilidad rápida en `.terra`.
- **Impacto:** Bloquea el pilar "Recuerdos" de Terra Uncovered 2.0 e infla la base SQLite.
- **Solución propuesta:** Nuevo modelo de medios con archivos optimizados locales, deduplicación por hash y extracción controlada de EXIF manteniendo compatibilidad con `trip_photos` existentes (Fases 41 y 43).
- **Fase responsable:** Fases 41, 43.
- **Criterio de aceptación:** Soporte de álbumes con cientos de fotos sin degradar SQLite ni romper backups `.terra`.

### ISS-018 · Coste de cálculo de niebla en ciudad densa (> 1 s en frío en benchmark Node)
- **Área:** Rendimiento cartográfico (`src/maps/useFog.ts`, `src/maps/fogTiles.ts`, `polygon-clipping`).
- **Descripción:** Los benchmarks de fase 23/25 en Node muestran `1.135–1.265 ms` de mediana en cálculo inicial de ciudad densa con 100.000–1.000.000 celdas, dominado por `polygon-clipping` (~75 % del tiempo).
- **Evidencia:** `docs/FASE_23_GPS_NIEBLA_Y_EXPLORACION.md#L70-L92`.
- **Causa (Confirmada):** Operaciones booleanas poligonales síncronas/fragmentadas en hilo JS con `polygon-clipping`.
- **Impacto:** Posibles caídas de FPS o retardo al entrar a zonas urbanas muy exploradas tras años de uso.
- **Solución propuesta:** Caché binaria/simplificación adaptativa por zoom, optimización de teselas y perfilado real en dispositivo (Fase 38 y Fase 49).
- **Fase responsable:** Fases 38, 49.
- **Evidencia de fase 38:** La consulta urbana fría en el banco sintético superó 300 ms con 100.000 y 1.000.000 celdas. La carga incremental y la medición del render nativo son pruebas distintas. [Banco reproducido](FASE_38_REDISENO_CARTOGRAFICO.md)
- **Criterio de aceptación:** Mapa cercano a 60 FPS en dispositivo de referencia y carga inicial de vista < 300 ms con historial denso.

### ISS-019 · Cobertura desigual de lugares emblemáticos y ciudades en catálogos mundiales
- **Área:** Catálogos geográficos (`tools/geography/`, `assets/geography/`, `assets/landmarks/`).
- **Descripción:** 880 de 1.189 zonas carecen de suficientes objetivos para la vía Aventurero y 71 zonas carecen de ciudad de referencia para Explorador; la cobertura fuera de paquetes detallados es limitada.
- **Evidencia:** `docs/FASE_24_GEOGRAFIA_Y_DESBLOQUEOS.md#L31-L50`.
- **Causa (Confirmada):** Cobertura heterogénea de fuentes públicas gratuitas (Natural Earth / Wikidata / GeoNames).
- **Impacto:** En algunas regiones la pestaña Explorar y las colecciones tienen pocos lugares disponibles.
- **Solución propuesta:** Mejorar comunicación honesta de cobertura, ampliar fuentes verificables y añadir objetivos cotidianos/cercanos independientes de monumentos famosos (Fases 44 y 45).
- **Fase responsable:** Fases 44, 45.
- **Criterio de aceptación:** Experiencia satisfactoria tanto en ciudades con catálogo completo como en zonas rurales o con cobertura parcial.

### ISS-020 · Faltan mediciones reales en iPhone físico (batería, FPS, RAM, Safe Areas, VoiceOver, háptica)
- **Área:** QA iOS físico (`docs/FASE_33_AUDITORIA_INTEGRAL.md`, `docs/PLAN_MAESTRO_100_BLOQUES.md`).
- **Descripción:** Todas las capturas y pruebas de UI automatizadas se ejecutaron en Windows/Node y emulador Android API 36; no existen mediciones de Instruments, FPS, batería ni Safe Areas de iPhone con Dynamic Island/notch.
- **Evidencia:** `docs/FASE_33_AUDITORIA_INTEGRAL.md#L72-L76`.
- **Causa (Confirmada):** Desarrollo en Windows sin macOS local ni dispositivo iOS probado sistemáticamente hasta la fase 34.
- **Impacto:** Desconocemos el comportamiento real de `CLLocationManager`, háptica y consumo energético en iOS.
- **Solución propuesta:** Ejecutar el protocolo físico de `docs/QUALITY_GATES.md` tras la Fase 36 y registrar evidencias reales en `Fase 49`–`50`.
- **Fase responsable:** Fases 36, 49, 50.
- **Criterio de aceptación:** Protocolo físico iPhone completado con mediciones reales documentadas.

### ISS-021 · Cadenas de texto técnicas en logros de celdas (`scoutTitle`, `fieldGrid`, `thousandCells`, etc.)
- **Área:** Gamificación (`src/services/achievements.ts#L18-L22`, `docs/SISTEMA_DE_GAMIFICACION.md#L81-L85`).
- **Descripción:** Los logros `125.000`, `250.000`, `500.000`, `1.000.000` y `2.000.000` celdas muestran `"celdas únicas"` como métrica, unidad opaca para el usuario final.
- **Evidencia:** `src/screens/AchievementsScreen.tsx#L131` y `docs/SISTEMA_DE_GAMIFICACION.md#L80-L85`.
- **Causa (Confirmada):** Exposición directa de la clave de métrica interna `cells` sin equivalencia humana.
- **Impacto:** El usuario no entiende qué debe hacer para desbloquearlos.
- **Solución propuesta:** Conservar los IDs y requisitos en SQLite, pero mostrar una explicación clara o equivalencia aproximada en superficie/zonas exploradas (Fase 44).
- **Fase responsable:** Fase 44.
- **Criterio de aceptación:** Todos los logros muestran requisitos comprensibles sin conocimientos técnicos.

---

## Incidencias P3 — Refinamientos y Detalles Menores

### ISS-022 · Posibles ajustes de contraste y peso visual en textos secundarios sobre cuero y pergamino
- **Área:** Diseño visual (`src/components/theme.ts`).
- **Descripción:** El contraste de texto secundario (`#5C4937`) y bordes (`#846B49`) cumple mínimos, pero en paneles densos las tarjetas tienen apariencia plana y bordes rígidos.
- **Evidencia:** Capturas `12-pasaporte.png` y `16-diario.png`.
- **Causa (Confirmada):** Sistema de componentes 1.0 orientado a legibilidad básica sin jerarquía de elevación sutil ni acabados editoriales modernos.
- **Solución propuesta:** Refinar tokens en Fase 37 según `docs/DESIGN_SYSTEM_V2.md`.
- **Fase responsable:** Fase 37.
- **Criterio de aceptación:** Sistema de componentes 2.0 validado en claro/oscuro y texto al 200 %.

### ISS-023 · Logotipo y firma (`BrandSignature`) sin símbolo vectorial nítido dedicado ni micro-animación
- **Área:** Identidad visual (`src/components/ui.tsx#L65-L77`).
- **Descripción:** La marca reutiliza `compass.png` tintado junto a texto `Georgia`/`serif`; carece de un emblema vectorial escalable propio para splash/pasaporte/cabecera.
- **Evidencia:** `src/components/ui.tsx#L65-L77` y captura `01-bienvenida.png`.
- **Causa (Confirmada):** Recurso único PNG heredado de fases iniciales.
- **Solución propuesta:** Diseñar logotipo y firma vectorial 2.0 en Fase 37 y pulido animado en Fase 48.
- **Fase responsable:** Fases 37, 48.
- **Criterio de aceptación:** Marca nítida a cualquier densidad de píxeles en iOS y Android.

### ISS-024 · Falta verificación de Safe Areas en horizontal y Dynamic Island de iPhone físico
- **Área:** Adaptabilidad iOS (`src/maps/ExplorationMap.tsx#L519-L522`, `src/screens/ExploreScreen.tsx`).
- **Descripción:** Aunque se eliminó el proveedor duplicado de Safe Areas en `app/_layout.tsx` (fase 33), solo se verificó en emulador Android; no se ha comprobado en iPhone con muesca/Dynamic Island en vertical y horizontal.
- **Evidencia:** `docs/FASE_33_AUDITORIA_INTEGRAL.md#L27`, `#L60`.
- **Causa (Confirmada):** Falta de prueba física iOS.
- **Solución propuesta:** Comprobar en Fase 36/38 con iPhone físico y ajustar insets en cabecera y HUD si fuera necesario.
- **Fase responsable:** Fases 36, 38.
- **Criterio de aceptación:** Ningún control ni texto queda recortado o bajo la isla dinámica/barra de inicio de iOS.

## Seguimiento visual de la fase 37

La fase 37 entrega tokens, biblioteca y prototipos. Las incidencias de la experiencia en el mapa y de las pantallas antiguas siguen asignadas a su fase de integración. Aprobación física de GPS e interfaz pendiente. [Resultados y evidencia](FASE_37_DISENO_PROFESIONAL_Y_PROTOTIPOS.md)

## Seguimiento UX del prompt 02/50

La auditoría de las cinco pestañas añade observaciones sobre avisos GPS fuera de contexto, desplazamiento en la ficha de expedición y coherencia de tema. Sus criterios y evidencias se mantienen en el [registro UX-01 a UX-12](UX_AUDIT_V2.md#hallazgos-priorizados). La interrupción del mapa se sigue como ISS-025. El contrato de componentes del prompt 05 cubre la base de UX-09. La migración de las pantallas heredadas sigue en el prompt 07. El foco con lector nativo y el gesto de retorno de iOS siguen pendientes. El prompt 06 aplica la barra y las cabeceras a producción. UX-03 conserva el seguimiento del HUD y del panel de expedición a 320 dp y texto al 200 %, aunque la barra ya mantiene visibles los cinco nombres. La integración de los cuerpos de pantalla se mantiene en el prompt 07. [API y validación del sistema](DESIGN_SYSTEM_V2.md#contrato-de-la-biblioteca).
