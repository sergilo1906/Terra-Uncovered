# Fase 27 · Navegación y experiencia de Terra Uncovered

## Base

El punto de restauración `checkpoint/fase27-antes-de-sincronizar` conserva la fase 26 en `f271f28`. Se descargó `origin/main` y se integró exclusivamente su avance pertinente, `8b3b836d0fe6381e4f9fdfad5e80188b25daa6b7`, mediante el merge local `9e8a643`. Los seis commits anteriores solicitados son ancestros de la revisión. Los 47 casos iniciales de interfaz y atlas pasaron tras integrar la recuperación de consultas y el bloqueo de acciones ocupadas.

| Fase local | Evidencia conservada | Límite |
| --- | --- | --- |
| 22 | [Arquitectura y optimización](FASE_22_ARQUITECTURA_Y_OPTIMIZACION.md) | Medidas físicas y algunos perfiles de memoria. |
| 23 | [GPS, niebla y exploración](FASE_23_GPS_NIEBLA_Y_EXPLORACION.md) | Cobertura y energía en teléfonos físicos. |
| 24 | [Geografía y desbloqueos](FASE_24_GEOGRAFIA_Y_DESBLOQUEOS.md) | Detalle geográfico desigual según la fuente y el país. |
| 25 | [Motor cartográfico](FASE_25_MOTOR_CARTOGRAFICO.md) | Comprobación nativa iOS y detalle offline según paquetes. |
| 26 | [Identidad visual y diseño](FASE_26_IDENTIDAD_VISUAL_Y_DISENO.md) | Háptica física, VoiceOver y métricas en iPhone. |

El bloque 096 sigue aplazado. La navegación usa el sistema de diseño ya documentado. [Sistema de diseño](SISTEMA_DE_DISENO.md)

## Hallazgos y cambios

| Prioridad | Hallazgo | Corrección |
| --- | --- | --- |
| P0 | El registro de la fase 26 detectó una excepción nativa al leer una cámara que estaba recreándose. | El punto de partida incluye la corrección comprobada de la fase 26. |
| P1 | El intento fallido de una consulta podía seguir visible después de pulsar Reintentar. | Cada petición tiene una identidad desde la que se deriva el estado visible. El reintento vuelve a carga, se descartan respuestas canceladas y se conserva la caché cuando la vista es la misma. |
| P1 | Un enlace a un viaje eliminado volvía al listado de forma silenciosa. Una coordenada vacía podía convertirse en cero. | Validación de parámetros y mensajes recuperables para enlaces, lugares, territorios y viajes. |
| P1 | Atrás en el calendario histórico podía sacar al usuario del mapa. Un enlace desde una ficha perdía el acceso de retorno a esa ficha. | Atrás cierra el panel o el modo completo. La cabecera del mapa ofrece retorno al registro seleccionado y consume esa acción para evitar ciclos. |
| P1 | Una restauración con datos previos podía anunciar una primera huella antigua. | La bienvenida guarda sus dos preferencias en una escritura. La restauración limpia los indicadores transitorios de huella inaugural y resumen. |
| P2 | Las tareas de mantenimiento de temporales se ejecutaban antes de la primera vista. | Se difieren a un intervalo libre tras mostrar la app. La migración, preferencias, lectura inicial y recuperación GPS conservan su flujo local. |
| P2 | La acción de mapa mostraba espera cuando el usuario había pulsado la opción de GPS. | La bienvenida bloquea operaciones paralelas y presenta progreso en la acción elegida. Android permite volver al paso anterior. |
| P2 | Pasaporte y Progreso podían duplicar lecturas al enfocar. | Las consultas iniciales y periódicas se habilitan cuando la pestaña está visible y la app está activa. |
| P3 | En pantallas estrechas o con mucho texto, la ilustración y el mapa competían con las acciones. | Altura de ilustración adaptada, controles compactos de mapa y cierre de teclado al desplazar. |

## Mapa de navegación e inventario de pantallas

| Entrada | Rutas y destinos |
| --- | --- |
| Arranque `/` | Splash nativo, carga local, recuperación ante fallo e introducción hasta completar `welcomed`. |
| Mapa `/explore` | Cámara, niebla, ficha rápida, marcadores, expedición, ajustes y compartir. Vuelve a una ficha si se abrió desde ella. |
| Explorar `/discover` | Búsqueda, lugares cercanos y sugerencias. Abre fichas de territorio, lugar y marcador. |
| Pasaporte `/passport` | Sellos, colecciones y fichas. Mantiene selección al visitar otra pestaña. |
| Progreso `/progress` | Distancia, áreas, calendario, rango y objetivos. Entra a diario, logros e historial. `/stats` redirige aquí. |
| Territorios `/territories` | Catálogo, una ficha con objetivos, país, zona, referencias y enlace al mapa. |
| Lugares `/places` | Catálogo, ficha, visitas, referencias, descarga de catálogo y mapa. |
| Diario `/journal` | Listado paginado, fecha y país, ficha de expedición, notas, fotos y exportaciones. |
| Expedición `/summary/[id]` | Resumen, recorrido, logros, notas y compartir. |
| Historial `/history` | Vista del mapa de solo lectura y filtros acumulados o del periodo. |
| Logros `/achievements` | Sellos, categorías, filtros, entradas y colección. |
| Ajustes `/settings` | Exploración, diagnóstico GPS, mapa, preferencias, catálogos, descargas, almacenamiento, copias, privacidad e información. |
| Diagnóstico geográfico | Ruta de desarrollo protegida. |
| Ruta ausente | Pantalla de recuperación localizada, con acceso al mapa o a la bienvenida. |

El mapa sigue siendo una sola pestaña. El retorno desde el mapa recupera la ficha mediante su identificador, usando los parámetros de navegación. El lugar seleccionado se señala con un contorno de tinta independiente del marcador GPS. [Parámetros de URL de Expo Router](https://docs.expo.dev/router/reference/url-parameters/)

## Arranque, permisos y primera exploración

La inicialización imprescindible abre SQLite, ejecuta las migraciones, restaura preferencias y lee el progreso confirmado. React muestra un estado de carga legible y una salida de recuperación si falla la lectura. Los cambios de pantalla no son condición de recuperación del seguimiento autorizado. Los catálogos respetan la política seleccionada y el mantenimiento de archivos temporales se ejecuta tras la primera vista disponible. [Splash de Expo](https://docs.expo.dev/versions/latest/sdk/splash-screen/)

Los cuatro pasos explican el atlas personal, el desplazamiento físico, los lugares y territorios, y el seguimiento opcional. Se puede omitir desde el inicio. La app solicita permisos en acciones de ubicación o exploración, y deja navegar por el mapa aunque se denieguen. Los perfiles de GPS, radio, reglas H3 y adjudicación territorial siguen siendo los existentes. [Permisos y segundo plano en Expo Location 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

La primera huella requiere celdas confirmadas de la base real. La celebración queda asociada a la revisión de la base y se descarta al restaurar progreso con huellas. El resumen de regreso lee desde el último instante de visita válido y omite futuras fechas o registros sin novedades.

Se conservan los recursos originales de bienvenida. El mapamundi ocupa 100.210 bytes y el grabado panorámico, 3.995.821 bytes. La altura visible del mapamundi disminuye al ampliar mucho el texto. El APK cambia de 147.636.791 a 147.645.311 bytes.

## Rendimiento

Se ejecutaron tres arranques independientes por APK en el mismo emulador Android API 36. Ambos usaron los mismos datos sintéticos y atlas local. La referencia de fase 26 se ejecutó primero. `am start -W` mide la aparición de la actividad Android. `VmRSS` se leyó cinco segundos después.

| Mediana | Fase 26 | Fase 27 |
| --- | ---: | ---: |
| Presentación de la actividad | 1.033 ms | 856 ms |
| Memoria RSS del proceso | 300.172 KiB | 299.192 KiB |

Esta muestra no mide el tiempo exacto hasta la primera interacción ni permite atribuir los cambios al código. La eliminación de la doble consulta de enfoque se comprueba por la ruta de carga y las pruebas de React. La medida de pestañas del guion incluye búsquedas de controles y latencia de automatización. La CPU, los fotogramas de MapLibre y la batería en teléfonos físicos siguen pendientes. [Datos individuales de arranque](../dist/QA-Fase27/despues/performance.json)

El recorrido automatizado por cuatro pestañas tardó 10.734 ms en la referencia y 10.050 ms en el APK de fase 27. En la segunda ejecución `gfxinfo` registró 246 fotogramas de interfaz y 64 fuera del tiempo esperado. El percentil 50 fue 32 ms y el 90, 53 ms. Corresponde al emulador con renderizado por software. El muestreo puntual de CPU coincidió con reposo y no describe el coste del flujo. [Tiempo de referencia](../dist/QA-Fase27/antes/cambio-pestanas-automatizado-ms.txt) · [Tiempo nuevo](../dist/QA-Fase27/despues/cambio-pestanas-automatizado-ms.txt) · [Fotogramas de Android](../dist/QA-Fase27/despues/cambio-pestanas-gfxinfo.txt)

## Validación de código y compilación

La integración inicial pasó 47 pruebas de interfaz y atlas. La comprobación final pasó TypeScript, ESLint, 255 pruebas en 20 suites, la compatibilidad de dependencias con Expo y las 20 comprobaciones de Expo Doctor. Dos bancos de estrés se excluyen por defecto. Las pruebas de integración montan el hook real con React y el DOM de prueba disponible en el entorno de Jest. Verifican error, reintento, caché visible, suspensión y respuestas tardías.

Se compiló el APK independiente para ARM64 y x86_64, con identificador `app.terrauncovered.mobile` y la misma firma local que la referencia. Su SHA-256 es `290ccdb6f3db1a85e3570387100c97963d288afdc06652157ea8232fbc8bc646`. La introspección de Expo y el bundle Hermes para iOS se generaron en Windows. La instalación y la apariencia de iOS siguen pendientes de una compilación nativa firmada y un iPhone o simulador. [APK Android](../dist/Terra-Uncovered-Android-Fase27.apk) · [Bundle iOS](../dist/ios-fase27/metadata.json)

## Comparación visual

Las capturas proceden de las aplicaciones Android instaladas y contienen únicamente progreso de laboratorio. El perfil secundario se restaura al final del guion.

| Vista | Referencia | Fase 27 |
| --- | --- | --- |
| Bienvenida, paso 1 | [Atlas personal](../dist/QA-Fase27/antes-bienvenida/01-bienvenida.png) | [El mapa de tu vida](../dist/QA-Fase27/despues/01-bienvenida.png) |
| Paso 2 | [Huella](../dist/QA-Fase27/antes-bienvenida/01b-huella.png) | [Desplazamiento y mapa](../dist/QA-Fase27/despues/01b-huella.png) |
| Paso 3 | [Lugares](../dist/QA-Fase27/antes-bienvenida/01c-lugares.png) | [Lugares y territorios](../dist/QA-Fase27/despues/01c-lugares.png) |
| Paso 4 | [Exploración automática](../dist/QA-Fase27/antes-bienvenida/02-onboarding-gps.png) | [Permiso opcional y límites](../dist/QA-Fase27/despues/02-onboarding-gps.png) |
| Tras denegar | [Aviso de referencia](../dist/QA-Fase27/antes-bienvenida/03c-permiso-denegado.png) | [Aviso](../dist/QA-Fase27/despues/03c-permiso-denegado.png) · [Mapa accesible](../dist/QA-Fase27/despues/04-mapa-desconocido.png) |
| Mapa y búsqueda | [Mapa](../dist/QA-Fase27/antes/06-mapa-parcial.png) | [Mapa](../dist/QA-Fase27/despues/06-mapa-parcial.png) · [Explorar](../dist/QA-Fase27/despues/07-explorar.png) · [Búsqueda conservada](../dist/QA-Fase27/despues/70-busqueda-conservada.png) |
| Progreso y pasaporte | [Progreso de referencia](../dist/QA-Fase26/despues/14-progreso.png) | [Progreso](../dist/QA-Fase27/despues/14-progreso.png) · [Pasaporte](../dist/QA-Fase27/despues/12-pasaporte.png) |
| Diario, historial y ajustes | [Diario de referencia](../dist/QA-Fase26/despues/16-diario.png) | [Diario](../dist/QA-Fase27/despues/16-diario.png) · [Historial](../dist/QA-Fase27/despues/20-historial.png) · [Ajustes](../dist/QA-Fase27/despues/21-ajustes.png) |
| Vacío y enlace inválido | [Pasaporte vacío](../dist/QA-Fase26/despues/05-pasaporte-vacio.png) | [Pasaporte vacío](../dist/QA-Fase27/despues/05-pasaporte-vacio.png) · [Expedición inexistente](../dist/QA-Fase27/despues/67-expedicion-no-valida.png) |
| Texto ampliado y ventana estrecha | [200 % antes](../dist/QA-Fase26/despues/200-texto-ajustes.png) | [200 % después](../dist/QA-Fase27/despues/200-texto-ajustes.png) |

| Arranque | [Splash de referencia](../dist/QA-Fase26/despues/51-arranque-android.png) | [Splash](../dist/QA-Fase27/revision/51-arranque-android.png) · [Carga cartográfica inicial](../dist/QA-Fase27/ajustes-finales/terra-startup-frames/09.png) · [Error local](../dist/QA-Fase27/revision/62-arranque-error.png) · [Recuperación](../dist/QA-Fase27/revision/63-arranque-recuperado.png) |
| Recorrido por ubicación |  | [Permiso](../dist/QA-Fase27/revision/71-ubicacion-voluntaria.png) · [Primera huella](../dist/QA-Fase27/revision/72-primera-huella.png) · [Permiso revocado](../dist/QA-Fase27/revision/73-permiso-revocado.png) |
| Enlace y vuelta |  | [Ficha](../dist/QA-Fase27/revision/64-ficha-enlazada.png) · [Lugar encuadrado y señalado](../dist/QA-Fase27/revision/65-mapa-enlazado.png) · [Retorno](../dist/QA-Fase27/revision/66-volver-a-la-ficha.png) |
| Adaptación |  | [Bienvenida estrecha](../dist/QA-Fase27/ajustes-finales/82-bienvenida-pantalla-pequena.png) · [Bienvenida ancha](../dist/QA-Fase27/revision/74-bienvenida-pantalla-grande.png) · [Mapa ancho](../dist/QA-Fase27/revision/75-mapa-pantalla-grande.png) · [Paisaje](../dist/QA-Fase27/despues/44-mapa-apaisado.png) |

La serie de arranque capturó el splash y la carga cartográfica. El estado intermedio de lectura de SQLite pasó entre fotogramas. En la ventana estrecha la introducción se desplaza para acceder a las acciones. La caja clara del mapa deja libre el marcador y el control Atrás conserva acceso a la ficha.

## Recorridos de usuario en Android

| Usuario | Observación |
| --- | --- |
| A · Omite la bienvenida | Entró al mapa, reabrió la aplicación y conservó la preferencia con cero descubrimientos. |
| B · Concede permisos | La opción voluntaria activó seguimiento durante el uso con permiso preciso. El emulador entregó posiciones mediante el proveedor Android y SQLite guardó la primera huella con una sola expedición activa. |
| C · Deniega permisos | Entró al mapa desde el aviso de permiso denegado sin modificar los conteos de cero. |
| D · Ajusta la exploración | Desactivó y volvió a activar la exploración en Ajustes con el permiso existente. Siguió registrando celdas mientras Progreso estaba al frente. |
| E · Busca un territorio | La búsqueda Cork mostró territorios y sus fichas. |
| F · Consulta un lugar | Abrió English Market, lo localizó y volvió mediante Atrás. Los conteos de progreso se conservaron. |
| G · Consulta su pasaporte | Abrió el estado vacío y la variante con sellos y colecciones. |
| H · Revisa un viaje | Abrió una expedición, editó una nota y verificó la escritura en la base de prueba. Consultó el historial en solo lectura y cerró sus filtros con Atrás. |
| I · Cambia el idioma | Cambió a español y comprobó el formato imperial. |
| J · Amplía el texto | Capturó los tamaños 100, 125, 150 y 200 % y comprobó que las acciones visibles tenían etiquetas legibles en el árbol de Android. |
| K · Pierde Internet | Reabrió el atlas sin conexión con progreso existente y consultó el aviso y la cartografía local. |
| L · Reintenta | Un archivo de prueba ilegible mostró una explicación. El archivo se conservó. Tras restituir la copia válida, Reintentar recuperó los conteos originales. |
| M · Cambia rápido de pestaña | Recorrió los cuatro destinos y recuperó el texto de búsqueda. |
| N · Abre un enlace inexistente | Se recuperó de un viaje inexistente, una coordenada vacía y una ruta desconocida sin generar progreso. |
| O · Revoca el permiso | Android retiró el permiso preciso. Los conteos de la huella registrada permanecieron iguales. |

La serie de TalkBack verificó la conexión del servicio y la exposición de controles en el árbol accesible. Las pruebas de interacción cubrieron también zoom, norte, rotación, pantalla completa, opciones de movimiento y háptica, selector de periodos y compartir una postal por el menú nativo. Falta un recorrido audible completo. Las ubicaciones de la primera huella fueron coordenadas de laboratorio entregadas por el sistema Android, y las expediciones anteriores proceden de una base de prueba. [TalkBack](../dist/QA-Fase27/ajustes-finales/54-talkback.png) · [Exploración con otra pestaña](../dist/QA-Fase27/revision/81-gps-con-otra-pestana.png) · [Sin conexión](../dist/QA-Fase27/despues/27-sin-conexion.png) · [Resultados originales](../dist/QA-Fase27/despues/result.json) · [Repeticiones dirigidas](../dist/QA-Fase27/revision/result.json)

## Estado de los diez bloques

| Bloque | Archivos principales | Estado y límites |
| --- | --- | --- |
| 011 · Arranque | `app/_layout.tsx`, `ExplorationProvider.tsx`, `ui.tsx` | Arranque y recuperación en Android. Pendientes la primera interacción exacta, el disco agotado y el inicio nativo iOS. |
| 012 · Bienvenida | `WelcomeScreen.tsx`, `experience.ts`, `preferences.ts` | Cuatro pasos, omitir, volver y persistir revisados en Android. Pendiente una prueba de comprensión con personas nuevas. |
| 013 · Primera exploración | `ExploreScreen.tsx`, `useAtlasBrief.ts`, `localBackup.ts` | Permiso, GPS de emulador, registro, revocación y restauración probados. Pendiente ruta en un teléfono. |
| 014 · Pestañas | `app/(field)/_layout.tsx`, `PassportScreen.tsx`, `StatsScreen.tsx` | Cuatro destinos y búsqueda retenida. Pendiente una medida de fotogramas de MapLibre en dispositivo. |
| 015 · Rutas secundarias | `routeParams.ts`, `+not-found.tsx`, fichas, diario e historial | Enlaces, retorno y parámetros inválidos probados en Android. Pendiente gesto interactivo con iOS. |
| 016 · Pantallas | `ui.tsx`, `Editorial.tsx`, pantallas de fase 27 | Pantallas principales inventariadas, recorridos y capturas registrados. Pendiente inspección visual en iPhone. |
| 017 · Interacciones | `ui.tsx`, `WelcomeScreen.tsx`, `ExploreScreen.tsx` y QA nativa | Controles principales probados. El inventario indica los que aún requieren una comprobación individual. |
| 018 · Estados | `useAtlasQuery.ts`, `atlasQuery.test.ts` y QA nativa | Reintento, caché y cancelación comprobados con React. Estados de arranque y expediente inexistente vistos en Android. |
| 019 · Diseño adaptable | `WelcomeScreen.tsx`, `ExploreScreen.tsx`, `HistoryScreen.tsx` | Emulador estrecho, ancho, paisaje y texto ampliado. Pendientes tableta y iPhone físicos. |
| 020 · Accesibilidad | `AtlasFields.tsx`, `useReducedMotion.ts`, `ui.tsx` | Completada la comprobación del árbol Android y el servicio TalkBack. Pendientes el recorrido audible y VoiceOver. |

Los datos de geografía, niebla y GPS se mantienen en el motor existente. Los cambios de consulta y preferencia pasaron las pruebas anteriores de persistencia, tracking y atlas. Una prueba final en teléfono debe incluir la primera huella a pie, un cambio de aplicación con GPS activo, el escalado máximo de texto y la lectura de la bienvenida y los filtros con VoiceOver y TalkBack. [Inventario de controles](../dist/QA-Fase27/inventario-controles.csv) · [Plan maestro](PLAN_MAESTRO_100_BLOQUES.md)
