# Fase 23 · GPS, niebla y exploración física

## Base de trabajo

La fase 22 estaba completada localmente en `a0f5db7`. El árbol estaba limpio. Después de `git fetch origin`, `main` remoto apuntaba a `a37e1ff` y la rama local tenía sus propios cambios. Se guardó la referencia `checkpoint/fase23-antes-de-sincronizar` en `a0f5db7`. La rama `fase23/gps-y-niebla` integra las dos líneas mediante `915cf33`. El conflicto del plan maestro se resolvió conservando la evidencia de ambas fases. Los commits `4cf178d`, `9369935`, `a0f5db7` y `a37e1ff` quedan en la historia. [Informe de fase 22](FASE_22_ARQUITECTURA_Y_OPTIMIZACION.md)

## De la señal a la huella

Expo Location entrega muestras al observador de primer plano o a la tarea nativa registrada en `index.js`. `captureService.ts` serializa los cambios de registro y mantiene una suscripción por proceso. Centrar el mapa consulta una ubicación conocida si ya hay captura y no la guarda. `recordings.ts` valida el lote, escribe la bandeja y recupera páginas. `gpsInbox.ts`, `explorationRepository.ts` y `cellVisits.ts` confirman huellas, celdas, distancia y cursores de GPS bajo una transacción. Después, otras colas resuelven lugares y territorios con el catálogo disponible en local y evalúan premios. MapLibre lee geometría confirmada cuando la vista está activa. Cambiar la cámara, el estilo o la pantalla solo cambia la consulta de representación.

| Problema | Corrección y archivos |
| --- | --- |
| Dos muestras con la misma fecha podían ocultar una lectura buena | `fixes.ts` conserva la corrección remota y mantiene la primera si empatan en precisión. `gpsInbox.ts` reemplaza la muestra pendiente completa si otra entrega aporta menor error horizontal en el mismo contexto de captura. Nunca combina coordenadas de una muestra con velocidad o altitud de otra. Una fecha ya confirmada se descarta para evitar recontar metros o celdas. |
| Core Location emite un número de milisegundos que puede tener fracción | `recordings.ts` y `tracking.ts` normalizan al entero inferior solo al recibir un dato nativo de iOS dentro del rango seguro. Las entradas negativas, no finitas u omitidas y los milisegundos fraccionarios internos siguen rechazados. El analizador y SQLite esperan enteros. [Adaptador iOS de Expo Location](https://github.com/expo/expo/blob/sdk-58/packages/expo-location/ios/LocationUtils.swift) |
| Una lectura reciente de mala calidad podía habilitar una cadena antigua | `receivedFixes` conserva el diagnóstico de esa muestra reciente. Para aceptar precedentes exige al menos una muestra reciente utilizable en el mismo lote y huecos entre entregas de hasta 27 s. Las muestras tardías que quedarían detrás del cursor confirmado quedan fuera del recorrido. |
| El primer punto en casa abría una expedición y el reposo podía reiniciarse al superar 20 s por poco | `gpsInbox.ts` espera evidencia repetida de movimiento y conserva la muestra anterior si sigue continua. `trackingPolicy.ts` admite hasta 27 s solo para corroborar reposo. El margen considera la incertidumbre de ambos puntos. Un anclaje en reposo permite detectar un desplazamiento lento acumulado aunque falte la velocidad nativa. `engine.ts` descarta ruido dentro de ambas precisiones si el sensor declara reposo. |
| Un cierre por inactividad interrumpía las pruebas de permanencia | Si continúa la misma estancia, las observaciones se asocian a la expedición real que acaba de cerrarse. `gpsInbox.ts` y `landmarkVisits.ts` conservan temporalmente el candidato. El catálogo, las fronteras del lugar y las muestras consecutivas siguen siendo necesarios. El recorrido cerrado, su duración y su superficie no reciben puntos de esa espera. Un hueco, movimiento, pausa o cambio de seguimiento suelta la asociación. |
| Un cálculo visual cancelado podía avanzar la revisión y una actualización enviaba a cada tesela huellas lejanas | `useFog.ts` confirma la revisión cuando puede publicar el cálculo. La unión incremental usa solo las huellas pertinentes a cada subtesela. Los lotes visibles de más de 48 huellas actualizan la máscara sin preparar un fundido enorme. `ExplorationMap.tsx` detiene los efectos fuera de foco o al bloquear. `JourneyMap.tsx` suspende la carga de niebla cuando la app está inactiva. |
| El diagnóstico podía caducar según una muestra válida anterior y omitir la caducidad de una lectura imprecisa posterior | `status.ts` programa la caducidad desde la confirmación más reciente. El servicio registrado, permiso, muestra recibida, muestra válida, cola y movimiento siguen siendo señales distintas. |

### GPS, continuidad y vuelos

- Antigüedad normal de 15 s en primer plano y 90 s en segundo plano. Los precedentes de un lote de segundo plano tienen límite de 300 s, se encadenan a una lectura reciente válida y deben quedar después del cursor de confirmar. Se toleran hasta 2 s hacia el futuro por desfase. Las muestras marcadas como simuladas por el sistema se excluyen del flujo real.
- Precisión física máxima de **22 m**. La interpolación requiere, además, continuidad y precisiones de hasta 16 m en los puntos que intervienen. Salida de reposo y etiqueta de actividad se infieren de observaciones GPS. La falta de calidad suficiente puede demorar el inicio. En la caminata sintética de diez segundos entre muestras, el primer punto guardado es la muestra anterior a la confirmación, diez segundos después del primer punto observado.
- Interpolación esférica corta con centros de hasta **12 m**. Límite normal de **150 m** y **20 s**, con hasta **35 s** en el perfil de captura de batería de la expedición. **350 m** se reserva para puntos terrestres muy precisos, consecutivos en hasta cuatro segundos, con velocidad observada y nativa coherentes y altitud compatible. El estimador general usa **65 m/s** y el caso terrestre acreditado hasta **95 m/s**. Un túnel o salto incompatible abre otro segmento. Diario, mapa, miniatura y exportaciones mantienen el identificador de segmento.
- Vuelo probable combina altura, precisión vertical y velocidad. El bloque de validación rechaza velocidad o altura no finitas como indicios de vuelo. Una velocidad terrestre elevada sigue siendo posible. Tras un vuelo, tres indicios de suelo permiten reanudar y el anclaje terrestre comienza un tramo separado. Una lectura sin altitud útil o una ruta muy rápida a gran altura puede quedar indeterminada. Se mantiene la decisión conservadora y el perfil continúa usando los datos que la plataforma entrega.
- La bandeja mantiene páginas de **16** y escrituras agrupadas de hasta **60**. El proceso de segundo plano limita cada activación corriente a tres páginas y permite drenar al reabrir. La eliminación de muestras y la confirmación de los efectos ocurren en la misma transacción. No se toca el esquema **13**. Los catálogos ausentes dejan evidencias recuperables en sus colas. Se conservan 25 min de reposo para cerrar una expedición y 75 min de separación para otro viaje.

### Radio, geodesia y niebla

El radio físico es **40 m**, independiente del zoom, la pantalla, la velocidad, el país y el error GPS. El margen de consulta abarca posibles tramos con el punto final fuera de una tesela. El difuminado queda en el mapa y el error del GPS se usa para decidir si resulta razonable enlazar. Haversine normaliza la diferencia de longitudes y el motor de vectores calcula destinos, arcos cortos y distancias a los bordes. Se probaron **0, 1, 10, 40, 100, 150 y 350 m**, rumbos variados, antimeridiano, polos, simetría y arcos degenerados. Una comprobación independiente con PROJ y WGS84 dio hasta **0,2233 m** de diferencia a 40 m en las posiciones y rumbos de la muestra. En el mapa Web Mercator la máscara se limita a su latitud de representación. La geografía interna tiene pruebas fuera de ese límite. [Comparación WGS84](../dist/QA-Fase23/wgs84.json)

H3 resolución **13** contabiliza celdas completas. Resolución **11** conserva el progreso anterior por compatibilidad y se representa por el lector legado. Cada celda usa su área real y la frontera física visual se dibuja a partir de las huellas. En siete centros de muestra, la suma H3 del primer disco fue el **79,6–85,7 %** de los 5.026,5 m² del disco esférico ideal. Ese cociente cambia con el lugar y la forma de la ruta. Los polígonos de premio afectan al mapa de premio y a su sello, las huellas físicas mantienen sus propios metros y superficie. [Muestras H3](../dist/QA-Fase23/h3.json)

La máscara es opaca sobre detalle desconocido. Las formas físicas se recortan y unen en teselas. El papel y la línea exterior difuminada quedan en capas aparte. Una tesela demasiado densa se subdivide con un presupuesto y el excedente sigue cubierto. La animación nativa del descubrimiento dura **680 ms** y se retira al terminar o con movimiento reducido, bloqueo o pérdida de foco. Las recuperaciones en bloque leen la geometría persistida. Las pruebas compararon cobertura incremental y reconstruida a 150 y 350 m, también cerca del antimeridiano y en latitud alta. Se conservan las dependencias, el límite de caché H3 de **1.024** contornos y el estilo cartográfico actual.

## Energía y permisos

| Perfil | Solicitado en movimiento normal | En reposo corroborado | Particularidades |
| --- | --- | --- | --- |
| Precisión alta | 1,5 s y 0 m. Pide `BestForNavigation` mientras hay movimiento. | 12 s y 0 m. Precisión alta y agrupación solicitada fuera de primer plano. | Para trayectos donde interesa el detalle. |
| Equilibrado | 2,5 s en primer plano y 3,5 s en segundo. Precisión alta y 0 m en configuración habitual. | 16 s y 0 m. | Valor predeterminado. Con movimiento rápido pide 1 s y 5 m. |
| Ahorro | 4,5 s y 0 m. Agrupación a 10 s cuando es aplicable. | 20 s y 0 m. | Con desplazamiento rápido solicita 1,7 s y 8 m. Puede perder puntos en giros o recuperación. |

La precisión solicitada se mantiene alta en ahorro. La implementación instalada de Expo Location traduce `High` y `BestForNavigation` al mismo nivel de prioridad alta de Android. Reducir a `Balanced` en reposo puede producir muestras que superen 22 m y retrasar la detección de una salida con pantalla bloqueada. En iOS cambian precisión deseada, filtro de distancia y opciones de Core Location. Los intervalos de Android y las entregas diferidas son peticiones al sistema. La app adapta la configuración cuando es visible, con un intervalo mínimo de 90 s entre cambios de movimiento. Durante el bloqueo puede seguir la petición instalada. Un módulo nativo podría ajustar una solicitud activa sin depender de la vista, pero exige verificar ambos ciclos nativos y medir el beneficio. Se aplaza hasta contar con mediciones físicas. Se mantienen los permisos contextuales, el servicio registrado y las restricciones del sistema tras suspensión, revocación, cierre forzado o reinicio. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Servicios Android](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start) · [Ubicación en segundo plano en Apple](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background)

## Rendimiento

H3 instrumentado en escritorio con tres repeticiones por variante y **1.800 posiciones** por escenario. Los aciertos, expulsiones y sumas de celdas coincidieron en FIFO y LRU. LRU introduce reinserciones en los aciertos. La evidencia disponible no justifica cambiar el algoritmo de expulsión ni ampliar los límites.

| Entrada H3 | Mediana FIFO | Mediana LRU | Aciertos / fallos / expulsiones |
| --- | ---: | ---: | --- |
| Repetida | 358,04 ms | 361,03 ms | 517.651 / 695 / 0 |
| Viaje largo | 1.306,40 ms | 1.218,15 ms | 432.335 / 131.485 / 130.461 |
| Mixta | 723,05 ms | 733,09 ms | 558.869 / 30.435 / 29.411 |

El heap de Node varió por recolección de basura. Las entradas quedaron acotadas entre 695 y 1.024. Con una ruta larga, la diferencia de heap por tanda osciló entre −614 y 1.102 KiB para FIFO. La memoria retenida de Hermes queda pendiente. [Datos H3](../dist/QA-Fase23/h3.json)

En un segundo ensayo de aislamiento se midieron siete tandas de 8.192 posiciones en todo el mundo, en Node 22.23.5. Medianas por llamada en microsegundos: coordenadas a H3 **1,367**, contorno **1,688**, centro de celda **0,689**, vecinos a radio uno **2,782**, área **2,230**, vector unitario **0,022** y distancia al borde **0,332**. Las entradas ya preparadas excluyen I/O y escrituras. La clasificación de costes orienta la evaluación de caché. Los valores absolutos dependen del equipo y del motor de JavaScript. [Código del banco](../dist/QA-Fase23/h3-operations.cjs) · [Mediciones individuales](../dist/QA-Fase23/h3-operations.json)

| Cambio | Mismo estímulo antes y después | Antes | Después |
| --- | --- | ---: | ---: |
| Ruido estacionario · `engine.ts` | 61 muestras sintéticas, deriva alternante de ±11 m, precisión declarada de 8 m y velocidad nativa cero | 1.309 m ficticios, 111 celdas, 61 huellas | 0 m, 79 celdas y una huella inicial en el motor manual |
| Salida automática · `gpsInbox.ts` | Primeros puntos estacionarios de 5, 30, 120 y 480 minutos simulados | La ruta del código anterior abría una expedición con el primer punto | Ninguna expedición, celda ni metro en los cuatro casos |
| Cobertura · `engine.ts` | Caminata, urbana, autopista, tren, frontera, antimeridiano, túnel y ruta repetida | Huellas, segmentos, metros y conjuntos de celdas de la base `915cf33` | Coinciden los valores de las ocho rutas |
| Máscara incremental · `useFog.ts`, `fogTiles.ts` | 48 huellas, una afecta a la tesela. 100 ejecuciones alternas en Node | Mediana 2,657 ms. Coste estimado de caché 490 | Mediana 1,070 ms. Coste estimado 20. Geometría y fundido idénticos |

El ruido alternante es un ensayo intencional del motor con velocidad nativa cero. Sus cifras no describen un receptor ni un paseo real. El coste de caché es la unidad del presupuesto de geometría, sin conversión a bytes. El ensayo compara la misma tesela y los mismos datos, con compilación y otras tareas ejecutándose en el mismo equipo. [Reproducciones del motor](../dist/QA-Fase23/replay-comparison.json) · [Comparativa incremental](../dist/QA-Fase23/fog-incremental.json) · [Banco de niebla](../dist/QA-Fase23/fog.json)

En una ejecución instrumentada de 240 huellas en una tesela, `polygon-clipping` ocupó 232,5 de los 310,1 ms del ensayo con serialización. La diferencia acumuló 183,9 ms en 283 llamadas, la unión 34,8 ms en 42 y la intersección 13,8 ms en 44. El coste depende de cuánto territorio cae en la tesela. Se conserva la precisión de las operaciones y se reduce su entrada a las huellas pertinentes. [Instrumentación de recorte](../dist/QA-Fase23/fog-operations.cjs) · [Resultados de recorte](../dist/QA-Fase23/fog-operations.json)

El banco de bandeja cargó filas sintéticas y procesó ocho páginas reales de 16 por tamaño. La base incluye también líneas de desbloqueo y visitas sembradas. `quick_check` dio `ok` en los cuatro casos. La RAM RSS es del proceso de pruebas, no de la app. Para reproducirlo en PowerShell, usa `$env:TERRA_GPS_BENCHMARK='1'`, fija una ruta local opcional en `$env:TERRA_GPS_BENCHMARK_OUTPUT` y ejecuta `npm test -- --runInBand tests/persistence.test.ts -t "benchmarks bounded GPS"`.

| Entradas en la bandeja | Escritura de carga | Escritura de una entrada | Mediana / máximo de página | Base | RSS |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1.000 | 12 ms | 6 ms | 13 / 253 ms | 462.848 B | 185.946.112 B |
| 10.000 | 118 ms | 4 ms | 12 / 26 ms | 2.314.240 B | 191.291.392 B |
| 100.000 | 875 ms | 4 ms | 11 / 25 ms | 20.598.784 B | 191.606.784 B |
| 1.000.000 | 5.914 ms | 5 ms | 10 / 27 ms | 99.086.336 B | 193.105.920 B |

La comparación aislada de SQLite en memoria con un millón de entradas mide leer y eliminar una página dentro de una transacción que se revierte. Medianas para 8, 16, 32 y 64 filas de **0,0149**, **0,0200**, **0,0312** y **0,0532 ms**. Esta prueba excluye geometría, WAL, fsync y escrituras de visitas. Se conserva 16 porque duplicar el tamaño aumenta el trabajo por activación y la medición no demuestra que mejore las transacciones completas. La carga de un millón de observaciones ejercita tamaño de cola y páginas iniciales, con independencia del número de celdas. La carga cartográfica de un millón usa su propio banco. [Resultados de bandeja](../dist/QA-Fase23/gps-scale.json) · [Comparación de páginas](../dist/QA-Fase23/sql-page-sizes.json)

El banco cartográfico de escritorio reutilizó exactamente las cuatro bases sintéticas de la fase 22. Cada vista se calculó siete veces. «Ciudad» y «calle» son cálculos en Node, incluyen consultas y geometría y excluyen la GPU.

| Celdas | Base SQLite | Mediana mundial | Mediana ciudad | Mediana calle |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 479.232 B | 0,1 ms | 222 ms | 241,6 ms |
| 10.000 | 2.121.728 B | <0,1 ms | 333,7 ms | 251,3 ms |
| 100.000 | 19.034.112 B | <0,1 ms | 1.265,8 ms | 297,9 ms |
| 1.000.000 | 189.100.032 B | <0,1 ms | 1.135 ms | 210,4 ms |

El cálculo inicial de ciudad densa sigue superando un segundo. En la fase 22 los mismos cuatro conjuntos dieron medianas de ciudad de 674,2, 656,4, 3.593,6 y 1.361,3 ms. El RSS del proceso en ese banco fue 470, 558, 558 y 478 MiB, frente a 469, 573, 573 y 575 MiB en esta tanda. El intervalo más largo entre mediciones y la carga concurrente impiden atribuir las diferencias del cálculo inicial y RSS a los cambios incrementales.

En una actualización de geometría incremental con 240 muestras, la mediana fue 0,7 ms y el percentil 95 fue 4,7 ms. La tanda de 3.600 muestras GPS sintéticas de tres horas de tiempo de ruta dio una mediana de 0,3 ms y un percentil 95 de 1,5 ms en ese banco. El heap muestreado de Node subió de 223 a 364 MiB mientras el banco acumulaba el recorrido. Los resultados son específicos de la carga sintética y de un equipo con otras tareas. La batería solo puede evaluarse en el dispositivo. [Datos cartográficos](../dist/QA-Fase23/fog.json)

## Comprobaciones y paquetes

| Verificación | Resultado |
| --- | --- |
| `npm run typecheck` y `npm run lint` | Correctas. |
| `npm test -- --runInBand`, con los bancos opcionales habilitados | **209 de 209** pruebas en **19** suites. Incluye GPS, revelación, geodesia, persistencia, visitas, premios y límites de desbloqueo. |
| `npx expo install --check` y `npx expo-doctor` | Versiones compatibles tras aplicar seis parches del SDK 58. **20 de 20** comprobaciones de Expo Doctor. |
| Android | APK generado con Hermes y MapLibre para `arm64-v8a` y `x86_64`. Firma de pruebas verificada y alineación de 16 KiB correcta. El manifiesto declara ubicaciones aproximada, precisa y de fondo, y el servicio de tipo ubicación. |
| iOS | Introspección del identificador, `UIBackgroundModes` con `location` y textos de permiso durante el uso y siempre. Bundle Hermes exportado localmente desde Windows. Instalación, firma, flujo de permisos y ejecución en iPhone quedan pendientes. |

El APK de pruebas conserva `app.terrauncovered.mobile` y el certificado local de las compilaciones de laboratorio anteriores. Su SHA-256 es `D73142DBBC10EDFF6CEE741D8128DBE40A93B24C9235B77C8FBB7D19DEDAC215`. Para actualizar en un teléfono, conserva primero una copia externa del progreso y comprueba que la instalación anterior use ese mismo certificado. [APK local de fase 23](../dist/Terra-Uncovered-Android-Fase23-SDK58.apk) · [Instalación Android](INSTALAR_ANDROID.md) · [Instalación iPhone desde Windows](INSTALAR_IPHONE_WINDOWS.md)

### Android 16 en emulador

- En la primera instalación sobre el perfil sintético se comprobó la migración de SQLite 11 a 13 y se conservaron los siete recuentos de la prueba de actualización. En otra instalación sobre el mismo perfil, con el APK final, se compararon los volcados de **16 tablas de progreso** antes y después. Los hashes coincidieron y SQLite dio `quick_check=ok`, modo WAL y esquema 13.
- En modo avión, sin Wi‑Fi ni datos móviles, cuatro ubicaciones en reposo conservaron los **324 puntos**, **2.995 celdas** y cero expediciones abiertas. Las ubicaciones de la ruta sintética, con Ajustes de Android en primer plano antes de apagar la pantalla, llevaron los recuentos a **333 puntos**, **3.372 celdas** y una expedición abierta. El cierre forzado mantuvo esos recuentos. Al reabrir y enviar más ubicaciones se alcanzaron **339 puntos** y **3.569 celdas**. Pausar desde Ajustes guardó `paused=1`. [Resultados Android](../dist/QA-Fase23/android-final.json)
- `android-gps-automatic.ps1 -SkipNotices` repitió la migración de 11 a 13 con el APK final. Abrió una expedición automática en segundo plano y confirmó una visita nueva en Cork por permanencia, sin red. La copia inicial tenía cero visitas de esa referencia y ya contenía el desbloqueo `adventurer` de Cork, que se conservó. La bandeja quedó en cero y la pausa sobrevivió a un cierre y reapertura. Se excluyó el flujo de autorización de avisos en esta pasada. [Informe del GPS automático](../dist/QA-Fase23/automatic/result.json)
- `android-location-continuity.ps1` superó **ocho escenarios** en una expedición manual con el perfil Ahorro de Terra: pantalla apagada, otra app visible, modo avión, ahorro de Android en modo avión, GPS desactivado, GPS recuperado, cierre forzado y reapertura. Al consultar SQLite, la expedición más reciente tenía dos segmentos después de recuperar señal. Los puntos y celdas se mantuvieron estables con el GPS desactivado y durante el cierre forzado. [Resultados de continuidad](../dist/QA-Fase23/android-location-continuity.json)
- La captura a escala de 50 m muestra la franja revelada por la ruta recta, un borde difuminado y el exterior cubierto sin rejilla. La toma se hizo con el atlas local, que solo aporta el mapa general sin detalle de calles en esa región. Las pruebas de geometría comprueban también la unión de huellas al girar y al cruzar el antimeridiano. [Vista del atlas a 2 km](../dist/QA-Fase23/atlas-gps-offline.png) · [Niebla a escala de calle](../dist/QA-Fase23/atlas-gps-fog-street.png)

El script `android-optimization.ps1` abrió las cuatro bases sintéticas desde el mismo encuadre, en modo avión, y realizó ocho gestos de desplazamiento tras cada apertura. Se cronometró hasta que la automatización pudo localizar el mapa. Las cifras de memoria son PSS de la app. `gfxinfo` mide los fotogramas que Android atribuye a la app, con el coste de emulación y de la automatización.

| Celdas | Apertura | PSS | Fotogramas lentos / observados | Percentil 95 de fotograma |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 8.483 ms | 147.383 KiB | 56 / 64 | 61 ms |
| 10.000 | 6.323 ms | 184.466 KiB | 68 / 91 | 48 ms |
| 100.000 | 5.315 ms | 172.545 KiB | 63 / 79 | 53 ms |
| 1.000.000 | 5.171 ms | 171.196 KiB | 71 / 81 | 48 ms |

El banco completó las cuatro cargas, con fotogramas lentos frecuentes en todas. Las aperturas se hicieron una vez por tamaño y en orden ascendente, con cachés que pudieron calentarse entre ejecuciones. La prueba deja pendiente medir fluidez, GPS simultáneo y consumo en dispositivos representativos. [Mediciones del emulador](../dist/QA-Fase23/android-optimization.json)

### Regresión al girar y al volver al mapa

En Android 16, al pasar de vertical a horizontal en Cork, el área tintada de la recompensa conservaba el recorte de la vista anterior. Se veían dos franjas grises rectas dentro del territorio ya desbloqueado. `ExplorationMap.tsx` ahora consulta el encuadre nativo cuando cambia el tamaño de la vista, aunque la cámara siga quieta. `viewport.ts` incluye el ancho y la altura del área en la decisión de reutilizar la consulta. Si llega un movimiento posterior de cámara, prevalece su encuadre. El cambio actualiza las consultas de la niebla y de las recompensas sin escribir progreso. La regresión automatizada comprueba el paso entre vertical y horizontal en ambos sentidos. [Captura anterior](../dist/QA-Fase23/viewport/07-landscape.png) · [Captura corregida](../dist/QA-Fase23/viewport-fixed/07-landscape.png)

La comprobación inicial de los controles pasó por los niveles 15,75, 16,75 y 15,75. El gesto de dos dedos giró el mapa 52,2° y la brújula lo devolvió al norte. Con el APK corregido, el desplazamiento movió el encuadre y este se conservó al volver desde segundo plano. En la captura horizontal de 2.400 × 1.080 px, los dos puntos que antes caían en las franjas grises quedaron dentro del área tintada. La huella física seguía distinguible y la vista de Portugal permaneció cubierta. Los hashes de nueve tablas de progreso coincidieron antes y después de actualizar el APK y recorrer el mapa. SQLite devolvió `quick_check=ok`. En horizontal, el aviso «Atlas local» se movió junto al selector de vista y dejó libre la escala. [Resultados y medidas](../dist/QA-Fase23/viewport-fixed/report.json) · [Portugal cubierto](../dist/QA-Fase23/viewport-fixed/08-undiscovered-country.png)

El APK de esta revalidación usa el mismo certificado local y tiene SHA-256 `AD24159AA01B1A7CB17479DD5FD59E934713A789864D7744C283AA5F07961F92`. También se exportó su bundle Hermes para iOS. La instalación y validación en iPhone requieren una compilación nativa firmada. [APK Android actualizado](../dist/Terra-Uncovered-Android-Fase23-Viewport.apk) · [Instalación iPhone desde Windows](INSTALAR_IPHONE_WINDOWS.md)

La comprobación final pasó tipos, ESLint, las **210 pruebas de 19 suites**, la comprobación de dependencias de Expo y las **20 verificaciones de Expo Doctor**. La firma de pruebas y la alineación de 16 KiB del APK también se comprobaron.

### Archivos y alcance

- Captura y diagnóstico en `src/location/{fixes,recordings,status,tracking,trackingPolicy}.ts`.
- Persistencia, duplicados y visitas en reposo en `src/database/{gpsInbox,explorationRepository,landmarkVisits}.ts`.
- Validación física en `src/exploration/engine.ts`. Geometría incremental y visibilidad en `src/maps/{fogTiles,useFog,ExplorationMap,JourneyMap}`.
- Regresiones en `tests/{tracking,exploration,fog,persistence}.test.ts`, scripts Android en `scripts/qa` y versiones de Expo en `package.json` y `package-lock.json`.

Los bloques **036 a 045** quedan como **verificados mediante pruebas** con el alcance de cada entrada del plan. La validación en teléfonos sigue abierta. El bloque 096 continúa aplazado. La rama y el punto de restauración son locales. [Estado de cada bloque](PLAN_MAESTRO_100_BLOQUES.md#evidencia-local-de-los-diez-bloques-gps-y-niebla)

## Protocolo físico y jornada de 24 horas

Usa el mismo dispositivo y una compilación identificada para todas las pasadas. Anota modelo, SO, estado de salud de la batería si es accesible, temperatura aproximada, perfil, ahorro del sistema, precisión, permiso de fondo, red, duración, batería inicial/final, muestras recibidas y válidas si están disponibles, distancia conocida y registrada, superficie, expediciones y cortes. Extrae los contadores desde Ajustes y un informe agregado voluntario si se usa una compilación con diagnóstico. Evita adjuntar coordenadas privadas.

1. **A · Control.** Antes de instalar, mide al menos 3–4 h de reposo con utilización y conectividad habituales. Si ya hay datos personales, usa una tanda emparejada con Terra pausada y anota esa diferencia. Repite el control de movimiento por el mismo recorrido y con la pantalla bloqueada.
2. **B y C · Reposo.** Repite el bloque con equilibrado y con ahorro. Prueba en el mismo recinto con señal parecida y empieza con una carga comparable. Sopesa tomar dos o tres bloques por condición para reducir el efecto del redondeo del porcentaje.
3. **D y E · Movimiento.** Camina 45–60 min por un recorrido público conocido con pantalla bloqueada y repite como pasajero en un vehículo. Alterna perfiles, incluido precisión alta. En una pasada añade modo avión, sin cambiar a la vez el perfil. Anota túneles, cobertura, pausas, registros perdidos y posibles saltos. Valora distancia y áreas con datos observados.
4. **F · 24 horas.** Tras habilitar el seguimiento, sal sin reabrir la app. Camina, viaja como pasajero, trabaja varias horas, usa otras apps y deja varios periodos de reposo. Registra un corte de Internet y vuelve a abrir por la noche. Comprueba qué trayectos, huellas, superficie, expediciones y muestras pendientes existen. Repite una jornada de control en condiciones comparables.
5. Calcula el consumo adicional como diferencia, en puntos de batería por hora, respecto a la tanda de control. Usa **0,5 puntos/h en reposo** y **2 puntos/h en movimiento** como objetivos experimentales. Compara también pérdida de recorrido y continuidad. Si ahorro pierde tramos, mide en cuáles y de qué longitud antes de reducir la precisión. Repite en iPhone con una compilación firmada y permisos concedidos. [Matriz de dispositivos](PRUEBAS_GPS_DISPOSITIVOS.md)
