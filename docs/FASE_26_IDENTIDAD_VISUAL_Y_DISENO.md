# Fase 26 · Identidad visual y diseño

## Base y alcance

Revisión de los bloques 004 a 010. La referencia local fue `4a4fc77`, conservada como `checkpoint/fase26-antes-de-sincronizar`. Se integró `1ac72e83e07f991008cfac00d42f53297cad2b8e` en la rama `fase26/identidad-visual` mediante el merge local `a5f5f58`. El ajuste remoto corrigió el progreso finito, el estado de los selectores y la carrera entre la consulta y el evento de movimiento reducido. Las 26 pruebas iniciales de interfaz y atlas pasaron antes de aplicar cambios locales.

El icono y las ilustraciones de bienvenida son originales del proyecto. La identidad final usa brújula, cuero, pergamino, tinta y números impresos. La cartografía sigue usando la paleta e iconos geográficos de la fase 25. La revisión se limita a la presentación y preferencias de interfaz. El bloque 096 sigue aplazado.

## Hallazgos y cambios

| Bloque | Hallazgo | Cambios locales | Archivos principales |
| --- | --- | --- | --- |
| 004 Marca | La firma estaba duplicada y el símbolo monocromo ocupaba casi toda la altura de su capa. | Firma compartida para fondo oscuro y papel. El arranque usa la misma brújula que el splash. En Android se añade un margen del 20 % a cada lado de la capa monocroma. | `ui.tsx`, `WelcomeScreen.tsx`, `ExpeditionSummaryScreen.tsx`, `app.json`, `plugins/withAndroidAtlasIcon.js` |
| 005 Paleta | Había colores de estados repetidos y el texto perdía fuerza en controles deshabilitados. | Colores semánticos para papel pulsado, alerta, pausa, foco y deshabilitado. Ajuste de tinta funcional en gráfico y sellos. | `theme.ts`, `AreaChart.tsx`, `Editorial.tsx`, ajustes y hojas de mapa |
| 006 Tipografía | Algunos encabezados utilizaban tamaños distintos y las filas competían con el valor lateral al ampliar texto. | Jerarquía común de encabezado, ficha y firma. Valores tabulares y adaptación al ancho efectivo. | `theme.ts`, `Editorial.tsx`, `TerritoryRecord.tsx`, `WelcomeScreen.tsx` |
| 007 Iconos | El papel, los sellos, la brújula y las acciones utilizaban recursos válidos con convenciones dispersas. | Tamaños y tinte centralizados en los controles compartidos. Marca adicional en radios activos, distintas siluetas de sello y botones con nombre accesible. | `FieldIcon.tsx` revisado, `Editorial.tsx`, `AtlasFields.tsx`, `ui.tsx` |
| 008 Diseño | El grano se montaba en todos los paneles y cada fila de logros. | Se limita el grano a documentos destacados. Los paneles y las listas conservan las mismas reglas de márgenes, bordes y jerarquía. | `theme.ts`, `ui.tsx`, `AchievementsScreen.tsx`, `JournalScreen.tsx`, `TerritoriesScreen.tsx` |
| 009 Componentes | Campos duplicados, estilos de estados dispersos y selección inicial del gráfico fuera del área visible. | Campo con foco y nombre compartidos, botones con estado de trabajo y peligro e indicadores indeterminados. El gráfico distingue el cero del dato desconocido y muestra de entrada el periodo más reciente. | `AtlasFields.tsx`, `ui.tsx`, `AreaChart.tsx`, `chartPeriods.ts`, formularios de diario, marcador, catálogo, objetivo y copia |
| 010 Retroalimentación | Se instalaba un listener de movimiento por consumidor, se animaba cada página además del navegador y se reconstruía un conjunto de logros con la háptica desactivada. | Un observador del sistema, entrada gestionada por el navegador y un punto de partida al habilitar la háptica o volver a primer plano. Se mantienen los umbrales de 25.000 m² y 18 segundos. | `useReducedMotion.ts`, `reducedMotionPreference.ts`, `FieldFeedback.tsx`, `ui.tsx` |

## Contraste y recursos

| Pareja | Relación calculada |
| --- | ---: |
| Crema sobre carbón | 13,22:1 |
| Tinta sobre papel | 11,19:1 |
| Crema sobre rojo de acción | 5,83:1 |
| Rojo de acción sobre papel | 5,73:1 |
| Dorado sobre cuero elevado | 4,86:1 |
| Texto deshabilitado sobre papel deshabilitado | 5,14:1 |
| Foco sobre pergamino | 4,71:1 |
| Borde de control sobre pergamino | 3,54:1 |
| Barra de gráfico sobre papel | 4,48:1 |

Con el papel de fondo y una capa hipotética de negro puro al 10 %, el rojo de acción conserva 4,58:1. Es un cálculo conservador para la opacidad del grano, no una certificación de toda la pantalla. Las pruebas aplican los umbrales WCAG a pares definidos. El fondo traslúcido de los diálogos atenúa la vista anterior y el texto se mantiene sobre su propia superficie opaca. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

En las fuentes PNG, el primer plano adaptativo de 1.024 px tiene 500 × 500 px de contenido con alfa de al menos 128. La brújula monocroma original ocupa 64 × 88 px de su cuadro de 96. El margen aplicado por Android deja aproximadamente un 55 % de altura útil en la capa, dentro de los 66 dp centrales de una capa de 108 dp. Se conserva el mismo PNG para la firma compacta y las notificaciones. [Zona segura de Android](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive) · [Recurso Android InsetDrawable](https://developer.android.com/reference/android/graphics/drawable/InsetDrawable)

El grano de papel conserva su fuente JPEG de 512 × 512 px y 22.926 bytes. En una hoja de logros se elimina una vista y una imagen de grano por fila visible. Este recuento no equivale a liberar una copia de la textura por fila, porque el decodificador puede compartirla. Se incorpora un recurso XML nativo reproducible para el icono temático y se reutilizan las ilustraciones, pictogramas y fuentes disponibles. No se eliminó ningún recurso de cartografía ni se añadieron dependencias.

[Tokens, componentes y convenciones](SISTEMA_DE_DISENO.md)

## Evidencia de referencia

Se usó el APK `Terra-Uncovered-Android-Fase25-Final.apk` en un perfil secundario de un emulador Android API 36. Las bases de prueba reproducen viajes y descubrimientos sintéticos. Se restaura la base original del perfil tras cada recorrido. La primera serie se tomó a 720 × 1280 px y la segunda a 1080 × 2400 px, ambas a 420 dpi. El tamaño estrecho dejaba fuera de alcance los gestos fijos de varios casos. Los recorridos repetidos al tamaño nativo recuperaron la navegación, permisos, pasaporte, diario, historial, opciones de privacidad, diagnóstico y selector de compartir.

| Captura de referencia | Archivo |
| --- | --- |
| Icono y splash | [Lanzador](../dist/QA-Fase26/antes-componentes/50-icono-android.png) · [Transición del splash](../dist/QA-Fase26/antes-componentes/51-arranque-android.png) |
| Cabecera, tipografía y botones | [Bienvenida](../dist/QA-Fase26/antes-normal/01-bienvenida.png) |
| Paneles y tarjetas | [Diario](../dist/QA-Fase26/antes-normal/16-diario.png) · [Ficha de expedición](../dist/QA-Fase26/antes-normal/17-expedicion.png) |
| Selector | [Semana](../dist/QA-Fase26/antes-repeticion/48-selector.png) · [Árbol de accesibilidad](../dist/QA-Fase26/antes-repeticion/48-selector.xml) |
| Formulario | [Cuaderno](../dist/QA-Fase26/antes-cuaderno/46-formulario.png) |
| Indicadores y sellos | [Logros](../dist/QA-Fase26/antes/19-logros.png) · [País desbloqueado](../dist/QA-Fase26/antes/30-pais-desbloqueado.png) |
| Gráfico | [Últimos 12 meses](../dist/QA-Fase26/antes-repeticion/49-grafico.png) |
| Vacío y error | [Pasaporte vacío](../dist/QA-Fase26/antes/05-pasaporte-vacio.png) · [Ficha no disponible](../dist/QA-Fase26/antes/26-estado-error.png) |
| Diálogo | [Opciones de postal](../dist/QA-Fase26/antes-normal/38-opciones-postal.png) |
| Texto ampliado | [100 %](../dist/QA-Fase26/antes-componentes/100-texto-ajustes.png) · [125 %](../dist/QA-Fase26/antes-componentes/125-texto-ajustes.png) · [150 %](../dist/QA-Fase26/antes-componentes/150-texto-ajustes.png) · [200 %](../dist/QA-Fase26/antes-componentes/200-texto-ajustes.png) |

## Compilación y comprobaciones de código

| Comprobación | Resultado |
| --- | --- |
| TypeScript y ESLint | Correctos |
| Proyecto completo con Jest | 19 suites y 249 pruebas superadas en la compilación revisada. Los dos bancos de estrés de GPS y desbloqueos se excluyen por defecto. |
| Interfaz y atlas | Se amplían las comprobaciones de contraste, valores desconocidos, periodos visibles, rotación y movimiento reducido. |
| `expo install --check` | Dependencias compatibles con la versión instalada de Expo. |
| Expo Doctor | 20 de 20 comprobaciones. |
| APK local | Compilación Gradle correcta para ARM64 y x86_64. `apksigner` coincide con fase 25 y `zipalign` verifica alineación. |
| iOS | Introspección Expo y bundle Hermes correctos. La ejecución en iPhone requiere una compilación nativa firmada. |

[APK Android de fase 26](../dist/Terra-Uncovered-Android-Fase26.apk) · [Bundle iOS](../dist/ios-fase26/metadata.json)

El APK conserva `app.terrauncovered.mobile`, versión 1.0.2 y código 3. Su SHA-256 es `79d4df480491aa017eca1ae5b0f5f093a3f546f19965f1015f7ba0dd2161b7ad`. El tamaño pasa de 147.607.826 a 147.636.791 bytes, una diferencia de 28.965 bytes. Se leyó también el recurso monocromo directamente del APK.

## Rendimiento local

Se midieron tres arranques en frío por compilación, en el mismo perfil del emulador y con la misma base de Cork configurada para cartografía local. `am start -W` devuelve el tiempo de presentación de la actividad. Se leyó `VmRSS` cinco segundos después de cada arranque.

| Medición | Fase 25 primera pasada | Fase 26 primera pasada | Fase 25 segunda pasada | APK final |
| --- | ---: | ---: | ---: | ---: |
| Actividad Android, mediana | 2.506 ms | 1.876 ms | 1.071 ms | 1.148 ms |
| RSS del proceso, mediana | 274.364 KiB | 287.292 KiB | 303.612 KiB | 304.176 KiB |

La referencia se ejecutó primero en cada pasada. En la segunda, la diferencia fue de 77 ms y 564 KiB. La variación entre pasadas es mayor y la muestra es pequeña, así que las mediciones no establecen una mejora ni una regresión general. Las optimizaciones verificables por código y prueba son la retirada de la transición duplicada, una capa de grano menos por fila de logros y un único observador nativo de movimiento. Quedan por medir fluidez, CPU y energía en teléfonos físicos. [Primera pasada](../dist/QA-Fase26/despues/performance.json) · [Segunda pasada](../dist/QA-Fase26/final/performance.json)

## Comparación visual del APK final

| Vista | Cambios observados | Captura Android |
| --- | --- | --- |
| Icono y arranque | La brújula mantiene su composición a escala de lanzador y al iniciar. | [Icono](../dist/QA-Fase26/despues/50-icono-android.png) · [Splash](../dist/QA-Fase26/despues/51-arranque-android.png) |
| Cabecera, tipografía y botones | El nombre, la página de bienvenida y el mapa comparten tinta. Las acciones secundarias tienen un borde más definido. | [Bienvenida](../dist/QA-Fase26/despues/01-bienvenida.png) · [Mapa](../dist/QA-Fase26/despues/06-mapa-parcial.png) |
| Paneles y tarjetas | El fondo liso de las listas deja el papel grabado para la ficha. La firma de tinta aparece en el resumen. | [Diario](../dist/QA-Fase26/despues/16-diario.png) · [Resumen](../dist/QA-Fase26/despues/18-resumen-expedicion.png) |
| Selectores | La semana seleccionada aparece con una marca. Android expone el estado mediante `checkable=true` y `checked=true`. La referencia usaba `selected=true`. | [Selector](../dist/QA-Fase26/despues/48-selector.png) · [Árbol nativo](../dist/QA-Fase26/despues/48-selector.xml) |
| Formularios | El nombre y las notas tienen etiquetas persistentes. El campo enfocado queda marcado incluso con el teclado abierto. La nota de prueba se guardó localmente. | [Edición](../dist/QA-Fase26/despues/46-formulario.png) · [Campo enfocado](../dist/QA-Fase26/despues/55-formulario-foco.png) |
| Indicadores y gráfico | El eje y las barras utilizan tinta más oscura. El mes seleccionado por defecto queda visible. Al tocar septiembre se actualizan fecha, valor y barra. | [Gráfico y barra de rango](../dist/QA-Fase26/despues/49-grafico.png) · [Septiembre seleccionado](../dist/QA-Fase26/despues-accesibilidad/56-grafico-seleccionado.png) |
| Sellos | Los logros mantienen el relieve del sello con una superficie de fondo más limpia. | [Logros](../dist/QA-Fase26/despues/19-logros.png) |
| Vacío y error | Se conserva una explicación en el pasaporte vacío y se indica cómo resolver el permiso denegado. Se pudo pasar al mapa desde el error. | [Pasaporte vacío](../dist/QA-Fase26/despues/05-pasaporte-vacio.png) · [Permiso denegado](../dist/QA-Fase26/despues/03c-permiso-denegado.png) |
| Diálogos | Las opciones de privacidad de la postal mantienen nombres y ayudas legibles. Android recibió un archivo PNG en el selector nativo. | [Opciones](../dist/QA-Fase26/despues/38-opciones-postal.png) · [Selector nativo](../dist/QA-Fase26/despues/39-postal-nativa.png) |
| Texto ampliado | Los selectores pasan a varias filas sin cortar idioma ni unidad al 200 % en 320 dp. El resto de los ajustes se alcanza desplazando la página. | [100 %](../dist/QA-Fase26/despues/100-texto-ajustes.png) · [125 %](../dist/QA-Fase26/despues/125-texto-ajustes.png) · [150 %](../dist/QA-Fase26/despues/150-texto-ajustes.png) · [200 %](../dist/QA-Fase26/despues/200-texto-ajustes.png) |

El caso de movimiento cambió la preferencia del dispositivo y comprobó que la preferencia interna se guardara en SQLite. El caso háptico activó y desactivó la opción. La intensidad, cadencia percibida y respuesta con la pantalla bloqueada requieren hardware. [Ajuste de movimiento](../dist/QA-Fase26/despues/52-movimiento.png) · [Ajuste háptico](../dist/QA-Fase26/despues/53-haptica.png)

TalkBack quedó conectado al perfil de laboratorio y la pantalla de preferencias permaneció visible. La navegación completa con lectura audible y la prueba de VoiceOver quedan pendientes. [Estado del servicio TalkBack](../dist/QA-Fase26/despues-accesibilidad/54-talkback-servicio.txt) · [Preferencias con el servicio activo](../dist/QA-Fase26/despues-accesibilidad/54-talkback.png)

## Incidencia nativa detectada en las pruebas

El primer recorrido completo registró dos cierres de Android en `MLRNMapViewModule.getViewState`. La llamada existente podía alcanzar la cámara cuando su posición nativa aún era nula. El error ocurre dentro de la tarea de Android y el `catch` de JavaScript quedaba fuera de ese camino. Al redimensionar la vista se proyectan sus dimensiones a partir de la última cámara plana. Los gestos y la cámara siguen recibiendo las vistas de los eventos nativos. Se añadieron pruebas de rotación, cambio de tamaño, antimeridiano y límite Mercator. [Registro del primer recorrido](../dist/QA-Fase26/crash-buffer.txt) · [Eventos y métodos de MapLibre](https://maplibre.org/maplibre-react-native/docs/components/map/)

El APK revisado volvió al mapa tres veces tras pasar al segundo plano y abrió el atlas en orientación horizontal. SQLite conservó el esquema 13, los recuentos de celdas, viajes, huellas, premios y visitas, y la comprobación `PRAGMA quick_check` devolvió `ok`. El registro de cierres de esa pasada quedó vacío. [Mapa al volver](../dist/QA-Fase26/final/58-mapa-despues-de-suspender.png) · [Orientación horizontal](../dist/QA-Fase26/final/44-mapa-apaisado.png) · [Resultados nativos](../dist/QA-Fase26/final/result.json)

La repetición abrió la leyenda plegada, comprobó zoom, rotación, norte, filtros y pantalla completa, y reinició el mapa sin conexión. Las dos comprobaciones pasaron y sus recuentos de progreso se conservaron. [Leyenda](../dist/QA-Fase26/final-reintento/32-leyenda.png) · [Atlas sin conexión](../dist/QA-Fase26/final-reintento/27-sin-conexion.png) · [Resultados de la repetición](../dist/QA-Fase26/final-reintento/result.json)

## Estado de los bloques

| Bloque | Estado comprobado | Validación pendiente |
| --- | --- | --- |
| 004 Marca | Marca y arranque visibles en Android, recurso temático compilado. | Apariencia iOS y máscaras de lanzador en otros dispositivos. |
| 005 Paleta | Contraste medido en los pares de interfaz e inspección de capturas nativas. | Comprobación en pantallas físicas. |
| 006 Tipografía | Tamaños Android 100, 125, 150 y 200 % en preferencias, con composición adaptable. | Tipografía y Dynamic Type en iPhone. |
| 007 Iconos | Pictogramas, sellos y selectores revisados en Android y roles inspeccionados. | Orden y pronunciación completos con lectores. |
| 008 Diseño | Documentación y catálogo con ejemplos de producción. | Consistencia visual en iPhone. |
| 009 Componentes | Botones, selector, cuaderno, gráfico y diálogo usados en Android con datos aislados. | Prueba nativa iOS y algunos estados infrecuentes de descarga. |
| 010 Retroalimentación | Carrera del observador, preferencia local y ajuste de háptica comprobados. | Pulso real, consumo, lectura audible y verificación iOS. |

Para una posible distribución conviene repetir los recorridos con iPhone, Android físico y lectores de pantalla. El tamaño del sistema al 200 %, la vibración y la vuelta desde segundo plano son las pruebas prioritarias.
