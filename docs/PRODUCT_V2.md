# Especificación Funcional y de Producto — Terra Uncovered 2.0

## 1. Visión: «El mapa de tu vida»

**Terra Uncovered 2.0** transforma los desplazamientos autorizados del día a día y los viajes excepcionales en un **atlas vivo, privado y emocional**: descubre progresivamente el mundo real bajo la niebla y conserva las fotografías, rutas y recuerdos asociados a cada lugar visitado.

No es un rastreador deportivo genérico ni una hoja de cálculo de kilómetros: es un **diario cartográfico personal** diseñado para resultar valioso tanto en el trayecto cotidiano de tu barrio como en un viaje al extranjero, acumulando significado a lo largo de los años.

### Los cinco pilares

1. **Exploración:** Revelar la niebla con desplazamientos reales, descubrir calles nuevas, barrios, regiones y monumentos.
2. **Automatización:** Captura GPS respetuosa y transparente cuando el usuario la autoriza, sin obligar a pulsar «Iniciar» antes de salir de casa.
3. **Recuerdos:** Fotografías geolocalizadas, notas, diario cronológico, álbumes y mapa de recuerdos (incluyendo recuperación histórica).
4. **Coleccionismo:** Pasaporte visual con sellos de países, regiones, capitales, monumentos y colecciones temáticas con identidad editorial.
5. **Progresión:** Rangos, experiencia, objetivos opcionales y logros que celebran hitos reales sin fomentar el uso compulsivo del teléfono.

---

## 2. Propuesta de valor, público objetivo y horizonte temporal

### Propuesta de valor y diferenciación

- **Propuesta única:** Combina en un solo producto **atlas cartográfico de autor + revelación física automática sin cuenta obligatoria + recuerdos fotográficos + objetivos territoriales verificables**.
- **Diferenciación:** Frente a apps puras de niebla (utilitarias, sin emoción ni fotos), diarios de viaje (que solo brillan en vacaciones largas y suelen requerir nube/cuenta) o apps deportivas (centradas en ritmo/calorías), Terra Uncovered da sentido a cada salida cotidiana y convierte el historial de años en un patrimonio personal privado en el dispositivo.

### Público objetivo y necesidades

| Perfil | Necesidad principal | Cómo responde Terra Uncovered 2.0 |
| --- | --- | --- |
| **Exploradores cotidianos y caminantes** | Romper la rutina cerca de casa y ver que sus paseos cuentan. | Revelación calle a calle (40 m), lugares cercanos en Explorar y objetivos alcanzables de distrito/comarca. |
| **Viajeros frecuentes y escapadas** | Guardar cada viaje, país y foto sin organizar carpetas manualmente. | Agrupación automática de desplazamientos, asociación sugerida de fotos, pasaporte y resúmenes visuales. |
| **Personas centradas en recuerdos** | Revivir dónde estuvieron hace meses o años con sus fotos en el mapa. | Álbum de vida cronológico, vista «Un día como hoy», importación histórica EXIF y notas sin necesidad de ruta GPS previa. |
| **Entusiastas de mapas y coleccionismo** | Disfrutar de una cartografía bella y completar colecciones reales. | Atlas en 4 escalas, sellos diferenciados y cobertura territorial verificada. |

### Evolución de la experiencia en el tiempo

- **Primera apertura (Minuto 1):** Comprensión inmediata, ubicación real centrada al instante, primera zona descubierta y primer sello de bienvenida.
- **Experiencia cotidiana (Días 1–30):** El usuario vive su vida con la exploración automática activa; al abrir la app tras un paseo o desvío descubre la niebla retirada, lugares cercanos y resúmenes breves sin fricción.
- **Experiencia a varios años (Años 1–5+):** El valor se desplaza de los metros diarios hacia la **memoria geográfica**: el atlas muestra su historia vital, viajes pasados, álbumes por año/país, evolución temporal en Historial y colecciones completadas.

### Motivos sanos para volver a abrir la aplicación

- Consultar **qué se ha revelado hoy** tras un paseo o trayecto en segundo plano.
- Revisar **fotos recientes sugeridas** para vincularlas a un recuerdo o lugar.
- Buscar **un rincón cercano sin explorar** antes de salir a caminar el fin de semana.
- Revivir **viajes pasados, álbumes y resúmenes mensuales/anuales** (incluyendo «Hace 1 año» cuando existan recuerdos).

---

## 3. Estudio de referencias (principios aplicables)

*Nota metodológica: las siguientes referencias se analizan a nivel de principios de producto y UX conocidos públicamente; no se copian recursos gráficos ni interfaces, y las hipótesis de impacto en Terra deben comprobarse con uso real.*

| Referencia | Principio observado | Aplicación en Terra Uncovered 2.0 | Riesgo / Límite a evitar |
| --- | --- | --- | --- |
| **Red Dead Redemption 2** | El mapa cubierto de niebla invita a cruzar una colina; el trazo tintado a mano sobre papel convierte el territorio en descubrimiento tangible. | Estética de atlas vivo, niebla orgánica sobre relieve real, bordes suaves y satisfacción visual al descubrir terreno. | No sacrificar legibilidad callejera moderna en zoom local por exceso de textura decorativa. |
| **Apple Maps** | Fluidez inmediata a 60 FPS, cámara predecible, jerarquía limpia por escala de zoom y controles compactos que desaparecen cuando sobran. | Arranque centrado rápido, 4 escalas cartográficas limpias, controles flotantes mínimos y láminas inferiores fluidas. | No perder la identidad cálida propia de Terra copiando el estilo frío genérico. |
| **Polarsteps** | El viaje cobra vida cuando ruta, lugares y fotografías conviven en una cronología visual y emocional. | Unir desplazamientos con fotos y notas en la pestaña **Recuerdos**, generando resúmenes de viajes y álbumes. | Evitar exigir planificación previa, cuenta obligatoria o foco exclusivo en grandes viajes internacionales. |
| **Fog of World** | La exploración automática pasiva en segundo plano crea un hábito de años con mínima intervención manual. | Seguimiento automático fiable en segundo plano (Fase 36) con datos 100 % locales y portables. | Evitar su interfaz austera/técnica, la falta de recuerdos fotográficos y la ausencia de objetivos cercanos. |
| **Apple Photos** | Organización automática por momentos, lugares y años; el usuario revisita recuerdos sin tener que etiquetar cada archivo. | Álbum de vida por fechas/lugares, miniaturas rápidas, sugerencias de asociación y resúmenes anuales sin duplicar fototecas. | No descargar ni indexar masivamente iCloud en segundo plano sin control explícito. |
| **Duolingo** | Claridad absoluta de progresión, micro-recompensas inmediatas bien celebradas y pasos iniciales sin abrumar. | Celebración visual clara al descubrir un lugar/rango y bienvenida en pasos cortos que llevan directo a la acción. | **Veto explícito:** prohibidas rachas punitivas, notificaciones ansiógenas o mecánicas que induzcan uso compulsivo al caminar/conducir. |

---

## 4. Nueva experiencia principal (ciclo de 13 pasos)

| Paso | Comportamiento exacto en Terra Uncovered 2.0 | Escenarios alternativos y de error |
| --- | --- | --- |
| **1. Instalación** | Arranque rápido sobre fondo carbón con firma editorial y preparación asíncrona de SQLite. | Si falla lectura SQLite, pantalla de recuperación segura con *Reintentar* sin perder archivos. |
| **2. Comprensión** | Pantalla única/breve que muestra visualmente: *«Tu mapa empieza cubierto; tus pasos lo revelan y guardan tus recuerdos»*. | Opción de leer detalle de privacidad local en 1 toque. |
| **3. Autorización** | Solicitud contextual clara de ubicación *Durante el uso* (precisa) explicando que los datos quedan en el teléfono. | **Denegado:** acceso libre al mapa mundial/exploración manual y aviso no intrusivo para reintentar en Ajustes. **Ubicación desactivada:** enlace directo a Ajustes del sistema. |
| **4. Posición real** | El mapa abre centrado en la ubicación real (caché rápida del SO refinada al instante por GPS), con icono de posición claro. | **Ubicación imprecisa (> 22 m / aproximada):** muestra posición y halo de incertidumbre con aviso honesto (*«Precisión reducida: necesaria ubicación precisa para revelar niebla»*). **Sin Internet:** carga instantánea del atlas local Natural Earth / MBTiles descargados. |
| **5. Primera zona** | Con fix preciso válido (`<= 22 m`), el círculo de 40 m se revela suavemente bajo el usuario al instante (sin esperar a caminar 100 m ni abrir viaje manual). | Si aún no hay señal precisa en interiores, mantiene posición aproximada en espera y revela automáticamente en cuanto llega el primer fix preciso. |
| **6. Recompensa inicial** | Celebra la apertura con el **Sello de Bienvenida / Primer Horizonte** (claramente diferenciado de kilómetros físicos; 0 m² inventados) o el primer descubrimiento real si hubo fix preciso. | **Cero datos ficticios:** si no hay fix preciso, no otorga ni 1 m² ni 1 XP físico. |
| **7. Activación automática** | Tarjeta/paso limpio para activar **Exploración automática** (solicitando permiso *Siempre* con explicación transparente de uso con pantalla bloqueada). | Si el usuario elige *Solo cuando abro la app* o rechaza *Siempre*, mantiene exploración en primer plano sin bloquear la app. |
| **8. Vida cotidiana** | El usuario cierra/bloquea el teléfono y continúa su vida. No requiere iniciar ni detener nada manualmente. | Si el usuario quiere grabar o etiquetar una salida concreta, puede hacerlo opcionalmente sin romper la captura automática. |
| **9. Registro en fondo** | El motor de Fase 36 captura muestras que el SO entrega, persiste en cola WAL, valida evidencias y agrupa tramos coherentes. | Tras cierre forzado por el usuario o suspensión agresiva de iOS, reanuda al despertar o abrir y drena cola sin duplicar ni perder datos. |
| **10. Regreso y novedades** | Al volver tras ausencia o nuevos hallazgos, aparece un panel compacto y descartable sobre el mapa con lo descubierto desde la última apertura. | Si no hay novedades, si está pausado o sin permisos, muestra estado discreto o no interrumpe el mapa. |
| **11. Recuerdos y fotos** | El usuario añade fotos desde cámara/galería o acepta sugerencias automáticas vinculadas a los lugares donde estuvo ese día. | Si deniega galería o solo da acceso limitado, permite elegir fotos concretas sin error. |
| **12. Descubrir nuevos lugares** | En la pestaña *Explorar* ve rincones cercanos por descubrir, lugares emblemáticos y próximos territorios a su alcance. | Con cobertura parcial o sin red, usa paquetes locales e informa honestamente de la disponibilidad. |
| **13. Continuidad** | Repite el ciclo de forma orgánica, construyendo pasaporte, álbumes y mapa histórico a lo largo de los años. | Cambio de móvil cubierto por copia cifrada `.terra` portable. |

---

## 5. Primera apertura (Onboarding breve — Fase 39)

1. **Bienvenida visual (Pantalla 1):** Ilustración de atlas vivo + lema *«El mapa de tu vida»* + 3 líneas claras + botón principal **Comenzar** (y acceso secundario discreto a *Restaurar copia .terra* para usuarios que cambian de móvil).
2. **Solicitud contextual (Pantalla 2):** Explicación honesta (*«Necesitamos tu ubicación para mostrarte dónde estás y empezar a revelar tu mapa. Tus rutas nunca salen de tu teléfono»*) -> **Permitir ubicación**.
3. **Localización e impacto inicial (Transición directa al Mapa):** El mapa vuela suavemente a la ciudad/calle real del usuario, disipa suavemente la niebla en el primer radio de 40 m válido y muestra una tarjeta de **Primer descubrimiento** (o sello de bienvenida si no hay fix preciso todavía).
4. **Exploración automática voluntaria (Lámina inferior breve):** *«¿Quieres que tu mapa se descubra solo mientras caminas o viajas?»* -> **Activar exploración automática** (lanza flujo de permiso *Siempre*) o **Ahora no** (permite usar la app en primer plano).
5. **Acceso inmediato al mapa:** La lámina se cierra y el usuario ya está operando el mapa real.
6. **Importación histórica diferida:** Tras la primera sesión (o desde *Recuerdos* / *Perfil*), una tarjeta opcional invita a *«Recuperar viajes pasados desde tus fotos o rutas»* sin bloquear nunca la primera exploración.

---

## 6. Experiencia al regresar («Desde tu última visita» — Fase 39)

### Principios de diseño
- **No bloqueante:** Nunca lanza un modal a pantalla completa que tape el mapa al abrir. Se presenta como un **panel compacto descartable** en la zona inferior/superior del mapa (máximo ~28 % de altura) o una píldora colapsada.
- **Sin repeticiones:** Cada evento nuevo en SQLite (celdas/superficie acumulada desde corte, visita a ciudad/monumento, desbloqueo territorial, logro, expedición cerrada, sugerencia fotográfica) registra su estado de visualización (`seen_at` / cursor persistido en SQLite). Cerrar y reabrir la app no vuelve a celebrar lo ya visto.

### Estados diferenciados

| Caso | Comportamiento visual | Acción principal |
| --- | --- | --- |
| **A. Existen nuevos descubrimientos** | Tarjeta compacta cálida con mini-resumen visual (ej. `+18.400 m² · 1,2 km nuevos · 1 monumento · 3 fotos sugeridas`). | *Ver resumen / Recuerdos* o *Descartar* (deslizar / cerrar). |
| **B. No existen novedades** | Sin tarjeta invasiva; el mapa abre limpio directamente en la posición actual. | — |
| **C. Evidencias pendientes** | Píldora sutil en cabecera/panel: *«Procesando N ubicaciones recientes…»* que actualiza al terminar el drenaje de cola. | Automático; desaparece al completar. |
| **D. Seguimiento pausado** | Indicador claro en el control de estado del mapa: *«Exploración en pausa»*. | Botón en 1 toque: *Reanudar*. |
| **E. Permisos insuficientes** | Banner discreto accionable (ej. *«Ubicación aproximada: activa Precisa para revelar niebla»* o *«Solo en uso: permite Siempre para fondo»*). | *Ajustar permiso* (abre Ajustes iOS/Android). |
| **F. Ubicación no disponible** | Muestra última ubicación conocida (atenuada) o vista anterior restaurada + indicador *«Sin señal GPS»*. | *Reintentar* cuando haya señal. |

---

## 7. Nueva arquitectura de navegación (5 pestañas — Fase 40)

La fase 37 permite recorrer las cinco pestañas y comparar una barra integrada con una flotante. La barra integrada es la referencia de implementación. La cámara, la importación y la bienvenida del estudio utilizan datos de muestra. [Flujos y acceso al estudio](FASE_37_DISENO_PROFESIONAL_Y_PROTOTIPOS.md)

### Evaluación frente a las 4 pestañas actuales
Las 4 pestañas actuales (`Mapa`, `Explorar`, `Pasaporte`, `Progreso`) esconden `Diario` y `Fotos` dentro de `Progreso`, duplican contadores entre `Pasaporte` y `Progreso`, y dejan `Ajustes` aislado en un icono superior derecho presente en todas las pantallas.

La estructura de **5 pestañas** alinea la navegación directamente con los 5 pilares del producto y elimina rutas redundantes:

| Pestaña | Contenido principal | Qué absorbe / sustituye |
| --- | --- | --- |
| **1. MAPA** (`/explore`) | Mapa vivo, niebla orgánica, ubicación, controles compactos, panel de novedades/estado, marcadores, filtros de vista y atlas personal. | Mantiene `/explore`, integrando mejor la ficha territorial y el libro de marcadores. |
| **2. EXPLORAR** (`/discover`) | Buscador unificado, lugares cercanos con distancia real, recomendaciones alcanzables, territorios y objetivos por descubrir. | Evoluciona `DiscoverScreen`, `TerritoriesScreen` y `LandmarksScreen`. |
| **3. RECUERDOS** (`/memories`) | **Novedad troncal:** Diario cronológico, cámara rápida, álbumes de viaje, galería de fotos geolocalizadas, notas, calendario y acceso al historial cartográfico. | Sube a primer nivel `JournalScreen`, `JourneyPhotos`, `ExpeditionSummaryScreen` e `HistoryScreen`. |
| **4. PASAPORTE** (`/passport`) | Portada editorial del viajero, países y regiones visitados/desbloqueados, sellos visuales, colecciones temáticas y vitrina de logros. | Une `PassportScreen` y `AchievementsScreen` bajo un solo hogar coleccionista. |
| **5. PERFIL** (`/profile`) | Rango y nivel (XP), estadísticas limpias, récords personales, objetivos voluntarios, mapas offline, catálogos, copias `.terra`, privacidad y preferencias. | Absorbe el antiguo `StatsScreen` (solo la parte personal) + `SettingsScreen` + icono superior huérfano. |

### Mapa de rutas secundarias, modales y accesos rápidos

- **Rutas principales (Tabs):** `/(tabs)/map`, `/(tabs)/discover`, `/(tabs)/memories`, `/(tabs)/passport`, `/(tabs)/profile` (conservando aliases/redirecciones de `/explore`, `/journal`, `/stats`, `/settings` para compatibilidad).
- **Rutas secundarias (Stack):**
  - Desde **Explorar / Mapa / Pasaporte:** `/territory/[id]`, `/place/[id]`, `/collection/[id]`.
  - Desde **Recuerdos:** `/memory/[id]` (ficha de viaje/recuerdo), `/memories/calendar`, `/memories/history` (mapa histórico temporal), `/memories/import` (importador de fotos/GPX/Timeline).
  - Desde **Pasaporte:** `/achievements` (catálogo completo de los 52 logros).
  - Desde **Perfil:** `/settings/tracking`, `/settings/offline-maps`, `/settings/catalogs`, `/settings/backups`, `/settings/privacy`.
- **Modales:**
  - Captura rápida de fotografía (desde botón contextual en Mapa o Recuerdos).
  - Creador/Editor de marcador personal.
  - Selector/Diálogo de exportación (Postal del atlas, GPX, GeoJSON, copia `.terra`).
  - Lámina inferior de territorio/lugar al tocar el mapa.
- **Retorno y botón Atrás:** Todo salto cruzado (ej. *Desde ficha de lugar -> Ver en mapa*, *Desde foto -> Abrir en mapa*, *Desde panel de novedades -> Ver recuerdo*) conserva un enlace explícito de retorno y respeta el gesto atrás nativo de iOS y `BackHandler` de Android sin crear bucles.

---

## 8. Fotografías, recuerdos e importación histórica (Fases 41–43)

### Tres flujos diferenciados de fotografía

| Flujo | Comportamiento y almacenamiento | Privacidad y límites |
| --- | --- | --- |
| **A. Captura nueva** | Cámara integrada o lanzador nativo (`expo-image-picker` / cámara) desde Mapa o Recuerdos; asocia automáticamente coordenada actual (si hay GPS válido) y timestamp, guarda miniatura + copia comprimida en almacenamiento privado de la app (`document/terra-media/`, excluido de backup nube) y registra en SQLite. | Solicita permiso de cámara solo al pulsar la acción; no guarda originales duplicados sin control. |
| **B. Asociación de galería** | Selección manual desde galería con lectura de metadatos EXIF (`DateTimeOriginal`, GPS Latitude/Longitude) + **motor local de sugerencias**: al abrir Recuerdos tras una salida reciente, propone fotos recientes tomadas dentro de la ventana temporal/espacial de un viaje o lugar visitado; el usuario **acepta o rechaza** cada sugerencia. | Compatible con acceso **Limitado** de iOS (`PHPicker` / selección parcial) y Android Photo Picker sin exigir acceso total permanente. |
| **C. Importación histórica** | Escaneo incremental, cancelable y local de la fototeca autorizada (o selección por lotes/fechas) para extraer **solo metadatos EXIF** (fecha + lat/lon) y miniaturas bajo demanda, sin descargar masivamente originales de iCloud. | **Regla estricta:** una foto histórica con EXIF registra un **punto de recuerdo histórico** y presencia puntual verificable si tiene coordenadas fiables, pero **nunca** inventa un recorrido completo ni desbloquea un país entero por sí sola. |

### Viabilidad y modelo de procedencia para Importación Histórica (Fases 41–42)

| Fuente | Viabilidad técnica local (iOS / Android) | Qué aporta al modelo | Restricciones |
| --- | --- | --- | --- |
| **Fotografías (EXIF)** | Alta (`expo-media-library` / PhotoKit en iOS, MediaStore en Android). | Puntos de recuerdo (`imported_photo_point`) + álbum histórico. | Fotos recibidas por WhatsApp/editadas suelen perder EXIF (se importan como recuerdo con fecha o ubicación manual sin alterar geografía). |
| **GPX / GeoJSON** | Alta (archivos locales vía selector de documentos). | Trazos históricos (`imported_track`) revisables con vista previa antes de confirmar. | Tramos con huecos largos (> umbral) no se conectan artificialmente. |
| **Google Maps Timeline** | Media-Alta (JSON local de exportación on-device de Timeline / Takeout). | Rutas históricas (`imported_track`) y visitas (`imported_place`). | Esquemas variables de Google Timeline (legacy Semantic Location vs nuevo formato on-device JSON); requiere parser tolerante y vista previa. |
| **Apple Health / Health Connect** | Media (requiere módulo nativo HealthKit `HKWorkoutRoute` en iOS y Health Connect en Android). | Rutas de entrenamientos/caminatas previas (`imported_track`). | Sujeto a permisos granulares de salud y aprobación de tienda; diferido a fase posterior dentro de importación si exige nativa dedicada. |

### Reglas de procedencia y reversibilidad
- Cada registro importado pertenece a un `import_batch` (lote con origen, fecha, hash de archivo/asset y resumen).
- El usuario puede **previsualizar** qué añade cada lote (rutas, puntos, territorios, fotos), **aceptar/filtrar** y **deshacer un lote completo** eliminando sus trazos/vínculos sin tocar la exploración física grabada por Terra.
- Deduplicación por hash SHA-256 de archivo/asset y ventana espacio-temporal para evitar duplicar visitas o recorridos ya existentes.

---

## 9. Diario y álbum de vida (Fase 43)

Replanteamiento de las expediciones hacia recuerdos humanos:

- **Dos entidades complementarias bajo la vista «Recuerdos»:**
  1. **Jornada / Expedición automática o manual (`trips`):** Agrupa automáticamente desplazamientos continuos (conservando cortes de 25 min reposo / 75 min gap para no inventar viajes continuos durante días en casa) y los titula de forma natural usando ciudad/lugar principal (*«Paseo por Tarragona»*, *«Fin de semana en Cork»*) en lugar de *«Viaje de exploración»*.
  2. **Recuerdo editorial (`memories` / álbumes):** Colección o entrada creada por el usuario (un día especial, unas vacaciones completas que unen 6 días de rutas y fotos, o un recuerdo con fotografías y notas de un lugar al que fue **sin** tener GPS grabado ese día).
- **Vistas dentro de Recuerdos:**
  - **Cronología (Feed):** Tarjetas visuales protagonizadas por fotografía de portada, mapa de ruta, lugar y nota.
  - **Mapa de recuerdos:** Pines fotográficos agrupados sobre el atlas para explorar por lugar.
  - **Resúmenes periódicos:** Resúmenes mensuales y anuales (*«Tu año 2026 en el mapa»*) + bloque *«En estas fechas»* cuando haya recuerdos de años anteriores.
  - **Favoritos y notas:** Filtro rápido y búsqueda por título, lugar o nota.

---

## 10. Pasaporte y gamificación (Fase 44)

### Conservación e integridad
- Se **conservan** los **52 logros** (`src/services/achievements.ts`), los **10 rangos** (`Principiante` a `Explorador legendario`), la fórmula `XP = floor(área_física_m² / 1.000)` y todos los premios ya obtenidos en `achievements`, `unlock_awards`, `visited_places`, `geography_visits` y `poi_visits`.
- No se alteran umbrales arbitrariamente ni se otorgan recompensas ficticias.

### Mejoras de claridad y diferenciación visual (7 tipos de evento)

| Evento | Significado | Tratamiento visual propuesto |
| --- | --- | --- |
| **1. Primer descubrimiento** | Primera huella física real o estreno de una región/país nuevo. | Destello dorado breve sobre el mapa + insignia inaugural. |
| **2. Visita** | Presencia confirmada en ciudad, país o monumento (`poi_visits`). | Sello de tinta circular/ovalado estilo pasaporte con fecha y lugar. |
| **3. Logro** | Uno de los 52 hitos alcanzados (`achievements`). | Medallón grabado con explicación humana del requisito (traducir *«celdas únicas»* a equivalencia comprensible). |
| **4. Desbloqueo territorial** | Premio por Aventurero, Explorador o Viajero (`unlock_awards`). | Escudo/placa territorial con indicación clara de vía completada y distinción frente al área física pisada. |
| **5. Colección completada** | 100 % de un conjunto (ej. Capitales europeas, Castillos de Irlanda, Cataluña). | Emblema de colección encuadernado con lista de piezas visitadas/pendientes. |
| **6. Cambio de rango** | Ascenso entre los 10 rangos de cartógrafo. | Celebración serena de ascenso de rango en tarjeta editorial. |
| **7. Recuerdo histórico** | Lugar o álbum recuperado desde foto EXIF o ruta importada. | Sello de archivo / tinta azul-pizarra o sepia diferenciado del sello de presencia GPS en vivo. |
