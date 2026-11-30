# Fase 16.5 · Auditoría correctiva

## Estado inicial y restauración

La auditoría partió de `2f2cfe771adab1312e45d7d636155fd044252527`, con `main` y `origin/main` en la misma revisión y el árbol de trabajo limpio. Antes de editar se creó y verificó un paquete Git local en `%LOCALAPPDATA%\TerraUncoveredToolchain\phase16-5\before.bundle`. Su SHA-256 es `1A2550AEF759593831EE723D49DE5663664467FC5676186E842D009D9F03B50F`. El código inicial se probó desde un árbol de trabajo separado. Los APK y las bases de ensayo se trataron aparte. La fase se entrega localmente.

La base técnica era Expo 58, React Native 0.88.1, Hermes, MapLibre React Native 11.5.1, Expo Location, Expo Task Manager y SQLite. Ya existían seguimiento automático y manual, descarga manual de paquetes de país, procesamiento territorial separado, premios en sepia y niebla física detallada. Se conservaron las dependencias y la identidad nativa.

## Problemas y correcciones

| Área | Antes | Después |
| --- | --- | --- |
| Finalización de expedición | Cerrar el diario detenía la captura automática. | La expedición se cierra tras drenar la cola. La captura sigue autorizada y espera señales coherentes de movimiento para abrir otra. La expedición manual conserva su propio flujo. |
| Continuidad y permanencia | El límite fijo por antigüedad podía descartar antecedentes válidos en una entrega agrupada. | Se conservan antecedentes consecutivos de un lote que incluye una posición reciente, con hasta 27 s entre muestras y hasta 5 min de antigüedad absoluta. La cola ordena y deduplica los registros. Un punto antiguo aislado sigue fuera. |
| Energía y estado | La cadencia en reposo y el flujo de cierre podían mostrar estados difíciles de interpretar. | Se solicitan 12, 16 o 20 s en reposo según el nivel de energía. El estado distingue GPS disponible a la espera de movimiento, reposo acreditado, cola, imprecisión, pausa, permiso e interrupción. |
| Catálogos | Los datos de países sin paquete detallado requerían una instalación manual. | Se puede autorizar Wi-Fi o también datos móviles. La app descarga por país y tipo, verifica tamaño y SHA-256 y vuelve a clasificar la evidencia pendiente en lotes. |
| Lugares emblemáticos | Había referencias de acceso dudoso y zonas con pocos objetivos visitables. | Se añadieron once lugares visitables tras revisar accesos y fuentes. Hay objetivos acreditables en todas las zonas nacionales de Irlanda y España. |
| Mapa | El progreso físico quedaba oculto por debajo de zoom 10,5. Los trazos largos podían quedar pendientes de refresco en la tesela de origen. | El zoom lejano muestra puntos de celdas registradas y una muestra regional de segmentos desde zoom 5. La vista detallada invalida todas las teselas tocadas y descarta candidatos ajenos al bloque antes de generar polígonos. |
| Persistencia | Las copias de las versiones anteriores tenían ya sus propias comprobaciones. | SQLite 12 agrega un índice espacial de resumen dentro de la migración, sin transformar rutas, zonas, visitas, fotos ni premios. Se conservan las importaciones de versión 6 a 11. |

El radio sigue siendo de 40 m. Las estadísticas usan celdas registradas y su superficie. Los símbolos de la vista mundial no abren el terreno alrededor, ni los premios en sepia crean visitas o kilómetros. Se mantuvieron los umbrales de Cork y Cataluña y las tres vías de desbloqueo. En pruebas no se reprodujeron el desbloqueo de países sin zonas, los kilómetros duplicados al reevaluar un catálogo, la creación de visitas por premios heredados ni el trazado entre puntos separados por una pérdida de señal. El diagnóstico previo ya distinguía el registro de la tarea nativa de la recepción de ubicaciones recientes. [Arquitectura territorial](ARQUITECTURA-TERRITORIAL.md)

## GPS, energía y estabilidad

Finalizar una expedición automática deja disponible el servicio que ya concedió el sistema. Se requieren al menos dos observaciones de movimiento coherente a lo largo de cuatro segundos para salir de la espera. La recuperación tras un corte conserva un cambio de tramo. El arranque inicial del seguimiento puede guardar la primera posición válida y abrir una expedición sin desplazamiento, lo cual permite acreditar una visita. En reposo se conservan muestras suficientemente separadas para probar la permanencia sin guardar cada lectura repetida.

Expo Location usa el proveedor de Android y Core Location en iOS. Se mantuvieron los filtros de distancia e intervalos que admite la API y las entregas diferidas en segundo plano. En Android el servicio lleva su notificación. Los cambios adaptativos se aplican desde una app visible y no se reinicia el servicio desde un contexto restringido. En segundo plano sigue la última configuración nativa solicitada. El reconocimiento de actividad adicional, la monitorización regional y las APIs nativas de cambio significativo se dejaron fuera de esta fase. Los perfiles de Expo y la evidencia GPS disponible permiten resolver el alcance probado sin añadir permisos ni depender de una capacidad de entrega que el sistema no garantiza. [Expo Location 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Perfiles y cadencia](OPTIMIZACION.md)

El proveedor puede entregar lecturas más espaciadas, especialmente tras bloqueo, ahorro del sistema, suspensión, cierre forzado o reinicio del teléfono. Si deja de haber GPS, las escrituras confirmadas conservan su estado. El seguimiento que el usuario pausó sigue pausado al reabrir. El mapa y las descargas no son requisitos para registrar. La simulación de la app y los ensayos nativos usan bases separadas del progreso personal.

## Catálogos, acceso y privacidad

| Cobertura de lugares emblemáticos | Total anterior y actual | Visitables antes | Visitables después |
| --- | ---: | ---: | ---: |
| Mundial, suma de los paquetes nacionales | 19.297 | 3.848 | 3.859 |
| Irlanda | 269 | 16 | 20 |
| España | 2.651 | 582 | 589 |

El número de territorios con objetivos pasó de 1.468 a 1.482. Los 19.297 registros incluyen referencias sin visita acreditable. El índice mundial ligero contiene 2.878 sitios, incluidas capitales y referencias urbanas. Cork conserva tres objetivos. Cataluña mantiene diez objetivos regionales principales y suma dos revisiones locales. Connacht pasó de 1 a 4, Ulster de 0 a 1 y Canarias de 0 a 5. Las pruebas de permanencia reprodujeron Cork con tres lugares y Cataluña con tres lugares de dos provincias.

El generador actualizó Irlanda, España y el índice mundial. Los demás paquetes nacionales conservaron sus bytes. La opción automática viene desactivada. Las peticiones incluyen el país y el archivo público solicitado, y el proveedor puede observar IP y hora. La app conserva las coordenadas de viaje en el dispositivo. El atlas local detiene la descarga automática. La caché de catálogos permanece separada de la cartografía y del historial GPS. Las instalaciones manuales desde URL o archivo siguen accesibles en opciones avanzadas. [Revisiones de los lugares](../tools/geography/landmarks/curated.json) · [Privacidad](SEGURIDAD-Y-PRIVACIDAD.md)

## Mapa y relieve

La vista mundial y nacional consulta representantes de celdas confirmadas con grupos espaciales acotados. La escala regional puede mostrar segmentos reales, con corte en el antimeridiano. Al acercarse sigue apareciendo la máscara orgánica de huellas fusionadas. La consulta de fecha usa el momento del primer descubrimiento. La recompensa territorial conserva su capa en sepia. La migración agrega `cells_overview_tile`, un índice para que buscar el primer punto de cada grupo no exija escanear el historial. El suavizado visual hacia el interior de las huellas y la superficie H3 se mantienen independientes.

El relieve usa elevación real de Mapzen por medio de `raster-dem` y sombreado nativo de MapLibre. Para dibujar curvas harían falta teselas vectoriales con cobertura y condiciones verificadas, o generar isolíneas a partir del modelo de elevación y unirlas por teselas. Esta fase conserva el sombreado existente en vez de añadir procesamiento de imágenes en el teléfono. Cuando falta red, el atlas incluido muestra continentes y progreso guardado. La app no precarga teselas masivamente. [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) · [Especificación de MapLibre](https://maplibre.org/maplibre-style-spec/sources/#raster-dem)

## Archivos modificados

- `src/location/{fixes,trackingPolicy,status}.ts`, `src/i18n/gps.ts`, `src/database/gpsInbox.ts` y `src/services/ExplorationProvider.tsx` ajustan el cierre, la cadencia, las entregas GPS y su estado.
- `src/geography/{automaticCatalogs,catalog,distribution,download,useCatalogDownloads}.ts`, `src/screens/GeographySettings.tsx` y `src/database/{territoryQueue,landmarkVisits,unlocks}.ts` gestionan la autorización, la descarga y la relectura de evidencias.
- `src/maps/{AtlasOptions,ExplorationMap,ExplorationOverview}.tsx`, `src/maps/{journeyGeometry,useFog}.ts` y `src/database/{fogCells,schema,backupValidation}.ts` representan el progreso por escala y mantienen la compatibilidad de copias.
- `tools/geography/landmarks/{curated.json,build.py}`, `assets/landmarks` y `catalogs/landmarks` documentan y empaquetan las fuentes revisadas.
- `tests/{catalogDownloads,fog,persistence,tracking,unlockIntegration}.test.ts`, `scripts/benchmark-fog.cjs` y `scripts/qa/android-catalogs.ps1` cubren los casos corregidos. El README enlaza los informes históricos y la documentación operativa actual.

## Pruebas y plataformas

| Comprobación | Resultado observado |
| --- | --- |
| TypeScript, ESLint y `expo install --check` | Superadas. Las versiones fijadas están alineadas con el SDK instalado. |
| Expo Doctor | 20 de 20 comprobaciones superadas. |
| Jest | La revisión inicial dio 143 pruebas superadas en 14 suites. La revisión final dio 152 pruebas superadas en 15 suites, con 2 opcionales omitidas en la ejecución habitual. El banco de desbloqueos se ejecutó por separado. |
| Python y catálogos | 17 pruebas superadas. El validador confirmó 259 bases geográficas y 259 de lugares, incluida la mundial de cada tipo. |
| SQLite, GPS y permisos | Los ensayos cubren cierre de expedición con captura armada, espera de movimiento, reposo, reintento de cola, recuperación tras reapertura, pausa, rebote de señal, detección de vuelos probables, rechazo de precisión insuficiente y conservación de copias de la versión 7 a la 12. |
| Desbloqueos | Las reglas se ejercitaron en Jest. Las permanencias sintéticas desbloquearon Cork y Cataluña mediante el motor que usa la app. Las alternativas por capital o distancia se comprobaron con evidencias de prueba, y la repetición de una ruta preservó los kilómetros nuevos. |
| País sin paquetes | En Android 16 de laboratorio, dos observaciones de EE. UU. quedaron pendientes con la descarga desactivada. Al fijar la opción Wi-Fi en la base sintética, la app descargó ambos paquetes oficiales y verificó sus hashes. Quedaron cero observaciones en esas dos colas. Las 92 celdas, la huella y la expedición se conservaron. El ensayo no pulsó el selector de Wi-Fi en pantalla. |
| Cierre manual con GPS automático | En el emulador, el GPS inyectado abrió la expedición 1. Pulsar **Finish expedition** abrió el resumen y conservó la autorización. Una lectura estacionaria no abrió otro viaje. Con los ajustes del sistema visibles y la pantalla bloqueada, el siguiente movimiento creó la expedición 2 con seis puntos. SQLite respondió `ok` al control de integridad. |
| Capturas de mapa | La primera vista mundial permaneció cubierta con cero celdas. En un caso de EE. UU. con atlas local a escala de 1.000 km apareció un único símbolo confirmado, sin última posición ni premio. En Cork, **Rastros GPS** mostró una huella continua a escala de 50 m, con bordes suavizados y los detalles externos cubiertos. Cambiar de vista, alejar la app, volver a abrirla y desconectar Internet conservó los recuentos de las muestras. |
| Android | Gradle generó el APK autónomo para `arm64-v8a` y `x86_64`. Se comprobó la firma local y el manifiesto con ubicación precisa, en segundo plano y servicio de ubicación. La actualización se instaló con `adb install -r` en el perfil de laboratorio. |
| iOS | Metro exportó bytecode Hermes. Expo confirmó `app.terrauncovered.mobile`, las descripciones de privacidad y el modo `location`. El entorno Windows carece de Xcode, firmas de Apple y un iPhone conectado para instalar o ejecutar una compilación nativa. |

APK local en `dist/Terra-Uncovered-Android-Fase16.5.apk`. SHA-256 `F72DBE274C6FFD0C91F1F298B027A7BE8F462D723063C9E335A568D1C96858A4`. Usa la firma Android local de pruebas, compatible con el APK previo del entorno. Conserva la instalación actual hasta tener una copia exportada si el APK anterior procede de otra firma. [Compilación desde Windows](GUIA.md) · [Instalación firmada en iPhone](IOS.md)

## Rendimiento antes y después

Banco reproducible en Windows, con Node 22, SQLite y las funciones del motor. Las cuatro bases contienen las mismas celdas de prueba en ambas revisiones. La vista de ciudad usa zoom 12 y la de calle zoom 15. Se hicieron siete pasadas por vista. Cada tiempo indica mediana y p95, en milisegundos.

| Celdas | Ciudad antes → después | Calle antes → después | Resumen mundial después | SQLite antes → después |
| ---: | --- | --- | --- | ---: |
| 1.000 | 146,6 / 294,9 → 94,4 / 223,8 | 159,0 / 378,3 → 130,3 / 231,6 | <0,1 / 0,9 | 442.368 → 475.136 B |
| 10.000 | 229,0 / 301,5 → 228,0 / 298,0 | 187,9 / 221,9 → 187,2 / 220,7 | <0,1 / 0,9 | 1.814.528 → 2.068.480 B |
| 100.000 | 1.230,9 / 1.362,8 → 930,9 / 1.314,2 | 288,6 / 380,5 → 195,2 / 223,0 | <0,1 / 1,6 | 15.962.112 → 18.550.784 B |
| 1.000.000 | 968,0 / 1.787,8 → 1.061,4 / 1.253,4 | 178,1 / 239,7 → 261,4 / 367,9 | 0,1 / 2,8 | 158.113.792 → 184.205.312 B |

- En la revisión inicial, la vista mundial carecía de resumen de huellas. La primera implementación de la fase registró 8.532,8 ms de mediana sin índice para 1.000.000 de celdas. Tras agregar el índice, el plan confirma una búsqueda cubierta en SQLite. Migrar la base sintética de 1.000.000 añadió unos 26,1 MB y tardó 3,28 s en la primera apertura medida. Una apertura posterior de esa muestra registró 14,84 ms. En la vista de calle se enviaron al motor geométrico 171 tramos frente a 618 antes del filtro. La vista densa de un millón de celdas sigue necesitando atención.
- A 1.000.000 de celdas el proceso pasó de 566 a 564 MiB de RSS. La mediana de CPU de la vista de ciudad pasó de 1.109 a 1.126 ms. Son mediciones del proceso de banco en Windows, con Node, SQLite y entradas sintéticas. El escenario no mide la memoria del teléfono ni el consumo de la ubicación nativa.
- La actualización incremental de 240 observaciones pasó de 1,3 / 7,2 a 0,8 / 6,6 ms. El cálculo geográfico de 3.600 posiciones, equivalentes a tres horas de ruta por sus marcas de tiempo, pasó de 0,3 / 2,0 a 0,3 / 1,9 ms por posición. La simulación procesa las muestras juntas y no equivale a tres horas reales de funcionamiento.
- El ensayo territorial dio 50 premios de zona y 258 nacionales en ambas revisiones. Las dos consultas de los 258 países dieron 2.108 y 836 ms antes y 1.295 y 497 ms en la repetición posterior. Una primera pasada posterior, mientras había otras comprobaciones abiertas, dio 5.345 y 2.676 ms. La dispersión impide atribuir la diferencia a una mejora estable. Los datos de traslado, geometría y búsqueda permanecen acotados por vista.
- En el emulador de Android, una secuencia corta de gestos y apertura de ficha produjo 37 fotogramas, mediana de 48 ms, p95 de 121 ms, 308.128 KiB RSS y 210.595 KiB PSS del proceso en primer plano. El informe anterior registraba 33 fotogramas, 34 / 69 ms y 244.584 KiB RSS. Son muestras pequeñas con memoria gráfica y estados del emulador distintos. Revelan tirones en esa secuencia y carecen de una base para estimar FPS sostenidos o rendimiento físico.

Para repetir el banco usa `npm run benchmark -- <carpeta>`. Con `--reuse` se puede volver a usar una copia de las bases, que se actualiza al esquema del código que ejecuta el banco. Los resultados brutos, la prueba territorial, la introspección y las capturas se guardan en `%LOCALAPPDATA%\TerraUncoveredToolchain\phase16-5`. Una selección de las capturas está en `dist/QA-Fase16.5/`.

## Incidencias, límites y recomendación

- El primer intento de automatización de catálogos falló al pasar las comillas de SQLite a PowerShell y ADB. Tras pasar la orden por entrada estándar, la prueba nativa terminó correctamente. Un intento de compilar todas las ABI con CMake y Ninja también falló en la ruta larga de Windows. El comando documentado para `arm64-v8a,x86_64` produjo el APK final y conservó la firma local.
- Sigue faltando cobertura de lugares accesibles en muchos territorios. Cork llega a su umbral de tres, aunque el objetivo orientativo de un condado es mayor. Ulster y Canarias también quedan por debajo de la cobertura ideal. Los territorios conservan las alternativas por distancia cuando falten objetivos fiables.
- Los resultados del emulador y de las simulaciones no miden batería, calidad real del GPS, comportamiento en bolsillos y vehículos, respuesta bajo ahorro agresivo ni estabilidad tras reiniciar el teléfono. Falta repetir con un Android físico y un iPhone, incluyendo desplazamientos con pantalla bloqueada, varias horas de reposo, cambio de país, permisos revocados y pérdida de red o GPS. [Protocolo con teléfonos](PRUEBAS_GPS_DISPOSITIVOS.md)
- El resumen mundial prima representación y coste acotado. La máscara detallada densa y las transiciones de navegación requieren seguir midiéndose en teléfonos modestos. Los cambios de proveedor, acceso público o catálogos futuros requieren fijar otra revisión y verificar sus hashes.

El proyecto está listo para una ronda de validación del APK local. Antes de abrir la fase 17, conviene ejecutar la matriz física de GPS y batería y validar una instalación firmada en iPhone. La fase 17 queda fuera de este trabajo.
