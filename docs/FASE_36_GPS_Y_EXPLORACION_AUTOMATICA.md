# Fase 36 · GPS y exploración automática

Implementación local para Terra Uncovered 1.1.1. La configuración de iOS usa el build 6 y la de Android el versionCode 5. La validación física y el IPA agrupado quedan pendientes.

## Qué fallaba

- El botón de ubicación saltaba la lectura nueva si detectaba una captura activa. Solo quedaba una caché con un máximo de 30 s y 50 m.
- La cámara inicial dependía de una posición guardada por una expedición. En reposo o con baja precisión podía faltar el indicador aunque el dispositivo hubiera entregado coordenadas.
- En el código anterior a 1.1.1, la validación entera rechazaba las marcas fraccionarias de iOS. La fase 36 aplica la normalización antes de filtrar en los puntos de entrada visual y físico.
- La primera instalación carecía de un contexto para conservar una estancia sin viaje previo. El panel del mapa daba protagonismo al inicio manual de expediciones.
- El registro de una tarea en Expo indica que la petición existe. Los cortes informados en iPhone quedan pendientes de reproducir en la nueva compilación y con datos de última entrega. [Incidencias de partida](KNOWN_ISSUES.md)

## Decisión sobre Expo y Core Location

El proyecto tiene Expo SDK 58, Expo Location 58.0.24, Expo Task Manager 58.0.15 y Expo SQLite 58.0.18. La revisión en línea de Expo actualizó seis versiones dentro del SDK 58. Expo quedó en 58.1.2 y React Native en 0.88.2. El mínimo documentado de Expo es iOS 16.4. La entrada global `index.js` carga `backgroundTask.ts` antes de Expo Router. [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [TaskManager](https://docs.expo.dev/versions/v58.0.0/sdk/task-manager/)

En la versión instalada, `EXLocationTaskConsumer.m` usa un `CLLocationManager` con actualizaciones estándar, cambios significativos, `distanceFilter`, tipo de actividad y entrega diferida. `EXTaskService.m` actualiza las opciones de la tarea existente. El puente legacy ofrece velocidad, rumbo, precisión horizontal y vertical y marcas simuladas cuando las expone la plataforma. La precisión de velocidad de Core Location queda fuera de este puente. La clasificación usa el desplazamiento observado, el margen de error y la velocidad disponible. [Core Location y precisión](https://developer.apple.com/documentation/corelocation/getting-the-current-location-of-a-device)

| Opción | Evaluación |
| --- | --- |
| A · Conservar Expo | Corrige los fallos confirmados en JavaScript y conserva una sola captura física y el mismo SQLite en ambas plataformas. Se puede ajustar cadencia y distinguir las entregas del estado inferido. Es la opción implementada. |
| B · Expo visual y Swift en segundo plano | Permitiría exponer diagnósticos o servicios adicionales. Exige coordinar el relevo de captura y resolver persistencia y recuperación sin duplicar muestras. Requiere pruebas de ciclo de vida y firma en iPhone. |
| C · Captura iOS unificada en Swift | Ofrecería control sobre el gestor y su persistencia. Aumentaría el mantenimiento del puente con SQLite y exigiría un repertorio de pruebas nativas. Las API de eventos modernos requieren rutas de compatibilidad para iOS 16.4. |

`CLLocationManager` cubre el mínimo de iOS. Los cambios significativos son una señal energética de desplazamiento importante, por lo que la app conserva las actualizaciones estándar para cubrir la huella de 40 m. La monitorización nativa de visitas entrega estancias de granularidad propia del sistema. El motor local sigue necesitando muestras para acreditar un monumento con sus reglas. `CLLocationUpdate` y `CLBackgroundActivitySession` llegan a partir de iOS 17. `CLServiceSession` llega en iOS 18 y debe restaurarse cuando corresponda al reactivarse el proceso. Las opciones de Expo permiten mejorar el comportamiento observado antes de añadir otro puente. [Cambios significativos](https://developer.apple.com/documentation/corelocation/cllocationmanager/startmonitoringsignificantlocationchanges()) · [Visitas](https://developer.apple.com/documentation/corelocation/cllocationmanager/startmonitoringvisits()) · [Actualizaciones en directo](https://developer.apple.com/documentation/corelocation/supporting-live-updates-in-swiftui-and-mac-catalyst-apps) · [Autorización en iOS 18](https://developer.apple.com/videos/play/wwdc2024/10212/)

La app revisa el estado al abrir, al volver a primer plano y al cambiar permisos o perfil. Las muestras que el sistema entrega se pueden procesar con la pantalla bloqueada. iOS y Android pueden suspender o terminar el servicio. Tras un cierre forzado, vuelve a abrir la app para restablecer la captura autorizada. Las notificaciones de Android y el indicador de iOS pertenecen al sistema. [Core Location en segundo plano](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background) · [Servicios de primer plano en Android](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)

## Funcionamiento

1. **Mapa.** Al abrir o regresar, se consulta el permiso y se muestra la posición de caché si existe. La lectura visual intenta renovarla con un observador que se retira al completar la consulta, cancelarla o agotar ocho segundos. Una lectura tardía antigua se descarta frente a otra más reciente. Solo una posición con menos de 30 s puede centrar automáticamente el mapa. La caché se muestra como última ubicación conocida, con un máximo de cinco minutos. Los gestos, la vista guardada y las consultas territoriales o históricas conservan su propia cámara.
2. **Consentimiento y captura.** Desde el mapa se puede pedir ubicación durante el uso sin iniciar una expedición. La acción principal ofrece exploración automática y explica el permiso de fondo antes de pedirlo. En iOS requiere *Siempre* y *Ubicación exacta* para descubrir con la pantalla bloqueada. Si solo se autoriza el uso preciso, se puede explorar durante el uso. Una autorización aproximada sirve para el indicador visual.
3. **Evidencia.** Se normalizan timestamps y se descartan coordenadas inválidas, antiguas y simuladas marcadas por el sistema. Las muestras de hasta 22 m de error entran a la cola. Las páginas de 16 lecturas se consumen con la escritura de sus efectos en la misma transacción. Tras perder señal se separan los tramos según los límites de tiempo, velocidad, precisión y distancia. Un vuelo probable interrumpe la continuidad terrestre.
4. **Huella y visitas.** Dos lecturas coherentes en reposo a lo largo de al menos cuatro segundos permiten la primera huella de 40 m si todavía no hay celdas. La apertura automática de expedición requiere movimiento confirmado. Las visitas sin viaje conservan muestra, sesión y criterio de permanencia. Las pruebas que dependen de un catálogo se conservan hasta que pueda procesarse localmente.
5. **Pausas.** Con exploración automática, pausar la expedición suspende su entrada en el diario. Las huellas, la distancia global y las visitas válidas se siguen guardando. Al reanudar, empieza un tramo de diario separado. Pausar todo el seguimiento impide incorporar nuevas pruebas y deja recuperable la cola almacenada.
6. **Batería y recuperación.** El perfil de mayor precisión pide navegación de alta precisión mientras hay movimiento. En reposo usa una petición más moderada y limita los despertares de JavaScript. Android aplica los intervalos solicitados cuando el proveedor los admite y arranca el servicio desde la app visible. iOS usa tolerancia de distancia y entrega diferida cuando corresponde. El intervalo de Android carece de equivalente exacto en Core Location. Los ajustes por actividad tienen histéresis y el perfil activo se vuelve a revisar al abrir. [Eficiencia de ubicación en iOS](https://developer.apple.com/documentation/xcode/accessing-the-device-s-location-efficiently)

La migración v15 conserva huellas, rutas, preferencias y logros. El contexto 0 permite evidencia sin viaje. Los registros vinculados a un viaje conservan su referencia y borrado en cascada. El cursor de una expedición pausada se guarda en `gps_runtime` y se reinicia al restaurar una copia. Se mantiene la importación de SQLite v6–v14 con el mismo formato cifrado `.terra`.

El diagnóstico guarda contadores y la última transición observada en una sola fila local. Muestra permisos, perfil, hora de entrega, última ubicación válida, precisión, cola, descartes, actividad inferida y versión. El diagnóstico general carece de coordenadas. Las coordenadas de evidencias y rutas conservan la protección de la base personal y de las copias cifradas.

### Archivos por responsabilidad

| Área | Archivos principales |
| --- | --- |
| Captura, posición visual y estado | `src/location/tracking.ts`, `mapPosition.ts`, `captureState.ts`, `captureService.ts`, `backgroundTask.ts`, `useExpeditionTracking.ts`, `recordings.ts`, `status.ts`, `fixes.ts`, `trackingPolicy.ts` |
| Evidencia, historial y copias | `src/database/gpsInbox.ts`, `explorationRepository.ts`, `schema.ts`, `trackingSchema.ts`, `landmarkVisits.ts`, `territoryQueue.ts`, `discoveryLedger.ts`, `backupValidation.ts` y `src/services/localBackup.ts` |
| Consumidores | `src/maps/ExplorationMap.tsx`, `src/screens/ExploreScreen.tsx`, `SettingsScreen.tsx`, `TrackingDiagnostics.tsx`, `src/services/ExplorationProvider.tsx`, `useDiscoveryLocation.ts` y `src/i18n/{gps,strings}.ts` |
| Configuración y regresiones | `app.json`, `package.json`, `package-lock.json`, `tests/tracking.test.ts`, `tests/persistence.test.ts`, `tests/unlockIntegration.test.ts` |

## Verificación

En Windows se completaron `npm ci`, `node scripts/check-release.cjs`, TypeScript, ESLint, `expo install --check` y Expo Doctor (20/20). La ejecución con bancos de estrés pasó **309 pruebas en 23 suites** en 174,522 s. La revisión final pasó **307 pruebas en 23 suites** en 106,736 s, con los dos bancos de estrés optativos desactivados.

La inspección de Expo con `TERRA_STANDALONE=1` y `TERRA_BETA=1` confirmó ambos identificadores `app.terrauncovered.mobile`, los textos de autorización y `UIBackgroundModes = [location]` de iOS, los permisos de ubicación precisa, aproximada, segundo plano y servicio de ubicación de Android, los recursos de icono y splash, y los catálogos incorporados para el mundo, España e Irlanda.

Metro generó los bundles de producción Hermes para Android (21.234.066 B) e iOS (21.240.661 B) con 105 recursos. El resultado verifica la resolución de módulos y el empaquetado del JavaScript y los catálogos. La compilación nativa, la firma y la prueba en teléfono siguen pendientes.

Las pruebas de código usan APIs Expo simuladas, bases SQLite reales temporales y catálogos locales. Cubren caché reciente y antigua, permisos revocados, GPS desactivado, solapamiento de solicitudes, cancelación, reposo, movimiento, vuelos, discontinuidades, colas, error SQLite, repetición, migración y presencia sin viaje. El caso de pantalla bloqueada a nivel de JavaScript invoca la tarea global. La entrega de muestras en un teléfono bloqueado corresponde al protocolo físico.

El objetivo de primera lectura precisa en condiciones favorables es de **menos de 5 s**. La latencia en iPhone, la batería, los cambios de permiso en Ajustes y el arranque en ARM64 quedan pendientes. En este entorno Windows había ADB disponible sin dispositivo conectado y no había herramientas Xcode.

### Banco SQLite en Windows

Se ejecutó el mismo banco GPS con Node 22.23.5 sobre `1f9bb88` y sobre la fase 36, en ejecuciones exclusivas. Cada escenario mide ocho páginas de 16 lecturas. El máximo incluye la primera página en frío.

| Entradas en cola | Mediana antes / después | Máximo antes / después | Recepción fase 36 | SQLite antes / después |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 15 / 13 ms | 191 / 122 ms | 9 ms | 466.944 / 479.232 B |
| 10.000 | 11 / 11 ms | 20 / 19 ms | 7 ms | 2.318.336 / 2.330.624 B |
| 100.000 | 12 / 15 ms | 24 / 30 ms | 6 ms | 20.602.880 / 20.615.168 B |
| 1.000.000 | 11 / 12 ms | 24 / 24 ms | 10 ms | 99.090.432 / 99.102.720 B |

Con un millón de entradas, el banco mantuvo 999.872 pendientes después de procesar 128. La RSS del proceso de Node fue de 162.021.376 B antes y 157.745.152 B después. A 100.000 entradas se observaron 3 ms más en la mediana. En el banco de territorios, la consulta de progreso sobre 10.000 entradas tuvo mediana de 2 ms y p95 de 3 ms, y el reprocesado completo tardó 17.026 ms. Estos tiempos incluyen la ejecución de Jest y SQLite en Windows. El coste en la interfaz y la batería se medirán en teléfono.

## Compilación personal y actualización

`.github/workflows/ios-personal.yml` y `scripts/build-ios-unsigned.sh` conservan la compilación Release en macOS, el destino iPhoneOS, la comprobación ARM64, el bundle JavaScript incorporado, el identificador de Info.plist y la IPA para firma local. Esta fase deja el código para una compilación agrupada. La configuración se verificó con Expo, y la ejecución de GitHub Actions y la firma quedan pendientes.

Antes de actualizar, exporta una copia `.terra`, guarda su clave aparte y anota la versión instalada. Firma el IPA con la misma cuenta Apple y la misma configuración de identificador en Sideloadly. Comprueba que el identificador **efectivo firmado** coincide con el de la app anterior antes de instalar encima. El identificador de origen se comprobó en la configuración local. El de la app instalada debe comprobarse en el equipo de firma. [Instalación personal desde Windows](INSTALAR_IPHONE_GRATIS.md)

## Protocolo en el iPhone

Anota el modelo, la versión de iOS, la compilación de Terra, el perfil elegido y la última entrega que aparece en **Ajustes → Exploración → Diagnóstico GPS**. Registra el tiempo, los metros y la nueva superficie donde se indique.

| Paso | Prueba | Resultado esperado y evidencia |
| --- | --- | --- |
| 1 | Abre la app con el permiso existente. Haz una apertura en frío, otra al volver desde una segunda app y una en exterior. | Anota segundos hasta el indicador de caché y hasta la primera lectura precisa. Una posición anterior de más de 30 s no centra el mapa por sí sola. Mueve la cámara y comprueba el botón de centrado. |
| 2 | Activa la exploración automática y deja el iPhone quieto durante una hora. | Una instalación sin progreso puede revelar una primera huella. Anota área, km y expediciones al principio y al final. No aparecen nuevas huellas por pequeñas oscilaciones. |
| 3 | Con permiso *Siempre* y exacto, camina alrededor de 1 km con la pantalla bloqueada. | Anota inicio, fin y distancia de referencia. Deja el móvil guardado durante el trayecto. |
| 4 | Al terminar, vuelve a abrir el mapa y el diario. | Comprueba huella, ruta, distancia, hora de última entrega y cola pendiente. Identifica los cortes y el contexto, como túneles o edificios. |
| 5 | Repite el recorrido por la misma acera. | Sube la distancia registrada. Compara el área nueva y experiencia con las de la primera pasada. |
| 6 | Como pasajero, registra un trayecto corto en coche. | Comprueba giros y cortes de señal. El mapa separa huecos en vez de unir puntos remotos. Registra la distancia aproximada y las interrupciones. |
| 7 | Camina al aire libre en modo avión y después reconecta. | Si llegan posiciones, se guardan aunque falte cartografía de calle. Registra si el mapa carga el detalle después y si la huella había quedado guardada. |
| 8 | Prueba *Al usar*, *Siempre*, permiso denegado, ubicación aproximada y servicios desactivados. | Comprueba los avisos y el acceso a Ajustes. La ubicación aproximada aparece en el mapa y el área queda estable. La captura autorizada se reconcilia al volver. |
| 9 | Compara volver desde otra app, cerrar desde el selector y volver tras un reinicio. | Anota desde cuándo deja de haber entregas y en qué momento vuelven. Verifica que el historial y la cola guardados sigan disponibles. |
| 10 | Compara una jornada con la versión anterior y otra con la nueva. Usa el mismo iPhone, ruta, duración, brillo, ahorro de energía y condiciones aproximadas. | Anota porcentaje inicial y final, duración, actividad en Ajustes → Batería, cortes y km registrados. Repite con perfil equilibrado y ahorro para medir su coste y cobertura. |
| 11 | Tras exportar `.terra`, instala encima la nueva IPA firmada con la configuración anterior. | Verifica celdas, área, kilómetros, visitas, sellos, expediciones, fotos, marcadores y preferencias. Comprueba el build en diagnóstico y guarda el resultado sin compartir coordenadas privadas. |

En Android queda la comprobación física de precisión, permiso de fondo, notificación del servicio, bloqueo de pantalla, paso a otra app, ahorro de batería y reactivación al abrir. El registro compartido y la configuración de permisos tienen cobertura local.

La fase 37 puede usar el estado GPS y la lectura visual como entradas del diseño. El protocolo físico de esta fase debe completarse con la primera compilación agrupada antes de dar el motor por aprobado para uso diario.
