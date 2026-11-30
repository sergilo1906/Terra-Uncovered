# Fase 18 · Mapas sin conexión y conservación del progreso

## Punto de partida

La rama `main` partía de `2f2cfe771adab1312e45d7d636155fd044252527`. Cuando se consultó `origin/main`, el único avance remoto era `1c28ddc70d844629dce33dac5c56a631dbf1edc0`. Antes de aplicar el avance se guardó el árbol local, incluidos los archivos propios aún sin seguimiento, en `refs/terra-checkpoints/before-phase18` (`be47b6024309e4b7681c12c563b8703c1d2aa783`) y en `%LOCALAPPDATA%\TerraUncoveredToolchain\phase18\before-phase18.bundle`. La copia del `stash` es `9427db3122c60cf26791b0b7627e94ed39db4ece`. SHA-256 del bundle `D0DDFBCFC81A517DB663B646042299BBD9ED03D28CFB60BA5C5E2EC4ED5BFF2B`.

Se hizo el avance rápido y se integraron los solapamientos de `README.md`, `src/database/fogCells.ts` y `tests/fog.test.ts`. Al comparar el resultado inicial con el punto de restauración, solo cambiaban esos tres archivos. Las 12 pruebas iniciales de niebla pasaron. Se conservaron los generadores, los catálogos de capitales y lugares, los desbloqueos, el GPS, la niebla y las pantallas de las fases 12 a 17. [Arquitectura territorial](ARQUITECTURA-TERRITORIAL.md) · [Auditoría 16.5](FASE_16_5_AUDITORIA_CORRECTIVA.md) · [Diseño de la fase 17](FASE_17_DISENO_UI_UX.md)

El margen de consulta ahora utiliza el mayor de los límites de interpolación normal y rápida. La prueba de integración guarda un segmento de unos 347 m a 28°, 57° y 81° de latitud y en el antimeridiano. Después consulta las teselas, construye la máscara, reabre SQLite y vuelve a procesar el mismo tramo. La suite de GPS cubre el desplazamiento terrestre rápido, incluido el tren. El GPS conserva su radio de 40 m y la cámara carece de capacidad para registrar descubrimientos.

## Qué guarda cada almacén

| Almacén | Contenido y función |
| --- | --- |
| `SQLite/terra-uncovered.db` | Progreso, expediciones, ruta, fotos, marcadores, preferencias, estadísticas, visitas, premios y evidencias. SQLite usa WAL, claves primarias y transacciones. La base sigue en la versión 13. |
| `assets/geography` y `assets/landmarks` | Recursos reinstalables. Se incluye el índice mundial y el detalle de Irlanda y España, junto con el atlas Natural Earth y su rotulación básica. |
| `terra-geography` | Catálogos verificados de territorios y lugares. Los nombres y las geometrías describen datos públicos. Los sellos y su fecha viven en la base personal. |
| `SQLite/terra-catalog-transfers.db` | Tareas de catálogos, estado, bytes y espera de reintento. El caché `terra-catalog-transfers` guarda los parciales con nombre aleatorio. |
| `terra-maps` | Regiones MBTiles instaladas y archivos `.mbtiles.part` que se pueden retomar. |
| Caché ambiental de MapLibre | Recursos obtenidos al navegar, con un límite ambiental de 32 MiB. Se puede limpiar desde Datos y almacenamiento. |
| Caché privada de copias, `terra-backups` y `terra-recovery` | Área de trabajo temporal, copias periódicas cifradas y estado anterior recuperable durante un reemplazo. |
| `terra-uncovered-simulation.db` | Entorno separado de desarrollo. |

**Ajustes → Datos y almacenamiento** muestra la base con sus archivos auxiliares, las fotos, los catálogos incluidos y descargados, los mapas guardados, la caché, los temporales y el espacio libre. Los bytes de las fotos corresponden al texto base64 que ocupa SQLite y ya están incluidos en el tamaño de la base. El total es la suma de los componentes identificados en la pantalla. Las cifras del contenedor del sistema pueden incluir recursos adicionales o duplicados de instalación.

El botón de limpieza de temporales retira archivos vencidos de trabajo y pide un checkpoint pasivo de SQLite. Las transferencias válidas pendientes se conservan. Para recuperar el espacio ocupado por ellas puedes cancelar el catálogo o eliminar el mapa pendiente. Borrar la caché ambiental, una región o un catálogo afecta a ese recurso. Las huellas, distancias, visitas y expediciones se mantienen.

## Viajar sin conexión

El GPS, SQLite y las reglas de exploración funcionan con las posiciones válidas que entregue el dispositivo. Se guardan los puntos, la distancia y la huella. Los datos locales resuelven países, regiones, capitales, lugares y objetivos cuando tienen cobertura. Ante falta de detalle se conserva la evidencia. El mapa, diario, pasaporte e historial pueden abrirse con datos locales. Los avisos de conexión, GPS y mapas se tratan por separado.

1. Para preparar un viaje, en **Ajustes → Catálogos territoriales** busca el país. Elige el paquete territorial y el de lugares si ambos están disponibles.
2. En **Ajustes → Mapas sin conexión** busca el país, la región o la ciudad. También puedes encuadrar la zona y abrir **Mapa → Vistas y filtros → Mapas sin conexión**. El área es el rectángulo de cobertura. Puede incluir municipios vecinos.
3. Escoge el último nivel a guardar entre 6, 9, 12 y 14. La pantalla muestra las teselas exactas planificadas, el espacio libre y los datos previstos. **Medir tesela de muestra** consulta la edición y mide una tesela real. El tamaño estimado varía con la densidad de cada tesela. La muestra se reutiliza.
4. Confirma **Descargar región**. Los mapas guardados muestran la edición, el tamaño real y **Abrir en el mapa**. Si sales, vuelve a **Reanudar descarga**. Si quieres quitarlo, usa **Eliminar región**.

El atlas mundial Natural Earth y sus rótulos básicos están disponibles desde la primera apertura. A escala de calle, una región guardada muestra la red viaria, edificios, agua y vegetación con la paleta del atlas. Los nombres locales y la elevación detallada siguen disponibles en línea. El aviso del mapa indica si se ve el atlas mundial, una región guardada o el detalle en línea. La niebla y los descubrimientos proceden de la misma base en todos los estilos. [Fuentes del mapa](SEGURIDAD-Y-PRIVACIDAD.md#cartografía-y-conexiones) · [Natural Earth](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/)

### Elección del formato y condiciones de descarga

MapLibre React Native 11.5 ofrece paquetes offline y caché ambiental. Su API pública recibe un estilo y una región. El trabajo usa la API ambiental para la caché y archivos MBTiles para poder controlar cada petición y verificar el paquete antes de montarlo. MapLibre nativo interpreta la URL local `mbtiles:///…` y lee teselas vectoriales gzip con filas TMS. Los estilos regionales suprimen descargas de fuentes tipográficas, símbolos con glyphs remotos y elevación. [MapLibre OfflineManager](https://maplibre.org/maplibre-react-native/docs/modules/offline-manager/) · [Lector MBTiles de MapLibre Native](https://github.com/maplibre/maplibre-native/blob/main/platform/default/src/mln/storage/mbtiles_file_source.cpp) · [Especificación MBTiles](https://github.com/mapbox/mbtiles-spec/blob/master/1.3/spec.md)

OpenFreeMap permite la descarga explícita regional hasta 3.000 teselas, 50 MB y cuatro peticiones simultáneas, con identificación de la app. Se realiza una petición de tesela a la vez, con `TerraUncovered/1.0 (app.terrauncovered.mobile)` como `User-Agent`. Se limita cada respuesta y se reserva un margen de 2 MB antes de solicitar otra. Las teselas y su edición se fijan con el TileJSON público del proveedor. El índice de cada tesela se confirma en SQLite al guardarla. La instalación exige el total previsto y `quick_check`. Si hay una actualización, el paquete anterior se conserva hasta acabar la nueva. [Condiciones de OpenFreeMap](https://openfreemap.org/tos/) · [URLs y ediciones](https://github.com/hyperknot/openfreemap#tile-versions)

La descarga abarca únicamente las teselas vectoriales de OpenFreeMap. Los servicios públicos de teselas de OSMF restringen la descarga offline y el relieve de Terrain Tiles se mantiene como recurso en línea. Se conservan las atribuciones de OpenStreetMap y sus proveedores. Para áreas que cruzan el antimeridiano, selecciona dos regiones. El nivel 14 es el máximo que ofrece la fuente base. MapLibre puede ampliar su detalle vectorial para acercarse más. [Política OSMF raster](https://operations.osmfoundation.org/policies/tiles/) · [Política OSMF vectorial](https://operations.osmfoundation.org/policies/vector/) · [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)

## Catálogos y colas

Los manifiestos incorporados fijan versión, formato, tamaño y SHA-256 de cada archivo. Las URL públicas apuntan a la revisión `2f2cfe771adab1312e45d7d636155fd044252527`. Esa dirección es independiente de la rama principal y solo contiene el identificador del catálogo público. Para una edición futura se pueden alojar los archivos como estáticos, adjuntos de Releases o en almacenamiento de objetos. La URL publicada debe servir los bytes del manifiesto correspondiente por HTTPS sin autenticación en la app. Si deja de estar disponible, se puede importar el archivo verificado mediante el selector nativo.

Se descargaron los dos archivos oficiales de Estados Unidos desde la revisión fijada. El territorial pesó 1.892.352 bytes y el de lugares 716.800 bytes. Ambos coincidieron con el SHA-256 del manifiesto, identificaron el mismo país y pasaron `quick_check`.

La automatización se activa desde **Catálogos territoriales**, en modo solo Wi-Fi o también por datos. Empieza desactivada. Cuando el GPS confirma el país, las colas territoriales y de lugares, junto con los tramos y objetivos pendientes, permiten pedir los paquetes apropiados. La app verifica tamaño, hash, metadatos y `quick_check` antes de mover un archivo al directorio instalado. La publicación del archivo no modifica las tablas personales. Después se reevalúa únicamente el país correspondiente con transacciones y claves de cada evidencia. Se mantienen los sellos históricos y las fechas con sus identificadores. Las versiones de geometría y reglas se guardan por separado.

El gestor muestra estados de espera, descarga, verificación, interrupción y cancelación. Evita descargas duplicadas de un mismo encargo. Una reapertura permite verificar y publicar un temporal completo. Si está incompleto, la app reinicia solo ese archivo. Aunque el servidor probado anuncia `Range`, los manifiestos autentican el archivo completo. La reanudación por byte necesitaría asociar el parcial a la identidad de la misma respuesta y volver a comprobar su hash completo. El MBTiles se recupera por teselas completas confirmadas. [Expo FileSystem 58](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/)

La captura GPS usa la tarea nativa que ya existía. Los mapas y catálogos conservan su estado si la app pasa a segundo plano y se detiene la transferencia. Se recupera al abrir la app según la política y el paso explícito de reanudar cuando corresponda. iOS y Android pueden suspender o terminar la aplicación. Las copias periódicas se generan en primer plano. [Expo Location 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Expo BackgroundTask 58](https://docs.expo.dev/versions/v58.0.0/sdk/background-task/)

## Retención, integridad y recuperación

`gps_inbox` guarda lotes pendientes con clave de tiempo. El procesador filtra calidad, saltos y duplicados y escribe ventanas de puntos. Consume las filas de la bandeja al confirmar el progreso del mismo lote. Los puntos aceptados permanecen en `route_points` para diario y exportación. `territory_strokes` y `cells` conservan la huella y la superficie. El diario puede borrarse sin borrar la huella. Las visitas pendientes y los segmentos nuevos se conservan hasta completar su clasificación. Los contadores derivados, el pasaporte y los sellos se actualizan por lotes y con claves únicas.

Las consultas espaciales buscan por tesela, fecha y coordenada. La máscara lee páginas y reutiliza su caché. Las evidencias territoriales pendientes se consultan por país. Las estadísticas de superficie y distancia evitan recorrer todos los archivos. Se mantuvo la precisión y la retención histórica de posiciones aceptadas. SQLite reutiliza páginas liberadas. La limpieza de temporales usa un checkpoint pasivo y deja que lectores activos acaben sus operaciones.

Una escritura crítica usa `BEGIN IMMEDIATE`, `busy_timeout` y claves externas. Un fallo de disco revierte el lote. Las migraciones comparten la transacción de apertura y respetan versiones posteriores. La app informa si detecta corrupción, espacio insuficiente o una versión posterior. Los restos de una base corrupta se conservan y se puede reintentar la apertura. La reparación de páginas corruptas de la base activa sigue fuera del flujo de la app. Con una copia válida se puede restaurar desde otra instalación operativa. Conserva el dispositivo o contenedor original si necesitas investigar una corrupción.

## Copias `.terra` y traslado de teléfono

La copia contiene el progreso personal, incluido el estado territorial, la distancia original y nueva, coordenadas, fotos, diarios, logros, marcadores, preferencias y evidencias aún pendientes. El archivo es portable entre plataformas. Los catálogos, mapas descargados, caché, permisos del sistema y clave del almacén seguro del dispositivo se gestionan por separado.

Se mantiene el formato `.terra` v1 con AES-256-GCM de Expo Crypto. Cifra de forma incremental en bloques de 256 KiB. La cabecera, el tamaño y el orden se autentican. El límite de la instantánea sin cifrar es 1 GiB. La app admite copias SQLite compatibles de los esquemas 6 a 13. La exportación comprueba espacio, toma una instantánea SQLite consistente y solo entrega el archivo una vez cifrado. [Expo Crypto 58](https://docs.expo.dev/versions/v58.0.0/sdk/crypto/) · [Expo SQLite 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)

1. Abre **Ajustes → Copias de seguridad → Exportar copia cifrada**. Guarda la clave fuera del teléfono y separada del archivo. En Android, el selector de carpetas autoriza el destino. En iOS, usa Archivos desde el panel de compartir.
2. En el receptor, finaliza antes cualquier expedición abierta. Pulsa **Importar progreso** y elige el archivo. Android lee por bloques el documento concedido por el selector y verifica el tamaño antes de pedir la clave. La app compara esquema, tablas, referencias, métricas, celdas y datos. Lee inicialmente con `trusted_schema=OFF` y `query_only=ON`. Migra primero la copia temporal si hace falta.
3. Revisa el resumen. Tras confirmar **Reemplazar progreso**, se pausa la captura, se verifica otra vez el espacio y se conserva una instantánea recuperable del receptor. La API de copia SQLite aplica el estado validado y se comprueba la integridad. Si falla la verificación final se intenta recuperar el estado anterior. Si esa recuperación también falla, la copia anterior permanece en el teléfono.
4. Abre el mapa y consulta el diario y el pasaporte. El GPS queda pausado. Para volver a registrar, actívalo y concede los permisos que pida ese dispositivo.

La operación restaura un estado completo. Para combinar dos historiales divergentes haría falta resolver el solapamiento espacial de huellas, puntos y huellas de distancia, además de evitar duplicar las acreditaciones. Conserva una exportación separada del receptor si también la necesitas.

La frecuencia opcional semanal o mensual prepara una copia cifrada cuando la app está activa y vence el intervalo. El ajuste manual es el inicial. Se conserva la última copia local completa y se indica su fecha real de generación. En la copia programada, la clave se guarda en SecureStore con Android Keystore o iOS Keychain. El usuario la ve cuando activa el modo y puede recuperarla desde Ajustes. Usa **Exportar copia programada** para guardarla fuera del dispositivo. Los proveedores de documentos, iCloud Drive o Drive solo reciben el archivo si el usuario elige ese destino. Una copia local se pierde si se pierde el teléfono y el archivo nunca salió de él. [Expo SecureStore 58](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/) · [Transferencia en iOS](IOS.md)

Android desactiva la copia automática de los datos del contenedor. El plugin de iOS excluye SQLite, mapas, catálogos, copias periódicas y recuperación local, con protección hasta el primer desbloqueo. Los servidores cartográficos ven índices de las teselas solicitadas, IP y metadatos de conexión. Las descargas de catálogos indican el paquete por país y los metadatos HTTP. El historial GPS y las claves quedan en el dispositivo, salvo la copia que el usuario comparte de forma explícita. [Detalle de privacidad](SEGURIDAD-Y-PRIVACIDAD.md)

## Pruebas y rendimiento

Se usaron progresos sintéticos. En Jest se ejecutaron las pruebas de versiones antiguas, esquemas futuros, corrupción, claves incorrectas, copia manipulada, disco lleno, reemplazo repetido, recuperación tras un fallo final, interrupción GPS, carga del mapa por teselas y no duplicación de evidencias. Las pruebas de catálogos simularon una respuesta incompleta, rechazo en instalación, tamaño insuficiente, cola restaurada y dos peticiones simultáneas del mismo catálogo. Las pruebas Python validaron 259 ficheros territoriales y 259 de lugares, y ejecutaron 17 casos de geometría, cobertura y atribución.

El script `node scripts/benchmark-backup.cjs <carpeta>` midió el motor de SQLite y el formato criptográfico en Windows y Node 22.23.5 con ficheros reales, no en un móvil. Cada base contiene 5.941 celdas, 230 desbloqueos, 2.500 visitas y 16 entradas de foto. Hay 2.500, 25.000 y 250.000 huellas respectivamente. La consulta recorre las páginas de huellas seleccionadas. El máximo RSS es de todo el proceso. El espacio temporal de exportación es la suma medida de la instantánea y el archivo cifrado, antes de la reserva de seguridad. Los módulos criptográficos se conectan a Node para reproducir el mismo formato AES-GCM de la app durante esta medición.

| Ubicaciones | SQLite MiB | Consulta ms | Instantánea ms | Cifrado ms | Descifrado ms | Validación ms | Reemplazo ms | Espacio temporal MiB | RSS máximo MiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10.000 | 6,75 | 12,9 | 30,4 | 26,2 | 21,5 | 187,4 | 45,0 | 13,5 | 127,6 |
| 100.000 | 16,53 | 418,7 | 580,5 | 1.896,1 | 679,3 | 1.149,0 | 920,8 | 33,1 | 134,1 |
| 1.000.000 | 114,32 | 1.341,9 | 538,1 | 547,4 | 422,3 | 2.268,0 | 2.075,2 | 228,7 | 151,0 |

La comparación comprobó los recuentos, el área, la distancia total y fechas en los tres tamaños. El orden de los tiempos refleja una ejecución compartida con otras tareas del equipo y no sirve para extrapolar. El límite actual de 1 GiB deja margen para este perfil sintético. Un historial con muchas fotografías puede alcanzarlo antes y la exportación pedirá suficiente espacio para la instantánea y los archivos de trabajo. La duración real en años depende de cuántos puntos se registren, de la dispersión geográfica y del diario. La latencia visual, el consumo de batería y la cobertura GPS en movimiento requieren un teléfono.

`scripts/benchmark-fog.cjs` volvió a ejecutar la consulta y la composición de niebla sobre copias de las bases sintéticas de la fase 17. Las medianas incluyen SQLite y geometría JavaScript en el ordenador. Con las 240 actualizaciones incrementales de la prueba, la mediana fue 0,7 ms y el percentil 95 fue 5 ms. El caso de ciudad densa tarda alrededor de un segundo en frío con 100.000 o más celdas. Es el caso a vigilar al probar el mapa en un móvil. [Guía de optimización](OPTIMIZACION.md)

| Celdas | SQLite MiB | Vista de ciudad ms | Vista de calle ms | RSS del proceso MiB |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 0,46 | 112,4 | 133,3 | 454 |
| 10.000 | 1,98 | 232,2 | 182,5 | 572 |
| 100.000 | 17,70 | 932,3 | 180,5 | 571 |
| 1.000.000 | 175,68 | 921,2 | 176,5 | 571 |

Las cuatro bases pasaron `quick_check`. El RSS incluye la generación de las muestras, caches de JavaScript y SQLite. El resultado no mide FPS ni el consumo del móvil.

### Herramientas y compilaciones

| Comprobación | Resultado |
| --- | --- |
| `npm run typecheck` y `npm run lint` | Correctos. |
| `npm test -- --runInBand` con `TERRA_GPS_BENCHMARK=1` y `TERRA_UNLOCK_BENCHMARK=1` | 178 pruebas correctas en 17 suites. Incluye la cola de un millón de observaciones y las consultas de desbloqueos indexadas. |
| `npx expo install --check` y `npx expo-doctor` | Dependencias compatibles. Doctor 20/20. Se añadieron SecureStore 58.0.3 y `fflate` 0.8.3 para el almacén de claves y gzip de MBTiles, respectivamente. |
| Generadores Python y validadores de catálogos | 17 pruebas correctas. Se validaron los 259 archivos de cada catálogo. |
| Android | APK autónomo `arm64-v8a` y `x86_64` construido con Gradle y Hermes. Se instaló en el emulador Android 16, con el identificador y el certificado local utilizados en fase 17. |
| iOS | Bundle Hermes en `dist/ios-fase18` y configuración introspectada. Identificador `app.terrauncovered.mobile` y modo `location`. Falta construir y firmar el binario iOS y ejecutarlo en un iPhone. |

La prueba sintética Irlanda → Estados Unidos registró dos tramos locales y conservó ambos países. La separación en el tiempo dejó un corte en vez de una línea sobre el Atlántico. Las dos posiciones de destino quedaron pendientes de detalle. Después de entregar el catálogo en la prueba, el proceso por país recuperó las fechas de la región y mantuvo las distancias, la ruta y la superficie en el segundo intento.

En el APK Android, una muestra independiente de Estados Unidos mantuvo dos evidencias pendientes mientras las descargas estaban deshabilitadas. Al activar solo Wi-Fi, instaló los dos paquetes oficiales y procesó ambas observaciones. Las entradas geográficas pasaron de 1 a 3. La muestra conservó sus 92 celdas, su huella, su expedición y 4.059,73 m². Las observaciones de esa muestra no acreditaron una visita a un lugar. La acreditación de estancias tiene cobertura separada en la suite de integración.

En Android, la descarga regional en torno a Cork se interrumpió tras guardar una tesela y se retomó al abrir la app. Completó 36 teselas con 6.902.797 bytes recibidos y `PRAGMA quick_check=ok`. En modo avión se abrió el paquete guardado. La captura muestra las calles, el río y una huella de progreso de la muestra. Al limpiar la caché se mantuvieron el paquete, las 38.612 celdas, 2 expediciones, 214 huellas y 2 desbloqueos. Se usaron perfiles secundarios con restauración del estado de pruebas al terminar. Los archivos están en `dist/QA-Fase18`.

La prueba del GPS usó ubicaciones inyectadas en el emulador Android limpio y permisos del sistema concedidos para el ensayo. El consentimiento de la app empezó desactivado. Tras activarlo, el primer trayecto descubrió 190 celdas. Una posición repetida con pantalla apagada conservó el estado anterior. Movimientos nuevos iniciaron otra expedición y guardaron 7 puntos con la pantalla bloqueada y el modo avión. La pausa se mantuvo al reabrir y SQLite devolvió `quick_check=ok`. `adb unroot` se desconectó durante la limpieza final, después de guardar y comprobar los resultados.

La transferencia Android generó una copia programada de 7.074.577 bytes en el emulador aislado. Se comprobó la igualdad de los archivos del emisor y receptor y se reinstaló la app antes de importar por el selector de Android. La app pidió la clave, mostró un resumen y restauró el archivo tras confirmar. Se compararon recuentos y el hash de las filas de 15 tablas. Coincidieron los 10.000 puntos de ruta, 5.941 celdas, 2.500 huellas, 16 expediciones, 16 fotos, 2.501 visitas a lugares y 230 desbloqueos, además de los marcadores, logros, estadísticas, fechas y observaciones pendientes. SQLite quedó íntegro y el GPS pausado. La prueba se hizo con dos instalaciones consecutivas en el mismo emulador. Los avisos de System UI y las desconexiones de ADB provocaron intentos fallidos. También se corrigió una comprobación del guion que interpretaba mal las etiquetas del diálogo de clave.

### Criterios de aceptación

| Criterio | Evidencia y alcance |
| --- | --- |
| 1. Progreso sin Internet | El GPS del emulador registró una nueva ruta con pantalla bloqueada y modo avión. La recepción real en campo queda pendiente. |
| 2. Mapas disponibles | APK Android en modo avión con el mapa MBTiles de Cork y el atlas mundial incorporado. |
| 3. Instalación segura de catálogos | El APK descargó, verificó e instaló los dos paquetes de Estados Unidos tras autorizarlo. Validadores del proyecto y pruebas de descargas controladas. |
| 4. Descarga interrumpida | Se cerró la app durante la descarga y se retomó el MBTiles. Las pruebas de catálogos probaron bytes incompletos y errores al instalar. |
| 5. Reprocesamiento de evidencias | Itinerario sintético con cambio de país, recompensas y repetición idempotente en las pruebas de integración. |
| 6. Copia cifrada | El cifrado, la clave incorrecta, la alteración y la versión futura se probaron con ficheros. En Android se generó y descifró una copia periódica por el flujo de archivos del sistema. |
| 7. Restauración | Dos instalaciones Android de laboratorio conservaron en la copia los recuentos, fechas y valores de 15 tablas. Las pruebas de SQLite cubrieron el reemplazo repetido y la reversión. Falta la transferencia física entre plataformas. |
| 8. Migraciones | Versiones antiguas y reversión completa de una migración fallida en SQLite real. |
| 9. Limpieza de caché | Probada en el APK Android. Conserva el mapa descargado y los recuentos de progreso. |
| 10. Crecimiento del almacenamiento | Medido en Windows con hasta un millón de ubicaciones y otro conjunto de un millón de celdas. |
| 11. Gestión de errores | Pruebas de espacio, corrupción, catálogos cortados, autenticación, migración y transacciones GPS. |
| 12. Android | Compilado e instalado en Android 16. Se verificaron el mapa, la caché, los catálogos, el registro GPS de laboratorio y la transferencia entre instalaciones. |
| 13. iOS | Bundle y configuración comprobados. Falta instalar una compilación firmada en un iPhone. |
| 14. Commit externo | Integrado con restauración local. Pruebas unitarias y de lectura de huellas en distintos límites y latitudes. |
| 15. Regresiones | Suite automatizada completa aprobada. La verificación física de GPS, batería y cambios de teléfono sigue abierta. |
| 16. Limitaciones | Documentadas en los apartados de mapas, persistencia, copia y pruebas. |

El APK de prueba está en `dist/Terra-Uncovered-Android-Fase18.apk` y pesa 147.414.241 bytes. Su SHA-256 es `54C797945CD295E680140E52FCA25C72EA59F95A573C8EE82F903DA37FDEABDE`. [Arranque y compilación en Windows](GUIA.md) · [Firma y distribución interna de iOS](IOS.md)
