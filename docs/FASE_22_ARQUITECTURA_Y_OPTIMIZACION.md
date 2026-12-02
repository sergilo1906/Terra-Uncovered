# Fase 22 · Arquitectura y optimización

## Base de trabajo

El árbol estaba limpio en `ef07ba3c9fc3bbccf43ce797add36d4f7e84dc82`. Tras `git fetch origin`, la comparación mostró dos commits y cinco archivos remotos. Se creó `checkpoint/fase22-antes-de-sincronizar` en la base original y se integraron `4cf178d8ee46353cd41b9f7c27c2387d878f0cf1` y `936993534c3c542dc98407dcf752551f9231d5d2` con `git pull --ff-only origin main`. Los ajustes de esta revisión se prepararon en la rama local `fase22/arquitectura`.

## Producto y experiencia

**El mapa de tu vida.** El atlas personal permanente es la propuesta principal. Los objetivos territoriales y los lugares acreditados dan razones adicionales para explorar.

| Funcionalidad | Papel | Decisión |
| --- | --- | --- |
| Huella física y niebla | Esencial | La cámara y la búsqueda son consultas. La ubicación válida transforma el mapa y la persistencia sostiene los recuerdos. |
| Exploración automática | Esencial | Ofrece valor en paseos cotidianos con el móvil guardado. La autorización y el registro efectivo se comprueban por separado. |
| Expediciones, diario e historial | Esencial | Dan acceso a recorridos, notas, fotos y momentos distintos del atlas. |
| Pasaporte | Importante | Resume visitas acreditadas y premios. Conviene verificar en beta si se entiende qué significa cada sello. |
| Lugares emblemáticos | Importante | Aportan destinos cercanos cuando existe detalle del catálogo. La falta de datos debe distinguirse de un lugar no visitado. |
| Desbloqueos territoriales | Importante y pendiente de validación comercial | Una revelación territorial abarca más que la huella recorrida. Conservar ambas lecturas y observar comprensión y uso tras el premio. |
| Estadísticas | Complementaria | Priorizar distancia y superficie y mantener estadísticas históricas consultables. |
| XP, rangos y logros | Complementaria | Comparten la motivación del progreso. Se pueden explicar juntos durante la prueba. Se conservan fórmulas y datos. |
| Objetivos personales | Prescindible para el recorrido básico y pendiente de validación | Son opcionales. Su frecuencia de uso y valor tras cubrir el barrio deben medirse antes de decidir cambios. |
| Traslado a rutas antiguas | Redundante desde la navegación actual | Las rutas públicas de Expo conservan accesos anteriores. Su equivalencia no justifica borrar puntos de entrada. |

| Público | Valor que ofrece hoy | Fricción e hipótesis |
| --- | --- | --- |
| Caminantes y usuarios cotidianos | Ver una huella con recorridos normales y volver a ella sin viajar. | Una ruta habitual se revela pronto. Observar si vuelve al historial, busca un lugar cercano o conserva captura automática. |
| Exploradores urbanos | Buscar un objetivo alcanzable y verificar su visita. | La calidad y cobertura del catálogo condiciona la primera oportunidad. |
| Viajeros | Consultar viajes, sellos y novedades desde un atlas acumulado. | Penetración de mapas guardados, datos disponibles en cada país y continuidad al cambiar de móvil. |
| Aficionados a los mapas | Comparar momentos y alternar escalas. | El área revelada como premio puede confundirse con superficie visitada. |
| Personas que conservan recuerdos | Recuperar expediciones, fotos y fechas. | Deben encontrar el recuerdo con su filtro habitual. |
| Personas que viajan en vehículo | Captura pasiva con permiso y sistema entregando muestras. | En túneles aparecen segmentos separados. La prueba se hace como pasajero y la consulta al detenerse. |

El ciclo comienza por una instalación independiente y un inicio que permite abrir el mapa antes de conceder ubicación. Sigue con la primera huella, la consulta de lugares en Descubrir, las condiciones del territorio, el pasaporte y el historial de Progreso. Los recorridos cotidianos dan valor con el atlas local. El detalle de calle y ciertos objetivos necesitan recursos precargados o conexión. Los accesos a pasaporte y perfil de territorio se solapan parcialmente. Conviene observar si ayudan a retomar el hilo desde el mapa o duplican una decisión. En Descubrir se suprimió una segunda solicitud al enfocar la pantalla y se suspende la búsqueda si cambia el término o se pierde el foco. La fase 21 aporta un protocolo y aún faltan respuestas reales. [Validación comercial](FASE_21_VALIDACION_COMERCIAL.md)

## Arquitectura y renderizado

```mermaid
flowchart TD
  Routes["app · rutas"] --> Screens["screens · presentaciones"]
  Screens --> UI["components · atlas y controles"]
  Screens --> State["services · contextos y consultas"]
  Screens --> Map["maps · cámara, capas y caché"]
  State --> GPS["location · seguimiento y recuperación"]
  State --> DB["database · lecturas y transacciones"]
  Map --> DB
  GPS --> DB
  DB --> Engine["exploration · huellas y celdas"]
  DB --> Worlds["geography, landmarks, unlock · catálogos y reglas"]
  Engine --> Utils["types, utils · datos y cálculo"]
  Worlds --> Utils
  Tests["tests, scripts, tools · QA y generadores"] -.-> DB
  Tests -.-> Worlds
```

La inspección de imports relativos con el parser de TypeScript encontró **182 módulos y 796 aristas**, sin ciclos entre archivos del grafo inspeccionado. Se incluyeron imports dinámicos con ruta literal y se excluyeron imports exclusivamente de tipo. Esta comprobación no modela referencias resueltas en ejecución ni los proyectos nativos generados. `app/` mantiene redirecciones porque son puntos de entrada. Hay consultas que las pantallas disparan a través de repositorios. La búsqueda de marcadores conserva SQL parametrizado en el servicio `discoverAtlas`. `tools/geography` genera y valida los catálogos. `scripts/qa` usa perfiles aislados y `tests` usa SQLite con datos sintéticos.

| Cambio | Suscripciones observadas en el código | Decisión |
| --- | --- | --- |
| GPS, estadísticas y expedición | `ExplorationContext` vuelve a emitir su valor al cambiar el progreso. `AtlasSession` y `AtlasMessages` no dependen de la posición. Pantallas que leen el contexto amplio pueden renderizar aun cuando su campo no cambió. | Concentrar lecturas SQLite primero. Medir commits de React en un dispositivo antes de dividir el contexto. |
| Preferencias e idioma | Las preferencias compartidas de unidades y movimiento y el idioma cambian el valor de sesión. El texto depende además de mensajes. | Mantener ambos contextos. Esos cambios deben reflejarse también en pantallas abiertas. |
| Catálogos y niebla | Un catálogo cambia el epoch y puede invalidar consultas de varias pantallas. Los lotes de GPS envían huellas al mapa. | Mantener invalidación por epoch y actualización por tesela. Evitar búsquedas en Descubrir cuando está fuera de foco o la app está en segundo plano. |
| Diario y pasaporte | El diario tiene páginas de 24 expediciones y lecturas acotadas por filtros. Pasaporte reacciona a revisiones de lugares, desbloqueos y sesión. | Corregir el coste de la miniatura. No añadir memoización a listas o mapas sin un perfil de renders. |

**Arranque.** A. Apertura y migración de SQLite, preferencias de configuración y lectura coherente de progreso para decidir bienvenida y sesión. B. Recuperación del GPS y alertas al volver al primer plano. C. Copia programada diferida cuatro segundos, descargas autorizadas y catálogo nacional cuando una vista o una comprobación geográfica lo pide. D. Una relectura de foco inicial duplicada en Descubrir era innecesaria y se retiró. Se mantuvo la recuperación explícita al volver al primer plano.

**Memoria y tareas.** Los catálogos viven en archivos SQLite y las operaciones geográficas limitan sus resultados por región o extensión. Las conexiones de lectura se cierran tras las consultas que las abren. La niebla conserva teselas y limpia la caché al cambiar el conjunto de datos y el área. El diario carga miniaturas muestreadas y las rutas completas se reservan para el detalle o la exportación. Las fotos base64 tienen límite de 1.400.000 caracteres y cuatro por expedición. Un detalle con una ruta extremadamente larga conserva un coste proporcional a sus puntos. No se suprimió información histórica. La tarea GPS importa los módulos de persistencia, índices, geografía, evaluación de lugares y desbloqueos. Las geometrías de MapLibre, las animaciones y las vistas viven en el árbol de React. La suscripción de progreso evita recargar la vista cuando `AppState` está en segundo plano.

## SQLite y cambios

- **Instantánea de progreso.** `withFreshDatabase` abre con `useNewConnection: true`. El código instalado de Expo SQLite aplica esta opción en Android y Swift. En WAL, `BEGIN DEFERRED` fija la instantánea en la primera lectura. `COMMIT` termina el caso normal. Un fallo en la lectura o el commit intenta `ROLLBACK` y el llamador cierra la conexión en `finally`. En Jest se usaron conexiones distintas a un archivo real y se confirmó una escritura mientras el lector retenía su instantánea. El estado operativo GPS se obtiene aparte en `gpsSnapshot`. El avance del escritor entre ambas lecturas es posible y el estado GPS sigue indicando su propia medición.
- **Progreso.** `progressRefresh.ts` limita el proveedor a una lectura en vuelo y una posterior compartida por los avisos pendientes. Se comprueba la revisión y el ámbito antes de publicar valores. Si falla la primera lectura, la pendiente se inicia igualmente. Tras cambiar de ámbito la lectura pendiente consulta la base que corresponde. La lógica de escritura y la recuperación de GPS siguen usando sus entradas existentes.
- **Consultas de pantalla.** `useAtlasQuery` captura excepciones síncronas y rechazos, conserva el criterio de invalidación y descarta resultados tardíos. Descubrir utiliza el foco real y el estado de la app. `searchAtlas` puede abandonar el trabajo entre lotes de tres catálogos y antes de abrir un catálogo de lugares adicional. Las consultas nativas que ya se enviaron conservan su ejecución. `useAtlasBrief` comprueba la vigencia antes de pedir el resumen de descubrimientos.
- **Agregados diarios.** Se conserva la agregación remota en un escaneo y se usa `FILTER` para contar días y semanas observadas. Récord y duración incluyen filas sin actividad observada, igual que antes. Se compararon todos los campos de salida con resultados idénticos, incluidos países, regiones, ciudades, distancias, expediciones y el máximo de expedición terminada. Los logros usan los mismos umbrales, IDs y consultas de guardado y las pruebas de gamificación conservan sus expectativas.
- **Trabajo de logros y límites.** El registro evalúa logros al guardar superficie, distancia, un día nuevo o un lugar, y al cerrar una expedición. Los IDs obtenidos se leen juntos y el conjunto evita volver a escribirlos. Mantener el cálculo transaccional conserva el resultado tras restaurar o recalcular. Una caché de logros, otro contador por semana o un índice extra para la expedición más larga requieren medir primero cuánto trabajo ahorrarían frente a una migración y su coste de escritura.
- **Miniatura.** `listTripPreview` obtiene el total por la clave de la expedición y numera los puntos ya ordenados por esa clave. Conserva el paso de muestreo, los extremos y el identificador de segmento. Evita la ordenación intermedia sobre todos los puntos y mantiene una ordenación final sobre la muestra. `expeditionDiscoveries` usa rango sobre `unlock_lines.timestamp`. La comprobación de otras expediciones con el mismo instante puede recorrer huellas de más. Se dejó esa atribución intacta porque un cambio de índice debe contrastarse con el peso de escritura, el historial y las copias.
- **Almacenamiento.** Se revisaron las migraciones, triggers de celdas y expediciones, vistas históricas, atributos de tramo, bandeja GPS y operaciones de copia y restauración. Se mantienen esquema **13**, tablas, índices, formato de copia, radios, umbrales, reglas territoriales y bases separadas para real y simulación. La revisión de `package.json` y del lockfile comprobó el papel de Expo Router, clientes y plugins nativos, MapLibre, H3, geometría y pruebas. Los paquetes `expo-dev-client`, `expo-system-ui`, `expo-linking` y `react-native-screens` tienen consumidores en scripts, configuración o pares de Expo Router aunque no aparezcan como imports directos de la aplicación. La fase no retiró dependencias ni rutas. La lógica retirada se limita a la recarga duplicada de Descubrir y a las consultas sustituidas.

## Rendimiento reproducible

Node en Windows, Intel Core i5-11400H. La consulta de miniatura se comparó con los mismos registros y argumentos y se compararon todas las filas resultantes. Los tiempos de cada caso son medianas de cinco ejecuciones. La prueba de agregados alternó 33 veces las tres variantes con resultados idénticos.

| Cambio y archivo | Datos sintéticos | Antes | Después | Lectura |
| --- | ---: | ---: | ---: | --- |
| Miniatura · `atlasRepository.ts` | 1.000 puntos de una expedición | 1,25 ms | 0,85 ms | −32 % |
| Miniatura | 10.000 puntos | 12,35 ms | 7,50 ms | −39 % |
| Miniatura | 100.000 puntos | 206,59 ms | 102,85 ms | −50 % |
| Miniatura | 1.000.000 puntos | 3.026,41 ms | 1.372,93 ms | −55 %. Seguimiento lineal incluso con la mejora. |
| Resumen · `achievements.ts` | 1.000 filas diarias | 1,041 ms | 1,124 ms | +0,083 ms. La variante remota intermedia daba 1,151 ms. |
| Resumen | 10.000 filas diarias | 10,123 ms | 10,065 ms | −0,058 ms. La intermedia daba 11,036 ms. El plan pasa de cuatro accesos a uno. |
| Proveedor · `progressRefresh.ts` | 3 avisos durante la primera lectura | Hasta 4 lecturas solapadas según el flujo original | 2 lecturas, una en vuelo | Caso determinista de la prueba de concurrencia. |

Los tiempos anteriores son del proceso de laboratorio con SQLite de Node. La reducción de lecturas se comprobó sobre el flujo sintético y no expresa un porcentaje de RAM, batería ni fotogramas del móvil. Las posiciones GPS de cola, celdas H3, huellas y expediciones son entidades distintas y se reportan en sus propios casos.

En una copia sintética de la base del emulador, `EXPLAIN QUERY PLAN` mostró `one_open_trip` y `trips_last_time` para expediente abierto y última posición, las claves de tesela y fecha para mapa e historial, `trips_started_at` para la página por cursor y `unlock_dirty_country` para la cola territorial. SQLite etiqueta como `SCAN` la lectura de la bandeja GPS, que usa su clave primaria y `LIMIT 16` sin ordenación temporal. En pasaporte, la lista de visitas sí lee y ordena el conjunto. Su coste depende del número de lugares acreditados. En lugares cercanos aparece `places_lat_lon` antes de ordenar por relevancia. La búsqueda GPS de lugares usa la banda de latitud de la clave primaria espacial. La copia sintética y el informe de planes quedan en el laboratorio. [Planes SQL](../dist/QA-Fase22/sqlite-plans.json)

**Niebla y GPS.** El banco `npm run benchmark -- <directorio>` generó cuatro bases. Todas pasaron `quick_check`. Incluye vistas preferentes y una vista urbana con celdas H3 históricas. La mayor densidad efectiva de cada encuadre y la carga simultánea de Windows impiden deducir una tendencia monotónica. RSS incluye el generador y el proceso de Node.

| Celdas H3 | SQLite | Abrir y migrar | Ciudad, mediana | Calle, mediana | RSS |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1.000 | 479.232 B | 6,76 ms | 674,2 ms | 700 ms | 470 MiB |
| 10.000 | 2.121.728 B | 6,82 ms | 656,4 ms | 430,8 ms | 558 MiB |
| 100.000 | 19.034.112 B | 7,13 ms | 3.593,6 ms | 1.168,4 ms | 558 MiB |
| 1.000.000 | 189.100.032 B | 8,83 ms | 1.361,3 ms | 325 ms | 478 MiB |

El banco de GPS de niebla procesó **3.600 observaciones** de tres horas simuladas, con mediana de 0,6 ms, p95 de 8 ms y p95 de 15,6 ms al componer la actualización incremental en su tramo de 240. Es una medición del motor y la geometría en escritorio. La prueba de bandeja usa muestras de cola distintas e incluye un millón de observaciones. El ensayo de desbloqueos utiliza **registros de pasos e índices**. Sus escenarios se habilitan con `TERRA_GPS_BENCHMARK=1` y `TERRA_UNLOCK_BENCHMARK=1`. [Banco de niebla y GPS](../dist/QA-Fase22/fog.json)

**Copias e historial.** `node --expose-gc scripts/benchmark-backup.cjs <directorio>` conservó sus totales y pasó integridad en todos los tamaños. [Banco de copias](../dist/QA-Fase22/backup.json)

| Posiciones | Huellas | Expediciones | Base | Consulta paginada de huellas | Restauración | RSS pico |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10.000 | 2.500 | 16 | 7.073.792 B | 27,9 ms | 727,4 ms | 137,0 MiB |
| 100.000 | 25.000 | 16 | 17.334.272 B | 376,1 ms | 2.158,0 ms | 142,8 MiB |
| 1.000.000 | 250.000 | 100 | 119.873.536 B | 953,1 ms | 1.312,4 ms | 148,3 MiB |

## Comprobaciones y compilaciones

| Comprobación | Resultado |
| --- | --- |
| Antes de los ajustes locales | 184 pruebas Jest en 18 suites, incluidas las dos añadidas desde GitHub y los bancos GPS y de desbloqueos. 106,671 s. |
| TypeScript, ESLint y dependencias | `npm run typecheck`, `npm run lint` y `npx expo install --check` superados. Expo Doctor 20 de 20. |
| Jest final con `-Benchmarks` | 189 pruebas en 19 suites. Cero fallos y cero omitidas. 116,619 s. Se corrigió la prueba de miniatura para insertar la precisión obligatoria del dato de prueba. La muestra esperada se conservó. Se añadió un caso de cancelación del selector de carpetas. |
| Python | 17 pruebas de catálogos y lugares superadas en 13,445 s. Se ejecutaron también `python -m tools.geography.benchmark` y `python -m tools.geography.landmarks.benchmark`. [Banco geográfico](../dist/QA-Fase22/geography-bench.json) · [Banco de lugares](../dist/QA-Fase22/landmarks-bench.json) |
| Android | El [APK final independiente](../dist/Terra-Uncovered-Android-Fase22.apk) pesa 147.568.510 bytes. La compilación de la fase duró 6 min 22 s y la recompilación del ajuste de copias tomó 56 s. Se actualizaron ambas compilaciones con `adb install -r`. En laboratorio se conservaron los hashes de 16 tablas sintéticas en ambas pruebas, incluidas huellas, fotos, expediciones y agregados diarios. SQLite devolvió `ok`, `wal` y esquema `13`. [Base previa](../dist/QA-Fase22/android-antes.json) · [Prueba de actualización y navegación](../dist/QA-Fase22/android-despues.json) · [Comprobación de la versión final](../dist/QA-Fase22/android-copia-final.json) |
| iOS | Xcode y la firma de Apple quedan fuera de este entorno Windows. Se validó la configuración y se generó el [bundle Hermes](../dist/ios-fase22/_expo/static/js/ios/index-3fccaeb45fc3a042eb7b578878bf1913.hbc) de 21.039.358 bytes. Quedan pendientes el IPA, la ejecución nativa y la prueba en iPhone. |

SHA-256 del APK final `16B6A64F3342011130A5BD15E7F85F1A71D2A959470D266F81FFC7D33532C4AB`. Las medidas de arranque y la prueba GPS corresponden a la primera compilación de la fase. En modo avión se abrieron mapa, pasaporte, diario, progreso, Descubrir, ajustes de catálogos y copias. Con ubicaciones inyectadas por el emulador, los puntos guardados pasaron de 222 a 228 antes de bloquear y a 233 con la pantalla bloqueada. La bandeja quedó vacía al terminar. La exportación manual produjo una copia cifrada de 7.611.237 bytes en una carpeta del emulador. [Prueba Android](../dist/QA-Fase22/android-despues.json)

Al cancelar el selector de carpeta, la compilación inicial mostraba un aviso de error de exportación. La versión final reconoce el código de cancelación y el mensaje nativo exacto cuando la compilación Android cambia el nombre de la excepción. Los errores reales de escritura conservan su tratamiento. Jest cubrió ambos casos. En el emulador se abrió el selector nativo con el APK final y se comprobó que cancelar volvía a Copias sin aviso de error ni confirmación de guardado. Se verificaron también la firma de pruebas y la alineación ZIP de 16 KiB del APK final. [Registro final de Android](../dist/QA-Fase22/android-copia-final.json)

| Arranque en frío del AVD | Beta anterior, `TotalTime` | Fase 22, `TotalTime` |
| --- | ---: | ---: |
| Mapa | 4.362 ms | 3.495 ms |
| Pasaporte | 1.857 ms | 1.024 ms |
| Diario | 2.559 ms | 1.053 ms |

Cada cifra procede de una sola apertura de actividad tras `force-stop`, durante trabajo de laboratorio en el mismo equipo. El perfil de la beta anterior y la carga simultánea de Windows pueden influir. Con el diario abierto, Android reportó PSS de 126.950 KiB antes y 127.042 KiB después. Las medidas quedan como referencia de emulador y requieren repetición aislada para atribuir un efecto. [Mapa](../dist/QA-Fase22/map.png) · [Pasaporte](../dist/QA-Fase22/passport.png) · [Diario](../dist/QA-Fase22/journal.png)

## Evidencia local y próximos pasos

| Bloques | Estado y alcance |
| --- | --- |
| 001 y 002 | En revisión. Concepto y públicos auditados. Quedan por observar valor percibido y motivación sin viajes en la beta. |
| 003 | Verificado mediante pruebas de búsqueda, visitas e historial. Comprensión de premios pendiente de observar. |
| 091 y 094 | Arquitectura y calidad del código verificadas mediante pruebas en sus casos cubiertos. |
| 092 | Actualización e integridad verificadas en emulador. La concurrencia de SQLite y las estadísticas se comprobaron también en escritorio. |
| 095 | Verificado mediante bancos sintéticos y planes de consulta. La batería, la fluidez y el perfil React en teléfonos modestos están pendientes. |
| 097 | Verificado en escritorio y emulador Android para los casos del informe. iOS tiene exportación Hermes y requiere firma y prueba nativa. |

Los resultados de compilación, ejecución y planes se detallan al cierre de esta sección. La prioridad recomendada para la fase 23 es medir con dispositivos reales GPS bloqueado y recuperación tras pérdida de señal. Conviene correlacionar el trabajo de la cola, profundidad WAL y el consumo de energía con un recorrido control. El contador de renderizados y la apertura de catálogos en móviles modestos requieren un perfil nativo repetido. [Protocolo físico](PRUEBAS_GPS_DISPOSITIVOS.md) · [Plan maestro](PLAN_MAESTRO_100_BLOQUES.md)
