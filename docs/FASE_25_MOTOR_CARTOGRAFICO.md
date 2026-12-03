# Fase 25 · Motor cartográfico

## Base de trabajo

La rama `fase25/motor-cartografico` partió de `ca682f8`, conservado en `checkpoint/fase25-antes-de-sincronizar`. La integración `aed8bdc` incorpora `4bb5d48` y conserva los commits `4cf178d`, `9369935`, `a37e1ff` y `b79fc97`, así como los informes y la evidencia local de las fases 22 a 24. Tras el merge pasaron las 29 pruebas iniciales de atlas, posición, interfaz y mapas offline. [Fase 22](FASE_22_ARQUITECTURA_Y_OPTIMIZACION.md) · [Fase 23](FASE_23_GPS_NIEBLA_Y_EXPLORACION.md) · [Fase 24](FASE_24_GEOGRAFIA_Y_DESBLOQUEOS.md)

## Motor y fuentes

Expo 58.1.1, React Native 0.88.1 y MapLibre React Native 11.5.1 con la arquitectura nueva siguen siendo la base. Se mantuvieron el estilo v8, la proyección Web Mercator y las fuentes de datos de cada modo. El atlas mundial usa GeoJSON Natural Earth local. El estilo en línea lee teselas vectoriales OpenFreeMap/OpenMapTiles y elevación Mapzen Terrarium. Los paquetes regionales son MBTiles vectoriales. Los catálogos de geografía y lugares son SQLite separados. Se conservó la atribución en el mapa y el acceso a las fuentes y licencias. [API nativa de MapLibre](https://maplibre.org/maplibre-react-native/docs/components/map/) · [OpenFreeMap](https://openfreemap.org/quick_start/) · [Esquema de OpenMapTiles](https://openmaptiles.org/docs/schema/) · [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)

El mapa sigue trabajando de 0 a 20. Web Mercator recorta en ±85,05112878° y magnifica las superficies de latitudes altas. El antimeridiano se trata con ventanas envueltas para la niebla y los marcadores. Las estadísticas conservan sus áreas geográficas. La barra de escala estima distancias a la latitud del centro con formato métrico o imperial. Los catálogos incluyen territorios especiales y dependencias, con límites y topónimos dependientes de la escala y de la fuente.

## Orden y dirección visual

El papel, la vegetación, el agua interior, el sombreado, los caminos, los edificios y las etiquetas de detalle quedan bajo la máscara opaca. El océano, las fronteras principales y las grandes referencias se dibujan por encima. Natural Earth aporta el océano generalizado del atlas básico en todos los zooms. El vector en línea y regional utiliza los polígonos `ocean` disponibles después del cambio de escala. Los polígonos oceánicos de OpenMapTiles se cortan para renderizar, por lo que sus contornos pueden mostrar costuras a escalas intermedias. Las simplificaciones de dibujo conservan aparte las geometrías que acreditan viajes, lugares y premios. [Esquema de agua de OpenMapTiles](https://openmaptiles.org/docs/schema/#water)

Se conservó la paleta con niebla gris parduzca `#89837A`, premio sepia `#C6B598` y papel físico `#E8D7B3`. La textura original se reutiliza como patrón de fondo y en la niebla. Los caminos distinguen autopistas, troncales, primarias, secundarias, locales, senderos, líneas férreas y puentes mediante escala y grabado. Las ciudades y las calles van ganando peso a partir de sus zooms de lectura. Los edificios siguen siendo siluetas planas. Las fronteras de juego conservan el trazo discontinuo. Las fronteras oficiales y disputadas tienen trazos diferenciados. Se evita superponer el trazo mundial y la línea nacional de teselas en el mismo intervalo de zoom.

Los rótulos rasterizados de continentes y océanos siguen usando las imágenes locales originales. En Android, una prueba con símbolos nativos dio demasiado peso al contorno claro de esos PNG. Se recuperó su tinta oscura y se redujo su tamaño. Se actualizan al cambiar de tramo de escala o de idioma. MapLibre resuelve las colisiones de las etiquetas vectoriales en línea. Las referencias rasterizadas se limitan a posiciones y escalas fijas. Los nombres vectoriales usan Noto Serif y Noto Sans Italic, con traducción del proveedor cuando existe y el nombre disponible como respaldo. El estilo regional elimina glyphs y etiquetas de teselas y conserva las referencias locales y los iconos incorporados. El cambio de idioma reemplaza las etiquetas de su capa. Las fronteras se activan desde su propia capa y el estilo base conserva sus fuentes. [Glyphs en la especificación](https://maplibre.org/maplibre-style-spec/glyphs/) · [Licencia de Noto](https://github.com/notofonts/noto-fonts/blob/main/LICENSE)

El relieve de Mapzen emplea elevaciones reales en Terrarium, iluminación cartográfica de 315° y mayor intensidad regional. Se atenúa hasta desaparecer antes del detalle máximo de calle. Se evaluaron curvas vectoriales precomputadas, generación a partir de DEM y paquetes locales. La generación es posible, pero requiere reproyectar y unir teselas de elevación, tratar bordes y distintos orígenes, preparar escalas e incorporar una fuente que pueda mantenerse globalmente. Se conserva el hillshade vigente. `atlasContours.ts` simplifica polígonos de fronteras y premios. [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) · [Licencias de las fuentes de elevación](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) · [Hillshade en MapLibre](https://maplibre.org/maplibre-style-spec/layers/#hillshade)

## Cámara, consultas y controles

| Componente | Hallazgo y cambio |
| --- | --- |
| Estilo y cámara | La clave del mapa incluía idioma, fronteras y estados de conectividad que compartían estilo. Ahora depende de la fuente efectiva y del intento de recuperación. La reconstrucción parte de la vista actual. La cámara libre deja de autocentrarse tras la intervención del usuario. El seguimiento filtra pequeñas oscilaciones y el rumbo usa desplazamientos de GPS con calidad suficiente. |
| Posición y escala | La validación remota se aplica también al punto del usuario. Se descartan valores fuera de rango y fechas inválidas, y se representa una posición antigua sin precisión ni rumbo. El norte mantiene centro y zoom. La escala evita resultados inválidos y reduce su anchura en pantallas estrechas. |
| Niebla | La máscara de premio solo se usa con los límites, la geometría física y el conjunto recortado que le corresponden. Al resolver una vista nueva se conserva la cobertura física disponible. Las respuestas obsoletas de lugares y señales físicas dejan de sustituir la vista actual. |
| Atlas offline | Se selecciona por el centro asentado real, incluso cuando aún se puede reutilizar la consulta visual. En solapamientos se conserva el archivo actual mientras su cobertura contiene ese centro. Una selección explícita tiene prioridad. Se excluyen los archivos que fallaron durante la sesión. La cartografía detallada local solo existe para las regiones descargadas y el caché ambiental se conserva limitado a 32 MiB. |
| Panel y modos | Los modos de exploración, recorrido real y territorios conservan la separación de superficies. Recorrido real mantiene activas las huellas y retira premios y marcadores. La leyenda se puede desplegar desde las opciones. La ficha distingue selección manual y territorio obtenido mediante una ubicación con precisión suficiente. El porcentaje sigue procediendo del motor de la fase 24. |
| Pantalla completa | Continúan visibles brújula, zoom, localización, salida, escala, atribución y capas activas. La entrada queda junto a las opciones de vista. Los controles compactos comparten fila con el acceso a las opciones cuando hay anchura suficiente. |
| Marcadores | En el mapa se consultan por vista ampliada, en dos bandas si se cruza el antimeridiano. Se agrupan en MapLibre y la búsqueda y edición permanecen disponibles en el libro. El libro consulta sus datos al abrir la lista y usa `FlatList`. Los cambios actualizan la capa. La selección de un marcador desde otro lugar consulta su identificador directamente. |
| Diario y exportación | El diario comparte los recursos del atlas. Las postales continúan usando un estilo local de Natural Earth. El trabajo específico de las postales está previsto en la fase 30. |

La revisión incluyó todos los módulos de `src/maps`, los repositorios de lectura, las preferencias y las pruebas relacionadas. Las acciones de cámara y los filtros se mantienen en el flujo de presentación. El registro de GPS, el radio, el esquema SQLite, las reglas de premios, las copias y las coordenadas históricas conservan su propio flujo. La primera prueba nativa detectó que el puente Android de MapLibre 11.5.1 esperaba un array al recibir `icon-padding`. Se retiró ese ajuste de las capas dinámicas y se usa el valor predeterminado del motor.

## Rendimiento medido

El banco de almacenamiento alterna el código previo de `aed8bdc` y la consulta actual en la misma conexión SQLite. En cada tamaño se hicieron siete lecturas por versión y se cotejaron las huellas en el mismo orden. Se mantuvieron 240 huellas en la ventana muestreada y el resto se dispersó por el mundo. La consulta nueva fuerza una búsqueda de rango por cada prefijo visible y ordena los candidatos obtenidos. La anterior podía recorrer el índice entero para aprovechar su orden. [Datos de la comparación](../dist/QA-Fase25/storage-comparison.json)

| Huellas sintéticas | Lectura previa, mediana | Lectura actual, mediana | Máscara actual, mediana | SQLite |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 2,413 ms | 2,113 ms | 197,909 ms | 1.015.808 B |
| 10.000 | 17,694 ms | 2,394 ms | 243,630 ms | 1.818.624 B |
| 100.000 | 748,169 ms | 2,103 ms | 191,927 ms | 10.014.720 B |
| 1.000.000 | 7.098,839 ms | 1,196 ms | 108,537 ms | 92.901.376 B |

Las cuatro bases dieron `quick_check=ok`. La composición produjo 9.961 B de GeoJSON en los cuatro casos. El proceso de Node registró entre 235 y 238 MiB de RSS al comprobar la base. Las medianas de composición variaron con la carga. Los datos no representan un historial de un millón de huellas dentro de la misma ciudad ni el tiempo de dibujo de la GPU.

| Marcadores sintéticos | Cargar todos, mediana | Cargar la vista, mediana | Filas en la vista |
| ---: | ---: | ---: | ---: |
| 10 | 0,033 ms | 0,023 ms | 10 |
| 100 | 0,234 ms | 0,026 ms | 10 |
| 1.000 | 2,394 ms | 0,078 ms | 10 |
| 10.000 | 25,338 ms | 0,537 ms | 10 |

Con 10.000 marcadores, el JSON de las filas pasó de 1.145.766 a 1.003 B al cargar esa vista. En escala mundial el alcance puede incluir todos los marcadores y la capa nativa los agrupa. Abrir la libreta permite buscar en todo el conjunto y carga las filas visuales a demanda mediante la lista virtualizada. [Banco de prueba](../scripts/qa/benchmark-atlas-storage.cjs)

El banco anterior de H3 y niebla mide además 1.000, 10.000, 100.000 y 1.000.000 celdas históricas, con cargas locales densas y recorridos de prueba. Los resultados incluyen CPU, tiempos por escala, bytes de geometría, disco y muestras del montón. Las uniones locales pueden superar un segundo en la muestra más densa. Los dos bancos usan SQLite y geometría en Windows. El emulador Android usa renderizado por software. Las mediciones de escritorio y emulador no permiten establecer FPS, batería o radio en un teléfono. [Banco H3 antes de la fase](../dist/QA-Fase25/fog-before.json) · [Banco H3 después de los cambios](../dist/QA-Fase25/fog-after.json)

## Reproducir

Ejecuta estos comandos desde el proyecto. El banco de almacenamiento crea un SQLite sintético temporal. Las capturas usan un perfil secundario identificado explícitamente como `TerraPhase16QA` en el emulador de pruebas. Los premios y marcadores de las muestras son sintéticos. Sus coordenadas públicas, las teselas, el modelo de elevación y la imagen del motor son reales.

```powershell
. .\scripts\windows-env.ps1
.\scripts\check-project.ps1
node --expose-gc scripts/qa/benchmark-atlas-storage.cjs aed8bdc
node --expose-gc scripts/benchmark-fog.cjs
.\scripts\build-android.ps1 -Target Apk -Offline -PreviousApk .\dist\Terra-Uncovered-Android-Fase24.apk
.\scripts\prepare-ios.ps1 -Output dist/ios-fase25
```

Para obtener las muestras de las pruebas, configura `TERRA_ATLAS_VISUAL_FIXTURES` con una carpeta vacía y ejecuta `npm test -- --runInBand tests/unlockIntegration.test.ts`. El script adicional de escenarios prepara Europa, Tarragona, Alpes, costa, océano y marcadores. Instala cada APK en el mismo emulador y ejecuta las capturas con la misma carpeta de muestras, orientación y tamaño. [Escenarios adicionales](../dist/QA-Fase25/prepare-scenarios.cjs) · [Capturas nativas](../scripts/qa/android-atlas.ps1) · [Controles y persistencia](../scripts/qa/android-atlas-controls.ps1)

## Verificación y límites

- **Comprobaciones del proyecto.** TypeScript, ESLint, `expo install --check` y los 20 controles de Expo Doctor pasaron. Jest completó 230 pruebas de 19 suites con los bancos territoriales activados. El banco optativo de la cola GPS se dejó fuera de esa ejecución. Las pruebas cubren el orden de capas, océano offline, posiciones inválidas, rumbo, preferencias, antimeridiano, márgenes de vista, catálogo, copias, GPS y persistencia.
- **Android.** Se compiló la versión `release` para ARM64 y x86_64. Se verificaron la alineación del APK y la firma de pruebas usada en la fase 24. La instalación en el mismo emulador aceptó la actualización. SHA-256 `B7E91E4003079AABB98D7945CC641969E5FD1FCA02230A4886CBB1718F70B0A9`. [APK Android](../dist/Terra-Uncovered-Android-Fase25-Final.apk)
- **iOS.** Expo validó identificador y modos de ubicación y exportó el bundle Hermes. Quedan la compilación nativa firmada, la ejecución, las zonas seguras y las pruebas de MapLibre en iPhone. [Instalación para iPhone](INSTALAR_IPHONE_WINDOWS.md)
- **Alcance offline.** Se verificaron el atlas básico y las pruebas de selección regional y estilo MBTiles. Las descargas explícitas siguen limitadas a 3.000 teselas y 50 MB por región. El ensayo nativo de dos paquetes superpuestos queda pendiente. La fase 19 conserva una prueba nativa de descarga y lectura de un paquete en Cork. [Condiciones de OpenFreeMap](https://openfreemap.org/tos/) · [Prueba regional anterior](FASE_19_ANDROID_IOS.md)

La muestra densa de recompensas incluyó 50 zonas y 258 premios nacionales. La composición registró 220 y 1.375 ms en frío, y 11 y 526 ms con caché respectivamente. En 24 vistas, la muestra de 2.878 lugares públicos devolvió como máximo 23 por vista. La caché reduce el coste de lectura repetida. La unión fría de muchos premios sigue teniendo un coste visible. [Banco de premios y lugares](../dist/QA-Fase25/territorial-landmarks.json)

## Capturas reales en Android

Se reprodujeron 27 vistas desde las mismas bases sintéticas en un emulador de 720 × 1.280. Las 27 conservaron los recuentos de celdas, huellas, premios y expediciones al abrir el atlas. Las comparaciones mantienen coordenadas, zoom y datos de entrada. La fase 24 es la referencia de las imágenes anteriores. La primera galería de fase 25 conserva el recorrido de ajustes visuales y la galería final repite las vistas que muestran los retoques de tipografía y controles. [Recuentos Android](../dist/QA-Fase25/despues/android-atlas.json)

| Escenario | Fase 24 | Fase 25 |
| --- | --- | --- |
| Mundo desconocido | [Antes](../dist/QA-Fase25/antes/00-world-unknown.png) | [Ahora](../dist/QA-Fase25/despues-final/00-world-unknown.png) |
| Europa | [Antes](../dist/QA-Fase25/antes-extra/14-europa.png) | [Ahora](../dist/QA-Fase25/despues-final/14-europa.png) |
| Irlanda, país desbloqueado | [Antes](../dist/QA-Fase25/antes/07-ireland.png) | [Ahora](../dist/QA-Fase25/despues/07-ireland.png) |
| Cork, grupo desbloqueado | [Antes](../dist/QA-Fase25/antes/04-cork-group.png) | [Ahora](../dist/QA-Fase25/despues/04-cork-group.png) |
| Cork City, calles y edificios | [Antes](../dist/QA-Fase25/antes/05-cork-local.png) | [Ahora](../dist/QA-Fase25/despues-final/05-cork-local.png) |
| España | [Antes](../dist/QA-Fase25/antes/13-spain.png) | [Ahora](../dist/QA-Fase25/despues/13-spain.png) |
| Cataluña, región desbloqueada | [Antes](../dist/QA-Fase25/antes/12-catalonia-award.png) | [Ahora](../dist/QA-Fase25/despues/12-catalonia-award.png) |
| Tarragona | [Antes](../dist/QA-Fase25/antes-extra/15-tarragona.png) | [Ahora](../dist/QA-Fase25/despues/15-tarragona.png) |
| Reus | [Antes](../dist/QA-Fase25/antes/10-reus.png) | [Ahora](../dist/QA-Fase25/despues/10-reus.png) |
| Alpes, relieve Terrarium | [Antes](../dist/QA-Fase25/antes-extra/17-alps.png) | [Ahora](../dist/QA-Fase25/despues-final/17-alps.png) |
| Costa de Kinsale | [Antes](../dist/QA-Fase25/antes-extra/21-coastal-detail.png) | [Ahora](../dist/QA-Fase25/despues/21-coastal-detail.png) |
| Huella física en Cork | [Antes](../dist/QA-Fase25/antes/02-cork-tracks.png) | [Ahora](../dist/QA-Fase25/despues-final/02-cork-tracks.png) |
| Atlántico, atlas básico a zoom 16 | [Antes](../dist/QA-Fase25/antes-extra/20-atlantic-offline-local.png) | [Ahora](../dist/QA-Fase25/despues-final/20-atlantic-offline-local.png) |
| Marcadores sobre Cork | [Antes](../dist/QA-Fase25/antes-extra/22-cork-markers.png) | [Ahora](../dist/QA-Fase25/despues-final/22-cork-markers.png) |

En el par oceánico de zoom 16, el píxel de control cambió de `143,135,124` a `146,159,159`. En la muestra de costa básica se conserva el contorno generalizado de Natural Earth. El relieve, las calles y los premios tienen muestras separadas. MapLibre guardó cinco entradas de glyphs durante la prueba Android. Los nombres locales siguen sujetos al nivel de zoom, colisiones y cobertura. [Escala mundial sin conexión](../dist/QA-Fase25/despues/18-atlantic-offline-world.png) · [Escala continental](../dist/QA-Fase25/despues/25-atlantic-offline-continental.png) · [Escala regional](../dist/QA-Fase25/despues/19-atlantic-offline-regional.png)

Se comprobaron los tres modos y el cambio del interruptor de fronteras sin mover la cámara. En pantalla completa se verificaron la entrada, los botones de zoom, un gesto de pinza con rotación, el retorno a norte sin cambiar el zoom y la salida con Atrás. Las capturas usan la misma posición inicial en Cork. [Leyenda](../dist/QA-Fase25/controles/legend.png) · [Recorrido real](../dist/QA-Fase25/controles/physical.png) · [Territorios](../dist/QA-Fase25/controles/territories.png) · [Pantalla completa](../dist/QA-Fase25/controles-verificados/fullscreen.png)

En el APK final se creó, buscó, editó y borró un marcador a través de la interfaz. Los tres marcadores originales de la muestra permanecieron y el mapa recuperó la vista al volver de segundo plano. Los recuentos de celdas, huellas, premios, visitas, expediciones y puntos de ruta coincidieron antes y después. [Libreta](../dist/QA-Fase25/marcadores-final-tercera/marker-book.png) · [Editor](../dist/QA-Fase25/marcadores-final-tercera/marker-editor.png) · [Persistencia y recuperación](../dist/QA-Fase25/marcadores-final-tercera/controls.json)

Las nueve vistas repetidas en el APK final conservaron los cuatro recuentos. Al apagar la conectividad del emulador, una muestra que usaba cartografía en línea cambió automáticamente a Natural Earth y mantuvo visible el Atlántico a zoom 16. Al terminar se restauró la conectividad previa del emulador. [Nueve vistas finales](../dist/QA-Fase25/despues-final/android-atlas.json) · [Modo avión](../dist/QA-Fase25/sin-red/26-atlantic-online-local.png)

En las dos trazas de Android, `gfxinfo` registró 24 y 45 fotogramas de interfaz, con medianas de 150 y 13 ms respectivamente. La carga del emulador y el recorrido previo de la interfaz fueron distintos. Estas cifras quedan como evidencia del ensayo y la comparación controlada es la lectura de SQLite. La captura inicial de memoria incluyó otros procesos. El script actual obtiene el PID del perfil de pruebas para futuras mediciones comparables. [Traza anterior](../dist/QA-Fase25/rendimiento-base/gfxinfo.txt) · [Traza final](../dist/QA-Fase25/marcadores-final-tercera/gfxinfo.txt)

Los resultados y límites de cada bloque 021–035 están en el plan maestro. El bloque 096 sigue aplazado. La verificación adicional debe priorizar un Android modesto y un iPhone, con gestos rápidos, desplazamientos GPS, cambio de orientación, memoria y batería. Para curvas de nivel, el siguiente ensayo apropiado es un paquete regional opcional con DEM identificado, atribución, teselas preparadas por escala y medición de memoria, descarga y dibujo. [Estado de los quince bloques](PLAN_MAESTRO_100_BLOQUES.md#evidencia-local-de-los-quince-bloques-cartográficos)
