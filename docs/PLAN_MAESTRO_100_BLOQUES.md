# Plan maestro de 100 bloques

Base local de la fase 33 `765fd44`. Se integró `b2b7ce6a11f00c3456881e3f7728049e73fd0f28` y se conservó la evidencia local de las fases 22–32. [Informe de auditoría](FASE_33_AUDITORIA_INTEGRAL.md)

Cada fila indica el alcance comprobado. **VERIFICADO** requiere pruebas, inspección o ejecución en el entorno citado. **IMPLEMENTADO, PENDIENTE DE PRUEBA** identifica un criterio de aceptación aún sin ensayo. **PARCIAL** recoge evidencia disponible y un aspecto abierto. **BLOQUEADO** depende de una condición externa. **APLAZADO** se reserva al alcance pospuesto por el propietario. Las pruebas nativas en iPhone, la batería física y la cohorte comercial constan como pendientes.

El bloque 096 se mantiene aplazado. Las pruebas de migración, integridad y restauración forman parte de los bloques 089 y 092.

| Bloque | Fase | Alcance | Estado de revisión |
| --- | --- | --- | --- |
| 001 | 22 | Concepto de Terra Uncovered — filosofía, finalidad, propuesta de valor e identidad | VERIFICADO · La propuesta de atlas personal coincide con el mapa, el pasaporte y el diario. Fases 21 y 27. |
| 002 | 22 | Público objetivo — perfiles, viajeros, exploradores, usuarios cotidianos | PARCIAL · Perfiles e hipótesis definidos en fase 21. Falta observar a viajeros, personas que caminan y usuarios ocasionales. |
| 003 | 22 | Experiencia global — utilidad, entretenimiento, motivación y diferenciación | PARCIAL · Recorridos de pantalla comprobados en Android y matriz de validación preparada. Utilidad y retención pendientes de uso real. |
| 004 | 26 | Identidad de marca — nombre, logotipo, símbolos e iconos | VERIFICADO · Marca, iconos adaptativos y recursos comprobados en Android. Activo iOS opaco inspeccionado en fase 26. |
| 005 | 26 | Paleta de colores — fondos, contrastes y estados | VERIFICADO · Contrastes del sistema comprobados en Jest y legibilidad inspeccionada en capturas de fase 26. |
| 006 | 26 | Tipografía — fuentes, tamaños, jerarquía, legibilidad y escalado | PARCIAL · Jerarquía y texto ampliado comprobados en Android. Georgia y escalado del sistema pendientes en iPhone. |
| 007 | 26 | Iconografía — navegación, exploración, lugares y acciones | VERIFICADO · Catálogo de símbolos, etiquetas accesibles y controles comprobados en Android y en las pruebas de interfaz. |
| 008 | 26 | Sistema de diseño — espaciados, bordes, proporciones y alineaciones | VERIFICADO · Tema, tamaños táctiles y componentes compartidos revisados en código y en las pantallas de fase 26. |
| 009 | 26 | Componentes reutilizables — botones, paneles, tarjetas, selectores, formularios y ventanas | VERIFICADO · Formularios, selectores, paneles, acciones y estados compartidos comprobados en las fases 26 y 27. |
| 010 | 26 | Animaciones y retroalimentación — transiciones, efectos, háptica y movimiento reducido | PARCIAL · Movimiento reducido y temporizadores comprobados. Respuesta háptica y reducción de movimiento de iOS pendientes. |
| 011 | 27 | Arranque — splash, inicialización, carga y errores | VERIFICADO · Arranque independiente en modo avión y migración verificados en Android. Export iOS disponible en 098. |
| 012 | 27 | Onboarding — introducción, ilustraciones y pasos | VERIFICADO · Bienvenida, omisión y atlas con cero celdas comprobados en un perfil Android limpio. |
| 013 | 27 | Primera exploración — permisos, primer descubrimiento y comprensión | VERIFICADO · Primera huella, solicitud contextual y revocación comprobadas con proveedor de ubicación del emulador. |
| 014 | 27 | Navegación inferior — Mapa, Descubrir, Pasaporte y Progreso | VERIFICADO · Cuatro pestañas, retorno de búsqueda y barra inferior comprobados en Android. |
| 015 | 27 | Navegación secundaria — rutas, redirecciones y retorno | VERIFICADO · Enlaces, parámetros inválidos, retorno desde fichas y recuperación comprobados en Android y Jest. |
| 016 | 27 | Estructura de pantallas — encabezados, contenidos y jerarquía | VERIFICADO · Inventario de rutas y pantallas con contenido, vacío y accesos registrados en fase 27. |
| 017 | 27 | Interacciones — pulsaciones, gestos y respuesta | PARCIAL · Controles, bloqueo de pulsaciones y gestos principales comprobados. Interacción física y lector iOS pendientes. |
| 018 | 27 | Estados — carga, errores, ausencia, confirmaciones y reintentos | VERIFICADO · Estados de espera, error, reintento y descarte obsoleto comprobados, incluida la composición de niebla. |
| 019 | 27 | Diseño adaptable — móviles, tabletas y orientación | PARCIAL · Pantalla estrecha y texto ampliado comprobados en Android. La 1.1.1 abrió en horizontal al 125 %. iPhone, iPad y tamaños físicos pendientes. |
| 020 | 27 | Accesibilidad — TalkBack, VoiceOver, contraste, áreas táctiles y texto | PARCIAL · Áreas táctiles, contraste y árbol Android comprobados. Lectura completa con VoiceOver y TalkBack pendiente. |
| 021 | 25 | Motor cartográfico — MapLibre, configuración, renderizado y arquitectura | PARCIAL · MapLibre y atlas online/offline comprobados en Android. Renderizado nativo y MBTiles pendientes en iOS. |
| 022 | 25 | Diseño visual — atlas, colores, texturas, estilos y acabados | VERIFICADO · Atlas, papel, modos en línea y relieve real inspeccionados en Android en fase 25. |
| 023 | 25 | Representación mundial — continentes, países, océanos, islas y entidades especiales | VERIFICADO · Continentes, fronteras, islas y océanos del atlas básico comprobados con capturas y pruebas. |
| 024 | 25 | Fronteras — oficiales, administrativas y zonas de exploración | VERIFICADO · Geometrías y filtros de fronteras comprobados con catálogos reales y vistas Android. |
| 025 | 25 | Etiquetas — nombres geográficos | VERIFICADO · Jerarquía por escala y etiquetas locales comprobadas en Jest y en el atlas Android. |
| 026 | 25 | Cámara — posición, movimiento, orientación, recuperación y encuadre | VERIFICADO · Cámara, retorno, zoom, rotación y encuadre del antimeridiano comprobados en pruebas y emulador. |
| 027 | 25 | Zoom y niveles de detalle — límites, transiciones e información | VERIFICADO · Límites 0–20, selección de detalle y lectura acotada a la vista comprobados. |
| 028 | 25 | Controles — brújula, escala, zoom, localización y botones | PARCIAL · Brújula, escala, zoom y botón de ubicación comprobados en Android. Precisión de la ubicación física pendiente. |
| 029 | 25 | Modos de cámara — libre, seguimiento y orientación | PARCIAL · Cámara libre y rumbo comprobados con posiciones sintéticas. Orientación y seguimiento físicos pendientes. |
| 030 | 25 | Modos visuales — exploración, superficie física y territorios | VERIFICADO · Modos exploración, huella física y territorios recorridos en Android. |
| 031 | 25 | Capas y filtros — capitales, fronteras, lugares, marcadores y superficie | VERIFICADO · Capas y filtros probados con capitales, fronteras, lugares, pines y muestras de superficie. |
| 032 | 25 | Opciones — configuración, leyenda y preferencias | VERIFICADO · Opciones, leyenda y restauración de preferencias de vista comprobadas en Android. |
| 033 | 25 | Pantalla completa — entrada, salida, adaptación y controles | VERIFICADO · Entrada en pantalla completa, controles y salida comprobados en Android. |
| 034 | 25 | Panel inferior — estado, superficie, acciones, expansión y resumen | PARCIAL · Panel, estado de sesión y ficha comprobados en Android. Uso con GPS físico pendiente. |
| 035 | 25 | Marcadores — creación, edición, categorías, búsqueda, eliminación y persistencia | VERIFICADO · Creación, edición, categorías, búsqueda y borrado de marcadores comprobados en SQLite y Android. |
| 036 | 23 | Sistema de niebla — generación, apariencia, opacidad y zonas desconocidas | VERIFICADO · Geometría, caché y publicación de máscara probadas, también con composición cancelada o fallida. |
| 037 | 23 | Revelación — física, premios, bordes y actualización | VERIFICADO · Huella, premios e historial separados y probados. La geometría territorial obsoleta no se publica. |
| 038 | 23 | H3 — celdas, resoluciones, geometrías, superficies y agrupaciones | VERIFICADO · H3 en el bundle Hermes, superficies y mallas antigua y actual comprobadas con SQLite. |
| 039 | 23 | Radio de exploración — 40 m, cobertura, precisión y contabilización | VERIFICADO · Radio de 40 m en la esfera y contorno visual comprobados a distintas latitudes. |
| 040 | 23 | Motor matemático — distancias, coordenadas, interpolación, rumbo, polos y antimeridiano | VERIFICADO · Distancias, interpolación y antimeridiano comprobados con rutas reproducibles. |
| 041 | 23 | Validación GPS — precisión, velocidad, altitud, ruido y posiciones inválidas | VERIFICADO · Filtros de fecha, precisión, velocidad, vuelo y duplicados probados, incluidas fechas nativas fraccionarias en iOS. |
| 042 | 23 | Reconstrucción — continuidad, interpolación, puntos intermedios y pérdida de señal | VERIFICADO · Túneles, interrupciones y recuperación con tramos independientes comprobados. |
| 043 | 23 | Exploración automática — inicio, perfiles, inactividad y recuperación | VERIFICADO · Arranque automático por movimiento, reposo y recuperación comprobados en SQLite y con GPS sintético Android. |
| 044 | 23 | Segundo plano — permisos, pantalla bloqueada, batería y restricciones | PARCIAL · Permisos, segundo plano y pantalla bloqueada comprobados con GPS sintético. Batería, suspensión y iPhone pendientes. |
| 045 | 23 | Procesamiento persistente — cola, transacciones, errores, recuperación y pendientes | VERIFICADO · Cola WAL, lotes limitados y recuperación tras escritura fallida verificados en SQLite. |
| 046 | 24 | Jerarquía geográfica — continentes, países, regiones, provincias, municipios y localidades | VERIFICADO · Jerarquía, referencias y catalogación comprobadas con datos locales de Cork y Cataluña. |
| 047 | 24 | División escalable — superficie, número de zonas y equilibrio | VERIFICADO · Divisiones y límites de zonas comprobados con generador, catálogos publicados y reglas. |
| 048 | 24 | Modelo territorial — IDs, nombres, áreas, coordenadas, fuentes y relaciones | VERIFICADO · Identidad, equivalencias, nombres y reglas versionadas contrastados con catálogos y pruebas. |
| 049 | 24 | Identificación — consultas espaciales, polígonos, pertenencia, ambigüedades y disputas | VERIFICADO · Pertenencia, fronteras, ambigüedad y antimeridiano comprobados con polígonos publicados. |
| 050 | 24 | Estados y progreso — desconocido, explorando, desbloqueado, presencia y porcentajes | VERIFICADO · Presencia, avance y recompensa heredada diferenciados en pruebas y en las fichas Android. |
| 051 | 24 | Aventurero — lugares, diversidad, requisitos y validación | VERIFICADO · Permanencia, lugares distintos y umbrales de Aventurero comprobados con datos de catálogo. |
| 052 | 24 | Explorador — distancia nueva, referencias y requisitos | VERIFICADO · Distancia única y objetivos de Explorador comprobados en Cork. |
| 053 | 24 | Viajero — distancia, superficie y dificultad | VERIFICADO · Umbrales de Viajero, distancia y superficie comprobados, incluidos valores límite. |
| 054 | 24 | Desbloqueo nacional — dos tercios más capital o todas las zonas y excepciones | VERIFICADO · Dos tercios y capital, todas las zonas y casos de Vaticano comprobados en integración. |
| 055 | 24 | Distancias únicas y recompensas — duplicados, evidencia y registro | VERIFICADO · Distancia única bidireccional, premio idempotente y lectura de una sola instantánea comprobados. |
| 056 | 28 | Directorio territorial — búsqueda, listado, clasificación, filtros e historial | VERIFICADO · Directorio de 258 entidades, búsqueda, paginación y jerarquía comprobados con SQLite y pantallas Android. |
| 057 | 28 | Ficha territorial — información, objetivos, requisitos, recompensas y mapa | VERIFICADO · Ficha, contorno, superficie física, requisitos y recompensa comprobados en fase 28. |
| 058 | 24 | Catálogo de lugares — capitales, monumentos, categorías, iconos y calidad | PARCIAL · Catálogo y sus iconos verificados con cobertura desigual por país. El producto indica cobertura parcial. |
| 059 | 24 | Motor de visitas — evidencia, proximidad, confirmación, persistencia y errores | VERIFICADO · Permanencia, duplicados y reprocesamiento comprobados. La 1.1.1 confirmó una visita pendiente de Cork con la expedición cerrada. |
| 060 | 28 | Pantalla de lugares — filtros, distancias, categorías, estados y ficha | PARCIAL · Filtros, detalle y distancias comprobados con catálogos reales. Cobertura y experiencia de iPhone pendientes. |
| 061 | 28 | Buscador general — territorios, lugares, marcadores y resultados | VERIFICADO · Coincidencias, nombres Unicode, búsqueda privada y cancelación temprana comprobadas. |
| 062 | 28 | Recomendaciones — cercanía, próximos territorios, región y utilidad | IMPLEMENTADO, PENDIENTE DE PRUEBA · Selección por posición reciente y separación de simulación cubiertas. Falta comprobar utilidad de las sugerencias en viajes reales. |
| 063 | 29 | Pasaporte — portada, identidad, estadísticas, fechas y estructura | VERIFICADO · Portada vacía y con huellas en Android. Totales y fechas contrastados con SQLite. |
| 064 | 29 | Sellos — obtención, diseño, categorías, ordenación, detalles e historial | VERIFICADO · Sellos, fechas e identidad comprobados en integración y en fichas del pasaporte Android. |
| 065 | 29 | Colecciones — tipologías, elementos, progreso, navegación y coleccionismo | VERIFICADO · Colecciones de Cataluña y capitales comprobadas. La UI informa cuándo la cobertura es parcial. |
| 066 | 29 | Progreso — distribución, información, indicadores y accesos | VERIFICADO · Vista de progreso, calendario y navegación secundaria comprobados en Android. |
| 067 | 29 | Estadísticas — superficies, distancias, actividad, gráficos y periodos | VERIFICADO · Distancias, áreas, agregados e intervalos probados, con medición SQLite para historiales densos. |
| 068 | 29 | XP — fórmulas, acumulación, equilibrio y esfuerzo | VERIFICADO · XP por 1.000 m² físicos nuevos y exclusión de premios territoriales comprobados. |
| 069 | 29 | Rangos — 10 rangos, requisitos, progresión, dificultad y máximo | VERIFICADO · Diez rangos, sus umbrales y el tratamiento de valores inválidos comprobados. |
| 070 | 29 | Logros — 52 logros, categorías, requisitos, obtención y persistencia | VERIFICADO · 52 identificadores, condiciones, persistencia y deduplicación de premios comprobados. |
| 071 | 29 | Pantalla de logros — diseño, destacados, filtros, animaciones y claridad | PARCIAL · Vista y filtros de insignias comprobados en Android. Háptica y avisos en teléfono pendientes. |
| 072 | 29 | Objetivos personales — diarios, semanales, mensuales, edición y seguimiento | VERIFICADO · Conversión imperial, persistencia SI, editor sin cambios y objetivos por periodo revisados con pruebas de conversión y SQLite. |
| 073 | 30 | Motor de expediciones — creación, inicio, pausa, reanudación, finalización y recuperación | PARCIAL · Expediciones manuales, automáticas y pausadas, con recuperación sintética comprobada. Continuidad física pendiente. |
| 074 | 30 | Datos de expedición — distancias, duración, puntos, superficie y descubrimientos | VERIFICADO · Totales, tiempos, puntos, superficie nueva y métricas de expedición contrastados en SQLite. |
| 075 | 30 | Resumen — recorrido, estadísticas, recompensas, hallazgos y acciones | VERIFICADO · Resumen, hallazgos, premios y recorrido comprobados en Android y Jest. |
| 076 | 30 | Diario — listado, tarjetas, filtros, países y paginación | VERIFICADO · Filtros, tarjetas, países y paginación del diario comprobados en Android y Jest. |
| 077 | 30 | Ficha de expedición — información, recorrido, nombre, notas y eliminación | VERIFICADO · Ficha, notas, recorrido y borrado con conservación de huellas comprobados. |
| 078 | 30 | Fotografías — selección, almacenamiento, límites, visualización y eliminación | PARCIAL · Fotos, límites y persistencia en copia comprobados en Android. Selector y HEIC pendientes en iPhone. |
| 079 | 30 | Historial cartográfico — fechas, periodos, comparación y acumulación | VERIFICADO · Periodos y acumulación comprobados en Android y SQLite, incluidos tramos separados. |
| 080 | 30 | Exportación y compartición — postales, imágenes, GPX, GeoJSON, privacidad y compatibilidad | PARCIAL · GPX y GeoJSON completos, saltos y diálogo Android comprobados. Compartición y archivos de iOS pendientes. |
| 081 | 31 | Configuración general — menú, categorías, navegación, organización y claridad | VERIFICADO · Secciones y accesos de configuración comprobados en Android. |
| 082 | 31 | Configuración de exploración — perfiles, precisión, permisos, seguimiento y diagnóstico | PARCIAL · Perfiles, permisos y recuperación probados con laboratorio. Cadencia y consumo físicos pendientes. |
| 083 | 31 | Preferencias — idiomas, unidades, movimiento reducido, háptica y mapa | PARCIAL · Idioma, unidades y mapa comprobados en Android. Háptica y ajustes del sistema iOS pendientes. |
| 084 | 31 | Notificaciones — descubrimientos, desbloqueos, avisos GPS, permisos y frecuencia | PARCIAL · Avisos locales, agrupación, permiso y reintento probados. Entrega prolongada en teléfonos pendiente. |
| 085 | 31 | Mapas offline — descarga, selección, estimación, pausa, reanudación y eliminación | PARCIAL · Descarga, reanudación, MBTiles sin conexión y borrado comprobados en Android. Verificación iOS pendiente. |
| 086 | 31 | Catálogos geográficos offline — instalación, descarga, validación y actualización | VERIFICADO · Manifiestos, cancelación, política de red, espacio y SHA-256 cubiertos en pruebas y descarga Android. |
| 087 | 31 | Catálogos de lugares offline — capitales, lugares, paquetes y reprocesamiento | PARCIAL · Catálogos y reprocesamiento comprobados con SQLite. Ruta física con paquete recién instalado pendiente. |
| 088 | 31 | Almacenamiento y caché — espacio, temporales, fotos y limpieza | VERIFICADO · Espacio SQLite medido, caché ambiental eliminada y mapas instalados preservados en Android. |
| 089 | 31 | Copias — exportar, importar, programación y restauración; auditoría criptográfica aplazada | PARCIAL · Copia cifrada, acceso a clave y restauración en 1.1.1 verificadas en Android. Transferencia con iPhone pendiente. |
| 090 | 31 | Privacidad y control — eliminación, reinicio, permisos e información; auditoría específica de seguridad aplazada | PARCIAL · Borrado explícito, separación de caché y protección de datos comprobados con datos sintéticos. Bloque 096 aplazado. |
| 091 | 22 | Arquitectura — estructura, tecnologías, dependencias, módulos, estado y mantenibilidad | VERIFICADO · Arquitectura, límites entre módulos y estado compartido contrastados con el código y la suite. |
| 092 | 22 | Base de datos — SQLite, tablas, índices, transacciones, migraciones, relaciones e integridad | VERIFICADO · WAL, esquemas, transacciones, migración, disco lleno, corrupción y restauración comprobados en SQLite y Android. |
| 093 | 24 | Generadores y fuentes geográficas — Python, división, lugares, licencias y calidad | VERIFICADO · Generador, contratos geográficos y licencias comprobados con las pruebas Python y la auditoría de fase 24. |
| 094 | 22 | Calidad de código — duplicidades, obsolescencia, funciones sin uso, documentación y deuda | VERIFICADO · Tipos, lint, dependencias, rutas de error y regresiones comprobados en la revisión final. |
| 095 | 22 | Rendimiento — RAM, CPU, batería, carga, geometrías, caché y grandes volúmenes | PARCIAL · Bancos de hasta un millón y tiempos de apertura documentados. CPU, batería y fluidez físicas pendientes. |
| 096 | Aplazado | Seguridad — auditoría de vulnerabilidades, cifrado, manipulación del progreso, dependencias y protección | APLAZADO · Auditoría específica de seguridad aplazada por el propietario. Las protecciones existentes se conservan. |
| 097 | 22 | Pruebas y simulaciones — Jest, TypeScript, ESLint, herramientas, Android y casos límite | VERIFICADO · Suite de Jest, casos sintéticos, controles de Expo, APK y evidencia de Android registrados en la auditoría. |
| 098 | 32 | Compilación y distribución — Android, iOS, Expo, EAS, versionado, instalaciones y publicación | PARCIAL · APK 1.1.1 instalado y actualizado en Android, bundle Hermes build 5. AAB 1.1.0 de fase 32 validado. IPA y pruebas físicas pendientes. |
| 099 | 32 | Producto comercial — beta, encuestas, retención, monetización y evaluación social | BLOQUEADO · Materiales y medición preparados. Falta realizar la prueba personal y disponer de una cohorte externa. |
| 100 | 33 | Auditoría integral — todos los bloques, UI/UX, lógica, estabilidad y preparación | VERIFICADO · Auditoría local completada, APK y bundle trazables y controles de conservación superados. Verificaciones físicas y firma documentadas. |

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

El plan comercial incluye la prueba personal de 7–14 días y la ronda externa condicionada a sus resultados. Se comprobó el diagnóstico voluntario en un emulador. La evaluación comercial sigue pendiente de observaciones reales. En la fase 32 quedaron pendientes los bloques 096 y 100 y la importación histórica.

[Informe, artefactos, diagnósticos y preparación comercial](FASE_32_COMPILACION_Y_PREPARACION_COMERCIAL.md)

## Evidencia local de la fase 33

El merge `eb13bf6` incorporó `b2b7ce6`. La revisión de los 100 bloques conserva las pruebas locales de fases anteriores y deja 70 verificados, 27 parciales, 1 implementado pendiente de prueba, 1 bloqueado y 1 aplazado. La 1.1.1, compilación 5, pasó 301 pruebas Jest, 18 pruebas de generadores y Expo Doctor 20/20. Android conservó 19 tablas de progreso en la actualización y en una restauración cifrada.

La auditoría local habilita preparar la instalación personal en iPhone. El bundle Hermes está disponible. Quedan pendientes la firma, las comprobaciones físicas, la evaluación con usuarios y el bloque 096. [Informe final y pruebas](FASE_33_AUDITORIA_INTEGRAL.md)
