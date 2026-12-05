# Plan maestro de 100 bloques

Base de esta ronda: `ef07ba3c9fc3bbccf43ce797add36d4f7e84dc82` (versión 1.0.2).
Los estados se refieren a esta ronda de revisión, no al porcentaje de implementación existente.
El bloque 96 se aplaza por petición del usuario. Mantener las protecciones existentes y comprobar la integridad y restauración de los datos. No publicar aplicaciones, monetizar ni contratar servicios sin autorización.

| Bloque | Fase | Alcance | Estado de revisión |
| --- | --- | --- | --- |
| 001 | 22 | Concepto de Terra Uncovered — filosofía, finalidad, propuesta de valor e identidad | EN REVISIÓN |
| 002 | 22 | Público objetivo — perfiles, viajeros, exploradores, usuarios cotidianos | EN REVISIÓN |
| 003 | 22 | Experiencia global — utilidad, entretenimiento, motivación y diferenciación | VERIFICADO MEDIANTE PRUEBAS |
| 004 | 26 | Identidad de marca — nombre, logotipo, símbolos e iconos | Revisado, validación nativa parcial |
| 005 | 26 | Paleta de colores — fondos, contrastes y estados | Pares de contraste comprobados, validación nativa parcial |
| 006 | 26 | Tipografía — fuentes, tamaños, jerarquía, legibilidad y escalado | Revisado, validación nativa parcial |
| 007 | 26 | Iconografía — navegación, exploración, lugares y acciones | Revisado, validación nativa parcial |
| 008 | 26 | Sistema de diseño — espaciados, bordes, proporciones y alineaciones | Documentado, validación nativa parcial |
| 009 | 26 | Componentes reutilizables — botones, paneles, tarjetas, selectores, formularios y ventanas | Revisado, validación nativa parcial |
| 010 | 26 | Animaciones y retroalimentación — transiciones, efectos, háptica y movimiento reducido | Carrera y observador comprobados, validación nativa parcial |
| 011 | 27 | Arranque — splash, inicialización, carga y errores | Compilación y arranque Android comprobados, validación parcial |
| 012 | 27 | Onboarding — introducción, ilustraciones y pasos | Recorrido y omisión comprobados en Android, validación parcial |
| 013 | 27 | Primera exploración — permisos, primer descubrimiento y comprensión | Primera huella y revocación verificadas con el proveedor GPS del emulador |
| 014 | 27 | Navegación inferior — Mapa, Descubrir, Pasaporte y Progreso | Conservación de búsqueda comprobada en Android, validación parcial |
| 015 | 27 | Navegación secundaria — rutas, redirecciones y retorno | Ficha, retorno y parámetros inválidos comprobados en Android |
| 016 | 27 | Estructura de pantallas — encabezados, contenidos y jerarquía | Inventario y recorridos registrados, validación parcial |
| 017 | 27 | Interacciones — pulsaciones, gestos y respuesta | Bloqueos y controles principales revisados, validación parcial |
| 018 | 27 | Estados — carga, errores, ausencia, confirmaciones y reintentos | Reintento y descarte obsoleto comprobados, validación parcial |
| 019 | 27 | Diseño adaptable — móviles, tabletas y orientación | Diseño adaptable y texto ampliado comprobados en emulador |
| 020 | 27 | Accesibilidad — TalkBack, VoiceOver, contraste, áreas táctiles y texto | Servicio TalkBack, árbol Android y contrastes comprobados, validación parcial |
| 021 | 25 | Motor cartográfico — MapLibre, configuración, renderizado y arquitectura | PRUEBAS Y EMULADOR · transición MBTiles e iOS pendientes |
| 022 | 25 | Diseño visual — atlas, colores, texturas, estilos y acabados | VERIFICADO EN EMULADOR · relieve real |
| 023 | 25 | Representación mundial — continentes, países, océanos, islas y entidades especiales | VERIFICADO EN EMULADOR · atlas básico y en línea |
| 024 | 25 | Fronteras — oficiales, administrativas y zonas de exploración | PRUEBAS Y EMULADOR · estilo, geometría y filtro |
| 025 | 25 | Etiquetas — nombres geográficos | PRUEBAS Y EMULADOR · escalas y recursos locales |
| 026 | 25 | Cámara — posición, movimiento, orientación, recuperación y encuadre | PRUEBAS Y EMULADOR · cámara durante filtros, gestos y recuperación |
| 027 | 25 | Zoom y niveles de detalle — límites, transiciones e información | PRUEBAS Y EMULADOR · rango y carga por escala |
| 028 | 25 | Controles — brújula, escala, zoom, localización y botones | PARCIAL · falta validar la ubicación en teléfonos |
| 029 | 25 | Modos de cámara — libre, seguimiento y orientación | PARCIAL · rumbo mediante datos de prueba |
| 030 | 25 | Modos visuales — exploración, superficie física y territorios | VERIFICADO EN EMULADOR · tres modos |
| 031 | 25 | Capas y filtros — capitales, fronteras, lugares, marcadores y superficie | PARCIAL · filtros y geometría comprobados con muestras seleccionadas |
| 032 | 25 | Opciones — configuración, leyenda y preferencias | PRUEBAS Y EMULADOR · leyenda, opciones y preferencias |
| 033 | 25 | Pantalla completa — entrada, salida, adaptación y controles | VERIFICADO EN EMULADOR · entrada, controles y salida |
| 034 | 25 | Panel inferior — estado, superficie, acciones, expansión y resumen | PARCIAL · panel y ficha auditados, GPS físico pendiente |
| 035 | 25 | Marcadores — creación, edición, categorías, búsqueda, eliminación y persistencia | VERIFICADO EN EMULADOR Y SQLITE · creación, edición, consulta y borrado |
| 036 | 23 | Sistema de niebla — generación, apariencia, opacidad y zonas desconocidas | VERIFICADO MEDIANTE PRUEBAS |
| 037 | 23 | Revelación — física, premios, bordes y actualización | VERIFICADO MEDIANTE PRUEBAS |
| 038 | 23 | H3 — celdas, resoluciones, geometrías, superficies y agrupaciones | VERIFICADO MEDIANTE PRUEBAS |
| 039 | 23 | Radio de exploración — 40 m, cobertura, precisión y contabilización | VERIFICADO MEDIANTE PRUEBAS |
| 040 | 23 | Motor matemático — distancias, coordenadas, interpolación, rumbo, polos y antimeridiano | VERIFICADO MEDIANTE PRUEBAS |
| 041 | 23 | Validación GPS — precisión, velocidad, altitud, ruido y posiciones inválidas | VERIFICADO MEDIANTE PRUEBAS |
| 042 | 23 | Reconstrucción — continuidad, interpolación, puntos intermedios y pérdida de señal | VERIFICADO MEDIANTE PRUEBAS |
| 043 | 23 | Exploración automática — inicio, perfiles, inactividad y recuperación | VERIFICADO MEDIANTE PRUEBAS |
| 044 | 23 | Segundo plano — permisos, pantalla bloqueada, batería y restricciones | VERIFICADO MEDIANTE PRUEBAS |
| 045 | 23 | Procesamiento persistente — cola, transacciones, errores, recuperación y pendientes | VERIFICADO MEDIANTE PRUEBAS |
| 046 | 24 | Jerarquía geográfica — continentes, países, regiones, provincias, municipios y localidades | VERIFICADO MEDIANTE PRUEBAS |
| 047 | 24 | División escalable — superficie, número de zonas y equilibrio | VERIFICADO MEDIANTE PRUEBAS |
| 048 | 24 | Modelo territorial — IDs, nombres, áreas, coordenadas, fuentes y relaciones | VERIFICADO MEDIANTE PRUEBAS |
| 049 | 24 | Identificación — consultas espaciales, polígonos, pertenencia, ambigüedades y disputas | VERIFICADO MEDIANTE PRUEBAS |
| 050 | 24 | Estados y progreso — desconocido, explorando, desbloqueado, presencia y porcentajes | VERIFICADO EN EMULADOR |
| 051 | 24 | Aventurero — lugares, diversidad, requisitos y validación | VERIFICADO MEDIANTE PRUEBAS |
| 052 | 24 | Explorador — distancia nueva, referencias y requisitos | VERIFICADO MEDIANTE PRUEBAS |
| 053 | 24 | Viajero — distancia, superficie y dificultad | VERIFICADO MEDIANTE PRUEBAS |
| 054 | 24 | Desbloqueo nacional — dos tercios más capital o todas las zonas y excepciones | VERIFICADO MEDIANTE PRUEBAS |
| 055 | 24 | Distancias únicas y recompensas — duplicados, evidencia y registro | VERIFICADO MEDIANTE PRUEBAS |
| 056 | 28 | Directorio territorial — búsqueda, listado, clasificación, filtros e historial | Directorio mundial y jerarquía probados con SQLite, validación parcial |
| 057 | 28 | Ficha territorial — información, objetivos, requisitos, recompensas y mapa | Objetivos y contornos comprobados en pruebas, validación parcial |
| 058 | 24 | Catálogo de lugares — capitales, monumentos, categorías, iconos y calidad | PARCIAL · catálogo validado y cobertura desigual |
| 059 | 24 | Motor de visitas — evidencia, proximidad, confirmación, persistencia y errores | VERIFICADO EN EMULADOR |
| 060 | 28 | Pantalla de lugares — filtros, distancias, categorías, estados y ficha | Filtros de visita y cobertura de catálogo probados con SQLite, validación parcial |
| 061 | 28 | Buscador general — territorios, lugares, marcadores y resultados | Relevancia, nombres y cancelación probados, validación parcial |
| 062 | 28 | Recomendaciones — cercanía, próximos territorios, región y utilidad | Radio, vigencia de ubicación y selección comprobados en pruebas, validación parcial |
| 063 | 29 | Pasaporte — portada, identidad, estadísticas, fechas y estructura | Portada y fechas verificadas en pruebas, validación parcial |
| 064 | 29 | Sellos — obtención, diseño, categorías, ordenación, detalles e historial | Identidad, fechas y filtros comprobados, validación parcial |
| 065 | 29 | Colecciones — tipologías, elementos, progreso, navegación y coleccionismo | Conjuntos y cobertura comprobados con los catálogos reales, validación parcial |
| 066 | 29 | Progreso — distribución, información, indicadores y accesos | Vista de progreso y calendario comprobados en Android, validación parcial |
| 067 | 29 | Estadísticas — superficies, distancias, actividad, gráficos y periodos | Consultas medidas y periodos probados, validación parcial |
| 068 | 29 | XP — fórmulas, acumulación, equilibrio y esfuerzo | Fórmula, valores inválidos y escala comprobados mediante pruebas y análisis |
| 069 | 29 | Rangos — 10 rangos, requisitos, progresión, dificultad y máximo | Diez umbrales y continuación comprobados mediante pruebas |
| 070 | 29 | Logros — 52 logros, categorías, requisitos, obtención y persistencia | Auditoría individual y persistencia comprobadas, validación parcial |
| 071 | 29 | Pantalla de logros — diseño, destacados, filtros, animaciones y claridad | Vista instalada comprobada, pendientes pruebas hápticas y físicas |
| 072 | 29 | Objetivos personales — diarios, semanales, mensuales, edición y seguimiento | Conversión, validación SQLite y periodos comprobados, validación parcial |
| 073 | 30 | Motor de expediciones — creación, inicio, pausa, reanudación, finalización y recuperación | Implementado, pendiente de verificación física |
| 074 | 30 | Datos de expedición — distancias, duración, puntos, superficie y descubrimientos | Completado y verificado en SQLite y Jest |
| 075 | 30 | Resumen — recorrido, estadísticas, recompensas, hallazgos y acciones | Completado y verificado en Android y Jest |
| 076 | 30 | Diario — listado, tarjetas, filtros, países y paginación | Completado y verificado en Android y Jest |
| 077 | 30 | Ficha de expedición — información, recorrido, nombre, notas y eliminación | Completado y verificado en Android y Jest |
| 078 | 30 | Fotografías — selección, almacenamiento, límites, visualización y eliminación | Parcial. Selección de la galería y HEIC pendientes en dispositivos |
| 079 | 30 | Historial cartográfico — fechas, periodos, comparación y acumulación | Completado y verificado en Android y SQLite |
| 080 | 30 | Exportación y compartición — postales, imágenes, GPX, GeoJSON, privacidad y compatibilidad | Implementado, pendiente de verificación nativa en iOS |
| 081 | 31 | Configuración general — menú, categorías, navegación, organización y claridad | Verificado en Android, pendiente en iPhone |
| 082 | 31 | Configuración de exploración — perfiles, precisión, permisos, seguimiento y diagnóstico | Implementado, pendiente de verificación física |
| 083 | 31 | Preferencias — idiomas, unidades, movimiento reducido, háptica y mapa | Verificado en automatización, háptica física pendiente |
| 084 | 31 | Notificaciones — descubrimientos, desbloqueos, avisos GPS, permisos y frecuencia | Verificado en automatización, entrega física pendiente |
| 085 | 31 | Mapas offline — descarga, selección, estimación, pausa, reanudación y eliminación | Verificado en Android, pendiente en iPhone |
| 086 | 31 | Catálogos geográficos offline — instalación, descarga, validación y actualización | Verificados manifiestos, cancelación y descarga nativa |
| 087 | 31 | Catálogos de lugares offline — capitales, lugares, paquetes y reprocesamiento | Verificado en SQLite, pendiente ruta física con catálogo nuevo |
| 088 | 31 | Almacenamiento y caché — espacio, temporales, fotos y limpieza | Verificado en SQLite y Android según el informe |
| 089 | 31 | Copias — exportar, importar, programación y restauración; auditoría criptográfica aplazada | Transferencia Android→Android verificada, iPhone pendiente |
| 090 | 31 | Privacidad y control — eliminación, reinicio, permisos e información; auditoría específica de seguridad aplazada | Verificado con datos sintéticos, controles de iOS pendientes |
| 091 | 22 | Arquitectura — estructura, tecnologías, dependencias, módulos, estado y mantenibilidad | VERIFICADO MEDIANTE PRUEBAS |
| 092 | 22 | Base de datos — SQLite, tablas, índices, transacciones, migraciones, relaciones e integridad | VERIFICADO EN EMULADOR |
| 093 | 24 | Generadores y fuentes geográficas — Python, división, lugares, licencias y calidad | VERIFICADO MEDIANTE PRUEBAS |
| 094 | 22 | Calidad de código — duplicidades, obsolescencia, funciones sin uso, documentación y deuda | VERIFICADO MEDIANTE PRUEBAS |
| 095 | 22 | Rendimiento — RAM, CPU, batería, carga, geometrías, caché y grandes volúmenes | VERIFICADO MEDIANTE PRUEBAS |
| 096 | Aplazado | Seguridad — auditoría de vulnerabilidades, cifrado, manipulación del progreso, dependencias y protección | Aplazado |
| 097 | 22 | Pruebas y simulaciones — Jest, TypeScript, ESLint, herramientas, Android y casos límite | VERIFICADO EN EMULADOR |
| 098 | 32 | Compilación y distribución — Android, iOS, Expo, EAS, versionado, instalaciones y publicación | APK y AAB verificados en laboratorio, actualización Android validada y bundle iOS listo. IPA y pruebas físicas pendientes |
| 099 | 32 | Producto comercial — beta, encuestas, retención, monetización y evaluación social | Plan de beta y materiales preparados. Pruebas personales y cohorte externa pendientes |
| 100 | 33 | Auditoría integral — todos los bloques, UI/UX, lógica, estabilidad y preparación | Pendiente |

## Registro de cambios y evidencia

- Fase 22, cambio remoto `4cf178d8ee46353cd41b9f7c27c2387d878f0cf1`: instantánea de lectura del progreso y consolidación de métricas diarias; dos casos Jest añadidos. No cambia el esquema.
- Comprobación externa aislada en SQLite: agregaciones equivalentes con tabla vacía y 10.000 filas sintéticas; EXPLAIN QUERY PLAN pasa de cuatro accesos a daily_exploration a un escaneo. No equivale a ejecutar Jest, Expo ni medir el teléfono.
- Concepto propuesto en fase 21: mapa personal de toda la vida; exploración territorial como propuesta secundaria; público objetivo y monetización aún por validar.
- En cada fase, ampliar los subapartados con archivos, problemas, acción, entorno (GitHub o VSC), prueba y resultado. Conservar los identificadores. Mantener aparte los bloqueos físicos y externos.

- Fase 23: revisión remota de GPS, cadencia, cola, geometría y niebla. Se prioriza la observación utilizable de mayor precisión entre duplicados del mismo lote y se rechazan fechas nativas no enteras, negativas o no finitas. Dos pruebas de regresión añadidas; ejecución Jest y validación física pendientes. No se modifican los umbrales de GPS, radio, permisos ni esquema SQLite. La deduplicación entre lotes y la detección de vuelos requieren revisión adicional. La cadencia nativa sigue adaptándose desde primer plano; medir batería con pantalla bloqueada y no asumir adaptación continua.

- Fase 24: se alinean los umbrales base de distancia y la versión de reglas de los metadatos generados en Python con el motor móvil (incluido el grupo Cork y district/comarca). Se rechazan coordenadas, fechas y duraciones de visita inválidas. Se añaden pruebas Python y Jest. No se regeneran los catálogos binarios ni se alteran los requisitos del motor móvil, los premios o los datos personales. Validar y regenerar de forma controlada desde VSC; comprobar el contrato de versiones y hashes antes de distribuir.

- Fase 25: la revisión remota conserva el océano generalizado del atlas básico por encima de la niebla a todos los zooms y valida las entradas de rumbo y precisión. La comprobación de la fase abarca el orden de capas y el comportamiento en MapLibre.

## Evidencia local de los ocho bloques

| Bloque | Archivos y subapartados | Hallazgo, acción y comprobación | Límite |
| --- | --- | --- | --- |
| 001 | `ExploreScreen`, `PassportScreen`, `JournalScreen`, logros y objetivos | El atlas personal conecta huellas, pasaporte y recuerdos. Se clasificaron funciones y se mantuvieron las opciones útiles y los enlaces existentes. | Pendiente corroborar qué valor percibe el público. |
| 002 | Guías y protocolo de fase 21, `DiscoverScreen`, `discoverAtlas` | Se revisó el uso habitual sin viajes, con red y sin ella, y se documentó cómo influye el catálogo en los objetivos locales. | Faltan cohortes, batería real y observaciones de rutas repetidas. |
| 003 | Onboarding, permisos, Descubrir, pasaporte e historial | Una sola recarga al enfocar Descubrir. Búsqueda cancelable entre lotes y diferenciación de huella, visita y premio. Jest conserva los casos de búsqueda, visitas e historial. | Comprensión y motivación pendientes de observar en beta. |
| 091 | `app/`, `src/`, `tools/`, `scripts/` y `tests/` | Mapa de dependencias con 182 módulos y 796 aristas sin ciclos detectados. Conserva los contextos existentes. Pruebas de cola cubren solapamiento, cambio de base y errores. | Recuento de renders del contexto amplio pendiente de perfil de React. |
| 092 | `transaction.ts`, `database.ts`, `explorationRepository.ts`, `achievements.ts`, `atlasRepository.ts` y repositorios de historial | GitHub aportó `readSnapshot` y consolidación diaria. Localmente se ajustaron filtros y miniaturas. Las pruebas cubren WAL, commit, rollback, igualdad de métricas y muestreo. El APK final conservó 16 tablas de la base sintética y el esquema 13. | El escritor y el lector de la prueba de concurrencia usan SQLite de Node. |
| 094 | `ExplorationProvider`, `useAtlasQuery`, `useAtlasBrief`, `discoverAtlas`, dependencias y config | Se corrigieron carreras y trabajo sobrante. TypeScript, ESLint y Expo comprueban los contratos y versiones. Se preservan rutas y plugins implicados. | El coste de nuevas abstracciones se evaluará con datos del perfil antes de dividir el proveedor. |
| 095 | Miniaturas, resumen, progresos, bancos de niebla y copias | La miniatura devuelve la misma muestra y evita ordenar toda la ruta. Se midió con hasta un millón de puntos. El agregado usa un escaneo y la mejora temporal no es uniforme. Se revisó el arranque y el trabajo de segundo plano. | CPU, memoria y batería en teléfonos modestos pendientes. |
| 097 | `persistence.test.ts`, `unlockIntegration.test.ts`, `progressRefresh.test.ts`, pruebas Python y scripts QA | 189 pruebas Jest y 17 de Python superadas. Se conservan los dos casos de GitHub. Android registró puntos inyectados con bloqueo, exportó una copia cifrada y el APK final volvió de cancelar el selector sin error. | Quedan pendientes las pruebas físicas de GPS y batería y la ejecución nativa en iOS. |

[Informe de fase 22 y evidencias](FASE_22_ARQUITECTURA_Y_OPTIMIZACION.md)

## Evidencia local de los diez bloques GPS y niebla

| Bloque | Archivos y subapartados | Cambio y prueba | Límite |
| --- | --- | --- | --- |
| 036 | `useFog.ts`, `fogTiles.ts`, `FogLayers.tsx` | La revisión se confirma al publicar. La máscara sigue siendo opaca y la carga visual se suspende fuera de la vista. Se inspeccionó la huella a escala de calle y su recuperación tras volver a la app en Android. | Fluidez y transiciones en teléfonos físicos pendientes. |
| 037 | `ExplorationMap.tsx`, `viewport.ts`, geometría territorial y pruebas de desbloqueo | Cálculo incremental por subtesela y límite para el fundido. En Android se corrigió el recorte de premios heredado al girar la pantalla y se comprobó la separación entre huella, premio y niebla. | Prueba física de aspecto y recorrido pendiente. |
| 038 | `footprint.ts`, `cellVisits.ts`, pruebas de cobertura | FIFO y LRU dieron los mismos aciertos y expulsiones con entradas iguales. Se midieron las operaciones individuales en Node. Se mantienen H3 13, legado 11 y el límite 1.024. | Tiempos y memoria retenida de Hermes pendientes. |
| 039 | `config.ts`, `engine.ts`, `fogCells.ts` | Se mantienen 40 m. Se comparó el disco y las áreas H3 en siete centros con cobertura de 79,6–85,7 % del disco ideal. | La superficie contada depende de posición y forma recorrida. |
| 040 | `sphere.ts`, `geo.ts`, `exploration.test.ts` | Distancias de 0 a 350 m verificadas cerca de polos y antimeridiano. PROJ y WGS84 dieron hasta 0,2233 m de diferencia para 40 m en la muestra. | Proyección y error GPS siguen siendo independientes. |
| 041 | `fixes.ts`, `trackingPolicy.ts`, `tracking.test.ts` | GitHub corrigió duplicados del lote y fechas. Se añadió el adaptador de iOS, reposo con retraso moderado, deriva lenta anclada y revisión de vuelos. | Inferencia de actividad y pruebas de vuelo físico pendientes. |
| 042 | `engine.ts`, `territory.ts`, diario y exportación | Se conservan límites de interpolación. Hay regresiones de huecos entre tramos, ruido y cobertura incremental a 150 y 350 m. | La recta geodésica entre dos muestras no revela su trazado exacto. |
| 043 | `gpsInbox.ts`, `captureService.ts`, `landmarkVisits.ts` | Espera movimiento corroborado y evita crear viajes en reposo desde el primer punto. Continúa la evidencia de permanencia sin prolongar el viaje. En Android emulado esperó en reposo y abrió la expedición offline con pantalla apagada. | Salidas lentas y consumo cotidiano en teléfonos. |
| 044 | `backgroundTask.ts`, `tracking.ts`, `status.ts`, configuración nativa | Se conserva un controlador y los perfiles y se ajustó la caducidad del estado. Se comprobaron ocho casos en emulador Android y se exportó Hermes para iOS. | Batería y continuidad en teléfonos pendientes. |
| 045 | Cola GPS y pruebas SQLite | Duplicados pendientes, cursor irreversible, aislamiento real/simulación y ensayo con un millón de entradas. | Medición de escritura y memoria en móvil pendiente. |

[Informe de fase 23, bancos de pruebas y protocolo físico](FASE_23_GPS_NIEBLA_Y_EXPLORACION.md)

## Evidencia local de los trece bloques geográficos

| Bloque | Archivos y comprobación | Resultado y límite |
| --- | --- | --- |
| 046 | `prepare.py`, `zones.py`, paquetes IRL y ESP. | Se conservaron las divisiones oficiales y el grupo Cork. Belfast queda en GBR. Los tipos administrativos y de juego varían por país. |
| 047 | `zones.py`, casos compartidos y geometría publicada. | Se comprobaron los umbrales de superficie. Hay 1.189 zonas de 1.248 objetivo. En 19 unidades sigue faltando detalle para alcanzar el número previsto. |
| 048 | `geography/model.ts`, fichas, premios y pasaporte. | Renombres transitivos probados. Los candidatos conservan identificadores y geometría. Las bifurcaciones conservan la identidad histórica. |
| 049 | `locate.ts`, `spatial.ts`, `catalog.ts`, pruebas de frontera. | Invalidación al cambiar paquetes, antimeridiano y enclaves. La consulta de banda en Irlanda bajó de 4,928 a 2,618 ms en SQLite. El límite de resolución costero sigue dependiendo de la fuente. |
| 050 | `unlocks.ts`, `transaction.ts`, ficha territorial. | Instantánea comprobada con escritura concurrente. Se abrió la ficha de Cork con el premio existente en Android. |
| 051 | `rules.ts`, `unlock/catalog.ts`, objetivos IRL y ESP. | Se probaron requisitos de Cork y diversidad catalana. En 880 zonas falta algún objetivo para habilitar Aventurero. |
| 052 | `config/rules.json`, `zones.py`, `unlock/catalog.ts`. | Se validó la corrección remota con distancias y referencias compartidas entre Python y TypeScript. Hay 71 zonas sin referencia válida para esta vía. |
| 053 | `rules.ts`, `distance.ts`, requisitos por área. | Umbrales y topes de microestados comprobados. La viabilidad de las rutas en teléfonos y caminos reales queda por medir. |
| 054 | `unlocks.ts`, evaluación nacional y pruebas de Irlanda. | Se probaron dos tercios con capital, todas las zonas, una sola zona y cero zonas. El premio superior mantiene separados los objetivos propios. |
| 055 | `database/unlockDistance.ts`, `unlock/distance.ts`. | Inserción agrupada, deduplicación y atribución comprobadas. Lectura indexada mediana de 0,196 ms con un millón de líneas sintéticas dispersas. |
| 058 | `coverage.py`, manifiestos y validador de lugares. | Se comprobaron 259 archivos y 12.498 fichas con condiciones de descubrimiento. Queda ampliar la cobertura demostrable y revisar el acceso a candidatos. |
| 059 | `visit.ts`, `landmarkVisits.ts`, pruebas de permanencia y reprocesamiento. | La corrección remota rechaza entradas inválidas. En Android se recuperaron evidencias anteriores y se conservó el aviso único. Queda medir el GPS físico. |
| 093 | Generadores, fuentes fijadas y validadores. | Se verificaron 20 fuentes locales, el catálogo actual y cuatro archivos candidatos. Los recursos distribuidos siguen en su versión anterior. |

[Informe de fase 24, inventario y pruebas](FASE_24_GEOGRAFIA_Y_DESBLOQUEOS.md)

## Evidencia local de los quince bloques cartográficos

| Bloque | Archivos y subapartados | Revisión, corrección y alcance |
| --- | --- | --- |
| 021 | `ExplorationMap.tsx`, `AtlasReferenceLayers.tsx`, `atlasStyle.ts`, `regionDownloads.ts`. | Se conservaron MapLibre 11.5.1 y sus fuentes. La capa de presentación quedó separada del estilo base. El selector regional conserva la cobertura válida. Las pruebas de MBTiles comprueban estilo y selección, y las pruebas nativas se registran en el informe. |
| 022 | `atlasDetail.ts`, `atlasLabels.ts`, `atlasPalette.ts`, recursos originales. | Se ajustó la tinta de las carreteras y el relieve, se mantuvo el papel y se comprobó el sombreado real de los Alpes en Android. Las curvas de nivel quedan pendientes de una fuente mantenible y del preprocesamiento por escala. |
| 023 | `atlasStyle.ts`, `WorldLabels.tsx`, `ExplorationOverview.tsx`. | La corrección remota del océano se conserva en todos los zooms del atlas básico. Se amplió la visibilidad del océano vectorial. Hay capturas de mapa mundial y línea de costa a varias escalas, con resolución distinta según la fuente. |
| 024 | `atlasStyle.ts`, `atlasContours.ts`, `territoryGeometry.ts`, `unlockGeometry.ts`. | Se separaron trazos de fronteras oficiales, disputadas y de juego. Cambiar el filtro ya se limita a capas. Las pruebas de geometría conservan los límites de adjudicación. |
| 025 | `atlasLabels.ts`, `atlasWorld.ts`, `WorldLabels.tsx`. | Rótulos locales con tinta original y tramos de escala. Los nombres vectoriales por idioma usan colisión nativa. Se retiró el ajuste `icon-padding` que provocaba un cierre en Android. Los topónimos detallados dependen de glyphs y teselas en línea. |
| 026 | `ExplorationMap.tsx`, `viewport.ts`. | La cámara libre deja de autocentrarse tras interacción manual. El guardado se limita a vistas asentadas. Se probaron normalización, antimeridiano y transición de filtros. |
| 027 | `viewport.ts`, `atlasDetail.ts`, `useFog.ts`, `fogCells.ts`. | Se conservó el rango 0–20. La lectura de 240 huellas visibles en un historial de un millón bajó de 7.098,839 a 1,196 ms en el banco SQLite alternado. |
| 028 | `AtlasHud.tsx`, `positionOverlay.ts`. | Se verificó la validación remota y se extendió al punto mostrado. La escala evita entradas inválidas y conserva su formato. Las pruebas de orientación y controles físicos se distinguen en el informe. |
| 029 | `ExplorationMap.tsx`, `positionOverlay.ts`. | Libre, seguimiento y rumbo utilizan flujos distintos. La detección de rumbo se probó con reposo, desplazamientos válidos, lecturas antiguas, saltos y antimeridiano. Falta marcha real en teléfonos. |
| 030 | `mapPreferences.ts`, `useTerritoryFog.ts`, `FogLayers.tsx`. | Una composición de premio exige la geometría física y el recorte de la vista actual. Recorrido real mantiene activas las huellas. Las pruebas de recorte y las capturas distinguen superficie física y premios. |
| 031 | `AtlasOptions.tsx`, `LandmarkLayer.tsx`, `ExplorationMap.tsx`. | Se redujeron consultas cuando la capa está oculta y se descartaron vistas antiguas. Los filtros siguen separados de SQLite del progreso. |
| 032 | `AtlasOptions.tsx`, `mapPreferences.ts`, `offlineRegion.ts`. | Leyenda plegable, acciones y filtros según contexto. Las pruebas cubren preferencias antiguas, datos inválidos y elección de cobertura. |
| 033 | `AtlasHud.tsx`, `ExploreScreen.tsx`. | Se mantuvieron controles y atribuciones al abrir pantalla completa. El botón Atrás cierra el modo en Android. Queda comprobar los márgenes de iPhone en ejecución. |
| 034 | `TerritorySheet.tsx`, `CountryPlate.tsx`, panel de expedición. | Se distinguen selección y ubicación GPS. Las métricas se leen desde las reglas originales y las superficies conservan su significado. |
| 035 | `MarkerBook.tsx`, `atlasRepository.ts`, `ExplorationMap.tsx`. | Consulta por área, grupos nativos, libro virtualizado y lectura por identificador. En Android se creó, buscó, editó y borró un marcador. Las pruebas SQLite cubren aislamiento de simulación y consulta a ambos lados de 180°. |

[Informe de fase 25, capturas, rendimiento y límites](FASE_25_MOTOR_CARTOGRAFICO.md)

- Fase 26, cambio remoto `1ac72e83`: normalización del porcentaje visual, valor accesible ausente cuando el dato se desconoce, estado checked para radios y precedencia del evento de movimiento sobre la lectura inicial. La revisión local añade cobertura de la carrera y documenta sus resultados.

## Evidencia local de los siete bloques de identidad visual

| Bloque | Archivos y subapartados | Cambios, pruebas y límites |
| --- | --- | --- |
| 004 | `ui.tsx`, bienvenida, resumen, iconos en `assets` y configuración Android | Firma común en claro y oscuro, marca de arranque alineada con el splash y margen en la variante monocroma. El icono iOS se conserva para comprobación nativa en un iPhone. |
| 005 | `theme.ts`, estilos de diálogo y `interface.test.ts` | Colores de foco, pulsación, deshabilitado, error, información y pausa. Se amplían las pruebas de texto y gráficos. La distinción entre revelado y huella física sigue en el estilo cartográfico. |
| 006 | `theme.ts`, `Editorial.tsx`, `TerritoryRecord.tsx` | Escala compartida y filas que adaptan su composición al texto ampliado. Se conserva la fuente local de plataforma. Queda validar la apariencia iOS. |
| 007 | `FieldIcon.tsx`, `AtlasStamp`, `IconButton` y selectores | Pictogramas originales con nombre accesible en controles, señal de selección y sellos con forma diferenciada. La evaluación del orden de lectura completo sigue abierta. |
| 008 | `Panel`, `PaperGrain` y catálogo | Grano selectivo y reglas de espaciado y bordes reutilizadas. Se contabilizan montajes evitados y se mantienen las medidas del emulador separadas de las de teléfono. |
| 009 | `AtlasFields.tsx`, `AreaChart.tsx`, `chartPeriods.ts` y formularios | Se conserva la corrección remota del progreso y se añade foco de campo, estado de espera y diferenciación entre cero, ausencia de dato y carga. Los escenarios visuales y automatizados se detallan en el informe. |
| 010 | `FieldFeedback.tsx`, `reducedMotionPreference.ts` y `useReducedMotion.ts` | Se prueba la carrera remota y la suscripción única. Se retira el fundido duplicado y se conserva la háptica opcional. Los pulsos físicos y VoiceOver quedan pendientes. |

[Informe de fase 26, capturas, rendimiento y límites](FASE_26_IDENTIDAD_VISUAL_Y_DISENO.md) · [Sistema de diseño](SISTEMA_DE_DISENO.md)

- Fase 27, cambio remoto `8b3b836`. Incorpora captura de errores síncronos y asíncronos, recuperación de consultas y bloqueo de acciones de bienvenida y expedición mientras hay una operación pendiente. La integración conserva la suspensión de consultas de la fase 22.

## Evidencia local de los diez bloques de navegación

| Bloque | Archivos y subapartados | Cambio y evidencia | Límite |
| --- | --- | --- | --- |
| 011 | `app/_layout.tsx`, `ExplorationProvider`, `Startup` | Arranque en frío medido, reintento serializado y mantenimiento diferido. | Almacenamiento agotado e inicio nativo iOS. |
| 012 | `WelcomeScreen`, `experience.ts`, preferencias SQLite | Bloqueo remoto aplicado a todos los controles de la transición, cuatro pasos y vuelta con Atrás. Se comprobó omitir y reabrir. | Validación de comprensión con usuarios nuevos. |
| 013 | `ExploreScreen`, `useAtlasBrief`, `preferences.ts`, `localBackup.ts` | Primera huella en SQLite con el proveedor GPS del emulador, una sola expedición y conservación al revocar el permiso. Se comprobó el resumen desde el último acceso. | Ruta a pie, suspensión física y mediciones de GPS. |
| 014 | `app/(field)/_layout.tsx`, `DiscoverScreen`, `StatsScreen`, `PassportScreen` | Se mantienen cuatro destinos. Suspensión de consultas ocultas y búsqueda conservada al cambiar de pestaña. | Fluidez y lector de pantalla en teléfonos. |
| 015 | `routeParams.ts`, `+not-found.tsx`, fichas, diario e historial | Se comprueba volver desde el mapa a la ficha e informar de un viaje inexistente. | Gestos nativos de iOS. |
| 016 | `Page`, `FieldHeader`, inventario de pantallas | Se conserva la jerarquía de atlas y se facilita cerrar el teclado al desplazar. | Inspección en tamaños reales de iPhone. |
| 017 | `Action`, bienvenida, mapa, diario e historial | Bloqueo de acciones ocupadas, estados de selección y guardado de una nota en la base de prueba. | Gestos y confirmaciones menos frecuentes de todo el inventario. |
| 018 | `useAtlasQuery`, `Startup`, `tests/atlasQuery.test.ts` | Se integró la captura remota de errores. Pruebas React verifican reintento, caché de vista, consultas suspendidas y respuestas tardías. | Error de almacenamiento lleno en dispositivo. |
| 019 | Bienvenida, mapa, historial y contenedores comunes | Áreas seguras y anchura efectiva de texto tienen tratamientos compartidos. Capturas Android al 100, 125, 150 y 200 %. | Tablet e iPhone físicos. |
| 020 | `AtlasChoices`, `ReadState`, `useReducedMotion` y traducciones | TalkBack conectado, estados de radio expuestos en Android, títulos y acciones accesibles con contraste unitario. | Recorrido audible completo, VoiceOver y estímulos hápticos reales. |

[Informe de fase 27, inventario, capturas y rendimiento](FASE_27_NAVEGACION_Y_EXPERIENCIA.md)

Fase 28, cambio remoto `7954be7`. Descubrir elige la posición reciente y separa simulación de ubicación real. La búsqueda comprueba si el término sigue vigente antes de abrir otro lote de catálogos y el directorio retira los resultados de términos anteriores durante el debounce.

## Evidencia local de los cinco bloques de fase 28

| Bloque | Archivos y subapartados | Hallazgo, acción y comprobación | Límite |
| --- | --- | --- | --- |
| 056 | `TerritoriesScreen`, `geography/catalog`, `discoveryLedger` | El límite inicial de 24 se sustituye por el índice virtualizado de 258 países y entidades. Se comprueba paginación, continente de la fuente y relaciones administrativas de Cork y Cataluña. Los bancos llegan a 10.000 divisiones. | Cobertura y subniveles según cada catálogo. |
| 057 | `TerritoryRecord`, `TerritoryObjectives`, `ExplorationMap`, `unlockGeometry` | Se distinguen superficie total, huella y recompensa. Las fichas conservan los objetivos de fase 24, añaden referencias y se encuadran por límites. La prueba de geometría incluye cruce del antimeridiano. | La medición física conserva la aproximación por celdas y las fronteras de las fuentes. |
| 060 | `LandmarksScreen`, `landmarks/catalog`, `landmarkVisits` | País, territorio, categorías y estados se conectan a los paquetes y las visitas. Los filtros de estado se aplican antes del límite de cada página. Visita guardada consultable cuando falta la ficha. | El detalle informativo depende del paquete y la visita requiere validación GPS. |
| 061 | `discoverAtlas`, `catalogNames`, `DiscoverScreen`, `tests/discovery.test.ts` | Debounce, base personal aislada, prioridad de coincidencias y catálogo Unicode. Una cancelación al primer lote evitó abrir otros 27 paquetes en el banco. Comparación de hasta 100.000 lugares. | Alias y nombres alternativos sujetos a las fuentes. |
| 062 | `useDiscoveryLocation`, `discoveryPosition`, `discoverAtlas`, `utils/geo` | Solo posiciones recientes válidas para cercanía. Viajes anteriores y objetivos locales tienen encabezados propios. Se comprueban distancia, exclusión de visitas previas y conservación de objetivos propios en territorios heredados. | Utilidad percibida y comportamiento de ubicación en trayectos físicos pendientes. |

[Informe de fase 28, capturas, rendimiento y resultados](FASE_28_DESCUBRIR_TERRITORIOS_Y_LUGARES.md)

Fase 29, cambio remoto `ab4f998`. Los objetivos convierten las unidades de edición y el cálculo de experiencia descarta superficies no finitas.

## Evidencia local de los diez bloques de fase 29

| Bloque | Archivos y subapartados | Hallazgo, ajuste y evidencia | Límite |
| --- | --- | --- | --- |
| 063 | `PassportScreen`, `discoveryLedger`, `passport` | Portada desde datos confirmados y primeras fechas comprobadas contra SQLite. Hay capturas Android de un pasaporte vacío y con huellas. | Medición de desplazamiento de miles de filas en teléfonos. |
| 064 | `discoveryLedger`, `PassportScreen`, `landmarkVisits` | Fechas conservadas al reconciliar identidades y fichas con tipos y evidencias separados. El resumen agregado coincide con el pasaporte en pruebas. | Retorno y lectura nativa con VoiceOver. |
| 065 | `passportCollections`, `landmarks/catalog`, `PassportCollections` | Conjuntos de paquete, coberturas parciales y registros abiertos. Pruebas con el catálogo de Cataluña y capitales europeas. | Alcance de cada paquete y futura ampliación de catálogos. |
| 066 | `StatsScreen`, `gamification` | Se mantienen los tres accesos secundarios de fase 27. La jerarquía prioriza la huella y dos distancias distintas. | Medición visual con teléfonos de varios tamaños. |
| 067 | `progressReadSql`, `useProgressDate`, `chartPeriods`, `atlasRepository` | Se agregan sellos en SQLite, se evita leer un millón de celdas para conocer cobertura y se verifican los intervalos. Datos sintéticos medidos y gráficos del APK registrados. | Cambios de zona horaria en un viaje real y memoria de las vistas grandes. |
| 068 | `services/achievements`, `StatsScreen` | Integrado y probado el valor defensivo remoto. Cero confirmado y superficie desconocida tienen presentación distinta. | Comparación de perfiles reales a largo plazo. |
| 069 | `services/achievements`, `StatsScreen` | Diez umbrales y progreso dentro de cada tramo probados. Documentados los escenarios geométricos peatonales y de viaje. | La dificultad estimada requiere observación con una base de usuarios. |
| 070 | `database/achievements`, `services/achievements`, `tests/gamification.test.ts` | Las 52 claves constan en la auditoría. La evaluación guarda cada premio una vez y omite la consulta de estadísticas cuando todos están obtenidos. | Relevancia de los hitos técnicos para usuarios nuevos. |
| 071 | `AchievementsScreen`, `useReducedMotion` | Estados de obtención, progreso válido y destacados conectados a datos locales. Animación condicionada por entrada nueva, movimiento reducido y transporte. | Verificación física de háptica y de un lote de logros al retomar la app. |
| 072 | `PersonalGoals`, `goals`, `format`, `atlasRepository` | Guardado base SI, separación por periodo, edición imperial y validación de SQLite. La conversión remota conserva las propuestas. | Prueba continua durante el cambio de día en teléfono. |

[Informe, capturas y resultados](FASE_29_PASAPORTE_Y_GAMIFICACION.md) · [Auditoría de gamificación](SISTEMA_DE_GAMIFICACION.md)

## Evidencia local de la fase 30

El merge `49ba8a0` conserva la base local de fase 29 e incorpora `055bbeb8`. Las pruebas cubren ventanas GPS interrumpidas, extremos de tramos, expediciones solapadas, paginación, restauración de notas y fotos y exportaciones completas. El emulador Android aporta capturas del diario, el resumen, el historial y los selectores de compartición.

[Informe y estado de los bloques 073–080](FASE_30_EXPEDICIONES_DIARIO_E_HISTORIAL.md)

## Evidencia local de la fase 31

El merge `60e29b9` incorpora `ed513f1` y conserva la fase 30 local. Se comprobó el contenido publicado de 524 catálogos y se midieron las consultas de almacenamiento y el ciclo de copias con datos sintéticos.

[Informe y estado de los bloques 081–090](FASE_31_CONFIGURACION_OFFLINE_Y_COPIAS.md)

## Evidencia local de la fase 32

El merge `711ee76` incorpora `b037cd1e21240f0016e830aa46ab71981d8a1fc7` y conserva las fases 22–31 locales. El APK independiente 1.1.0, código 4, conserva el certificado anterior. Android actualizó una instalación con datos sintéticos sin desinstalar. Coincidieron 19 tablas verificadas y la integridad SQLite. El AAB de producción superó la validación técnica sin firma. En Windows se generó el bundle Hermes de iOS con build 4. La firma de iOS y las pruebas físicas siguen pendientes.

El plan comercial incluye la prueba personal de 7–14 días y la ronda externa condicionada a sus resultados. Se comprobó el diagnóstico voluntario en un emulador. La evaluación comercial sigue pendiente de observaciones reales. Se mantienen los aplazamientos de los bloques 096 y 100 y de la importación histórica.

[Informe, artefactos, diagnósticos y preparación comercial](FASE_32_COMPILACION_Y_PREPARACION_COMERCIAL.md)
