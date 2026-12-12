# Fase 38 — Atlas cartográfico

La rama `fase38/rediseno-cartografico` integra la fase 36 (GPS, `95390df`) y la fase 37 (sistema editorial y estudio de diseño, `0367866`). El punto de restauración conjunto es `75167af`. El Atlas editorial combina pergamino, tinta, azul mineral, verde oliva y un sello terracota para la posición.

## Auditoría y resolución

| Impacto | Hallazgo | Resolución |
| --- | --- | --- |
| Alto | Los glifos cartográficos dependían de un dominio separado del proveedor de teselas. Una fuente del sistema de React Native no resuelve los glifos del estilo. | OpenFreeMap sirve Noto Sans Regular, Bold e Italic. Se conserva la tipografía editorial en la interfaz y los rótulos rasterizados que ya trae el atlas. |
| Alto | Un segmento geodésico cerca del antimeridiano podía abrir una línea artificial si una vista global usaba Greenwich como referencia de todo el anillo. | El anillo se construye alrededor de su propio punto final. La máscara puede utilizar ambas copias del anillo en un recorte amplio y el contorno mantiene su forma en vistas locales. |
| Alto | Los resultados asíncronos de la consulta de agrupaciones podían animar la cámara tras otro gesto. Una lectura aproximada también podía conservar el nivel de calle. | Los gestos invalidan peticiones de cámara anteriores y liberan el seguimiento visual. Una lectura imprecisa se encuadra a menor zoom. Los comandos válidos cruzan el antimeridiano por la copia cercana. |
| Medio | La máscara cubría también el relieve; había poco contexto nacional y regional para una persona sin progreso. | Una capa de sombreado real de baja intensidad queda sobre la máscara. Fronteras, capitales, algunas ciudades y regiones cambian de prioridad por escala. |
| Medio | El color era la distinción principal entre recompensa territorial y terreno GPS. Las acciones de búsqueda y capas no compartían el sistema editorial. | Trama original en la recompensa, área física con tinta limpia, borde de niebla difuminado y panel con leyenda. Búsqueda directa y controles de capas del sistema 2.0. |
| Medio | Reapertura en zonas densas puede tardar debido a las geometrías históricas. | Se conserva el presupuesto de teselas y vértices, las interrupciones entre lotes y la caché incremental. La vista general usa un nivel entero para reutilizar su consulta durante el zoom. Sigue pendiente medir esta carga en dispositivos. |

## Fuentes cartográficas y recursos

| Recurso | Uso y alcance | Licencia, atribución y alternativa |
| --- | --- | --- |
| OpenStreetMap mediante OpenFreeMap y el esquema OpenMapTiles | Teselas vectoriales para costas, calles, ríos, vegetación, edificios, límites y topónimos. No requiere clave. Las peticiones reflejan las teselas de la vista. | Se muestran las atribuciones del proyecto, OpenMapTiles y OpenStreetMap. OSM se distribuye bajo ODbL. OpenFreeMap publica sus condiciones y la atribución que requiere. Si falla, se utiliza la cartografía local. [OpenStreetMap](https://www.openstreetmap.org/copyright) · [OpenFreeMap](https://openfreemap.org/quick_start/#attribution) · [OpenMapTiles](https://openmaptiles.org/) |
| Noto Sans en glifos PBF de OpenFreeMap | Regular, Bold e Italic en el endpoint del mismo proveedor. El rango 0–255 de las tres variantes respondió HTTP 200. Las etiquetas conservan el nombre local cuando faltan traducciones. | Las familias Noto se distribuyen con SIL OFL. No se presupone que todos los rangos y escrituras estén disponibles. Los dos idiomas traen rótulos mundiales locales independientes de los PBF. [Noto](https://github.com/notofonts/latin-greek-cyrillic/blob/main/OFL.txt) |
| Natural Earth 1:110m incorporado | Costa, océano y polígonos mundiales incluso sin Internet. Su escala está pensada para visión general; la costa local puede simplificar islas y estuarios. | Dominio público y crédito visible. El estilo local básico solo contiene fuentes GeoJSON. [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) |
| Mapzen Terrain Tiles Terrarium | Muestreo de modelos de elevación reales. Se representa en 2D entre zoom 3,5 y 15 y se atenúa a nivel de calle. Sin curvas de nivel sintéticas. | Créditos de Tilezen y de las fuentes subyacentes del DEM. La composición, resolución y precisión varían geográficamente. Alternativa offline sin elevación. [Registro del conjunto de datos](https://registry.opendata.aws/terrain-tiles/) · [Atribución de Tilezen](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| Paquete MBTiles regional instalado | Carga local con el esquema de OpenMapTiles. El detalle depende de cobertura y zoom almacenado. Se reutiliza `mbtiles://` de la aplicación. | La descarga manual ya existente queda limitada a 3.000 teselas, 50 MB por descarga y solicitudes secuenciales con el agente identificador de Terra. No se descargan DEM, glifos ni paquetes automáticamente. Las reglas se deben revisar antes de distribuir. [Condiciones de OpenFreeMap](https://openfreemap.org/tos/) |

El atlas no guarda una segunda copia del progreso para dibujar offline. El mundo incluido, el paquete instalado y la cartografía disponible en la caché nativa son recursos cartográficos. Los registros GPS, premios, marcadores y recorridos se leen localmente desde sus repositorios actuales. Las exportaciones protegidas `.terra`, el workflow `.github/workflows/ios-personal.yml`, `scripts/build-ios-unsigned.sh` y los identificadores `app.terrauncovered.mobile` conservan sus contratos. La configuración pública indica 1.1.1 y build iOS 6. La introspección de Expo confirmó las descripciones de ubicación y `UIBackgroundModes = [location]`. El identificador efectivo y el equipo usados por Sideloadly se comprueban en el teléfono del propietario antes de instalar encima, con una copia `.terra` previa.

## Capas y escalas

El orden se aplica en `atlasStyle.ts` y `ExplorationMap.tsx`.

1. Papel, costa general, vegetación, agua continental, caminos, ferrocarriles, edificios y texto de detalle.
2. Máscara opaca con grano; sepia y trama de recompensa; borde difuminado y transiciones de la zona nueva.
3. Relieve general, océanos y costa vectorial, fronteras y texto geográfico de referencia. El océano se pinta sobre la niebla terrestre y el relieve. El agua interior, los edificios y los nombres locales aparecen en áreas reveladas.
4. Resúmenes de recorridos GPS, territorios seleccionados y marcadores consultados por área. La posición va al final. Las tarjetas y paneles se dibujan en React Native.

| Escala | Zoom | Densidad |
| --- | --- | --- |
| Mundial | 0–3,5 | Silueta de continentes, océanos, fronteras mayores, países cuando hay espacio y puntos dorados de progreso. |
| Nacional | 3,5–7 | Países, provincias o regiones disponibles, capitales, sombras topográficas y transición a costa vectorial. |
| Regional | 7–12,5 | Relieve, ciudades de referencia con prioridad de rango, centros revelados, carreteras y zonas de recompensa. |
| Local | 12,5–20 | Calles, edificios, senderos, puentes y POI en zonas reveladas. Precisión GPS y marcadores propios. |

Los umbrales de las cuatro escalas están en `atlasScales.ts`. Algunas capas se solapan y se atenúan durante la transición. La disponibilidad de una capa depende de la cobertura y de lo que entregue el esquema vectorial. El estilo usa colisiones de símbolos de MapLibre, halos y jerarquía tipográfica. Los rótulos locales son independientes del esquema claro/oscuro de controles. Se mantiene una paleta cartográfica fija para que un cambio de tema no regenere el estilo ni cambie la lectura del terreno.

## Niebla y estados

Las huellas GPS y las celdas históricas se recortan por teselas visibles. `territoryGeometry.ts` une el contorno; `fog.ts` compone la máscara inversa opaca y omite los bordes de los bloques. `FogLayers.tsx` aplica grano a la máscara y usa `line-blur` en la transición del borde real. El velo visual no modifica el radio físico inicial de 40 m, la superficie, las estadísticas ni las recompensas. Las geometrías densas conservan los límites ya existentes y muestran el resumen si falta detalle de huella.

- **Desconocido.** Niebla opaca gris parduzca. Solo se ven referencias de orientación y relieve general.
- **Desbloqueado.** Tinta en sepia y trama diagonal bajo una transparencia controlada. Su diferencia con el terreno físico es perceptible sin depender solo del color.
- **Recorrido con GPS.** Papel limpio, caminos y nombres con contraste. La geometría física prevalece dentro del territorio premiado.
- **Recuerdos y visitas declaradas.** Los tokens visuales y las capas de marcadores admiten futuras superposiciones independientes. No hay marcadores ficticios, importación de fotos ni nuevos permisos.

El desvanecimiento cotidiano afecta solo a la diferencia nueva de la revisión. El desbloqueo territorial reutiliza la animación acotada existente. Se respetan movimiento reducido, preferencias y supresión de efectos durante desplazamientos motorizados. Para el antimeridiano se prueban los dos recortes de un tramo cruzado y la ausencia de cobertura en Greenwich. El atlas utiliza Web Mercator hasta aproximadamente ±85,0511°; no representa los polos exactos.

Se optó por instrucciones de estilo nativas, polígonos y una línea difuminada. Una máscara por raster requeriría mantener mapas de alfa, resolver sus costuras y invalidar texturas por zoom y revisión. Se evita un shader propio o un segundo motor dedicado. [Especificación de MapLibre](https://maplibre.org/maplibre-style-spec/layers/) · [Fuentes MapLibre](https://maplibre.org/maplibre-style-spec/sources/)

## Cámara, posición y controles

La apertura utiliza el encuadre guardado y admite una lectura inicial reciente cuando aún no hay vista propia. El usuario conserva los gestos de desplazamiento, doble toque, pellizco y giro. La libre navegación tiene prioridad sobre el seguimiento visual y sobre respuestas asíncronas anteriores. El recentrado cambia a una escala compatible con la precisión; una posición precisa conserva el zoom de detalle que ya se estaba usando. El seguimiento del rumbo requiere muestras recientes que superen su incertidumbre y las validaciones anteriores de velocidad. Las acciones de cámara no escriben ningún descubrimiento.

El indicador distingue un sello terracota para GPS preciso, un anillo azul mineral para una lectura aproximada y un anillo gris para una lectura recordada. El anillo geodésico representa la incertidumbre disponible hasta 100 km; a escalas muy lejanas se muestra únicamente el sello. Una lectura recordada no muestra rumbo, incertidumbre actual ni recentrado continuo. La posición aparece también sin teselas.

El panel de capas reutiliza el modal, selectores y estados del sistema editorial. Las opciones existentes de exploración, huella física y territorios conservan su semántica. Los accesos de búsqueda, brújula, zoom, localización, pantalla completa, territorios y marcadores siguen conectados a sus acciones. El panel inferior existente conserva su modo compacto y desplegable. La vista local, el proveedor fallido y los permisos insuficientes tienen estados de lectura y recuperación separados. Cada plataforma conserva la captura central aunque no se muestre la vista nativa.

## Rendimiento y evidencia

Las cuatro escalas comparten fuentes y estilo. El GPS no reconstruye el estilo. Las peticiones de lugares se actualizan con el encuadre asentado y las de niebla se limitan a un intervalo y a las teselas visibles. Se reutilizan las máscaras del caché, las entradas sin cambios y el presupuesto original de geometría. El contorno difuminado se renderiza con la fuente que ya contiene el borde, y el efecto nuevo temporal usa solo la diferencia de la revisión.

`node scripts/benchmark-fog.cjs` en Node 22.23.5 y SQLite local produjo estas medianas con siete lecturas por vista y un juego sintético. Se trata de tiempo de proceso de consulta y geometría en el PC, no de FPS, tiempo de fotograma ni batería.

| Celdas | SQLite, bytes | Resumen, ms | Vista urbana fría, ms | Integridad |
| ---: | ---: | ---: | ---: | --- |
| 1.000 | 495.616 | 0,1 | 129,1 | ok |
| 10.000 | 2.138.112 | 0,1 | 255,5 | ok |
| 100.000 | 19.050.496 | 0,1 | 964,7 | ok |
| 1.000.000 | 189.116.416 | 0,0 | 890,7 | ok |

Actualización incremental, 240 observaciones: mediana 0,6 ms y p95 3,6 ms. Procesamiento de 3.600 muestras de GPS sintético: mediana 0,3 ms y p95 1,3 ms. El coste urbano frío sigue siendo relevante con históricos densos. La carga incremental no equivale al coste inicial de abrir una vista. Las cifras dependen del conjunto y del ordenador y no son un compromiso de latencia.

### Capturas cartográficas

Las capturas de esta carpeta se renderizaron con MapLibre GL JS 5.6.1, Chrome y las fuentes de producción. Se utilizaron rutas sintéticas de 40 m y una recompensa artificial para probar superposición. La base personal queda fuera del escenario. Las capturas son de las capas del atlas y no representan los controles React Native.

- [Mundo vacío](capturas-fase38/mundo.png), [Francia nacional](capturas-fase38/nacional.png), [Condado de Cork](capturas-fase38/condado.png) y [Cataluña](capturas-fase38/cataluna.png).
- [Cork anterior](capturas-fase38/anterior.png), [Cork con recompensa y ruta](capturas-fase38/cork.png), [Reus](capturas-fase38/reus.png) y [Londres](capturas-fase38/metropoli.png).
- [Alpes](capturas-fase38/alpes.png), [Canarias](capturas-fase38/islas.png), [Atlántico](capturas-fase38/oceano.png), [Svalbard](capturas-fase38/polo.png), [Antimeridiano](capturas-fase38/antimeridiano.png) y [vista mundial local ampliada](capturas-fase38/local.png).

MapLibre llegó al estado inactivo en los 14 encuadres sin declarar errores. Se repitió la vista local con los dos dominios cartográficos bloqueados. En la primera pasada, el relieve era demasiado fuerte y apareció una banda falsa en una prueba de recorte amplio del antimeridiano. Se corrigieron y se repitieron los encuadres. El perfil visual de terreno y los casos del navegador no prueban el GPS, el motor iOS, el lector MBTiles nativo ni los controles del teléfono.

### Archivos principales

- `src/maps/atlasStyle.ts`, `atlasScales.ts`, `atlasDetail.ts`, `atlasLabels.ts`, `atlasPalette.ts` y `AtlasReferenceLayers.tsx` contienen la composición y las fuentes del estilo.
- `src/maps/FogLayers.tsx`, `fogAppearance.ts`, `territoryGeometry.ts` y `assets/atlas-symbols/reward-hatch.png` contienen la presentación y la corrección del recorte.
- `src/maps/ExplorationMap.tsx`, `AtlasPositionLayer.tsx`, `positionOverlay.ts`, `atlasCamera.ts`, `AtlasOptions.tsx`, `LandmarkLayer.tsx` y `ExplorationOverview.tsx` controlan ubicación visible, cámara, agrupaciones, panel y resumen.
- `src/components/v2/Surfaces.tsx` adapta la orientación del panel y `src/i18n/mapView.ts` contiene sus textos ES/EN. `mapPresentation.ts` y `useMapPresentation.ts` exponen los eventos visuales.
- `tests/atlas.test.ts`, `tests/atlasCamera.test.ts` y `tests/fog.test.ts` cubren el orden de capas, el paquete local, posición, cámara y cruce del antimeridiano. Los siete documentos de producto incorporan las decisiones y validaciones cruzadas.

### Prueba nativa Android

Se compiló un APK independiente x86_64 con Gradle y firma local de pruebas. Para esta compilación Expo necesitó acotar en el entorno local el patrón de búsqueda de rutas de Java y Ninja necesitó una carpeta CMake más corta. Los ajustes fueron de prueba y no forman parte del código de la aplicación. La instalación encima del APK anterior del emulador conservó el progreso que mostraba el dispositivo de pruebas.

En el emulador Android se verificaron los botones de zoom y escala, el gesto de rotación, retorno a 0°, apertura de la búsqueda, acceso al panel de capas, pantalla completa, recentrado desde Cork a la ubicación del emulador y cambio al atlas local al activar modo avión. La red se restauró al finalizar. La captura del panel permitió corregir el color nativo de los interruptores y se repitió la inspección después de instalar el APK final. [Panel Android](capturas-fase38/android-panel.png) · [Pantalla completa Android](capturas-fase38/android-pantalla-completa.png)

Una captura intermedia de rotación mostró colores transitorios que desaparecieron al asentarse el mapa. El emulador registró 225.277 KiB PSS y 329.308 KiB RSS en una muestra. Android informó 366 fotogramas de interfaz acumulados, 193 con demora, con p50 de 27 ms y p95 de 105 ms. Estos datos incluyen arranque y controles del emulador y no aíslan el render de MapLibre. Quedan pendientes el perfil de GPU, temperatura, consumo y fluidez en equipos físicos.

### Comprobaciones de proyecto

- `node scripts/check-release.cjs`, TypeScript, ESLint y la comprobación de dependencias de Expo completados. Expo Doctor superó 20 de 20 comprobaciones.
- Jest ejecutó las 25 suites. Pasaron 321 pruebas y se omitieron 2 pruebas de medición opcionales. Se incluyeron las regresiones de GPS, persistencia SQLite, copias, recompensas, geometría, funcionamiento con fuentes offline y diseño.
- Se comprobó el manifiesto generado de iOS mediante la introspección de Expo en Windows. No se generó una IPA ni se instaló en iPhone.

## Protocolo físico iPhone — 15 pasos

Todos quedan **pendientes**. Registrar la versión, el equipo de firma, el modelo, la versión de iOS, capturas y cualquier discrepancia. Elegir un itinerario público y guardar una copia local antes de la actualización.

| Paso | Operación | Resultado esperado |
| ---: | --- | --- |
| 1 | Abrir la app instalada encima de la anterior. | Arranca desde el icono y abre el atlas con el mismo historial. |
| 2 | Comprobar la posición inicial disponible. | El indicador distingue señal precisa, aproximada, recordada y ausente. |
| 3 | Alejar hasta país. | País, capital y regiones se leen sin calles detrás de la niebla. |
| 4 | Alejar hasta mundo. | Costas y océanos se distinguen, con progreso resumido y atribución visible. |
| 5 | Acercar a calle. | Detalle de terreno revelado y borde de niebla sin celdas. |
| 6 | Desplazar, girar y usar la brújula. | La cámara mantiene el nuevo encuadre y regresa al norte al pulsar el control. |
| 7 | Pulsar localizar. | Encuadre acorde al error GPS; un gesto posterior tiene prioridad. |
| 8 | Caminar por una calle pública desconocida. | Se registran posiciones válidas y la nueva huella es coherente con la ruta. |
| 9 | Observar la revelación. | Animación local sin parpadeos y con gestos disponibles. |
| 10 | Repetir el tramo. | Se registra la distancia real y no se suma de nuevo la superficie existente. |
| 11 | Abrir un territorio desbloqueado. | Trama, modo de huella física y ficha permiten distinguir premio y cobertura GPS. |
| 12 | Probar sin Internet y recuperar la conexión. | Atlas local o paquete instalado, posición disponible y progreso continuo si llegan muestras. |
| 13 | Cambiar de pestaña y volver. | El encuadre y el seguimiento existente se conservan. |
| 14 | Evaluar fluidez y consumo. | Recoger tiempos, memoria y batería en reposo y caminando, incluyendo pantalla bloqueada. |
| 15 | Reiniciar y comprobar una actualización posterior. | Se preservan niebla, expediciones, sellos, marcadores, ajustes y copia anterior. |

## Preparación de la fase 39

El mapa admite un consumidor opcional de `position-ready`, `physical-reveal` y `territories-unlocked`. Los eventos solo se emiten durante una vista real y actual del atlas, con claves transitorias y sin coordenadas. El consumidor puede omitir eventos ya vistos. La fase 39 puede asociar claves persistentes, primeros hitos y distancia o superficie medidas por el registro; el mapa no deduce esas cantidades a partir del velo visual. No hay onboarding nuevo ni cola de celebraciones persistente en esta fase.
