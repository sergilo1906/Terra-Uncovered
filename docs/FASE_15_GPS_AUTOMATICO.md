# Fase 15 · Seguimiento GPS automático

## Auditoría y restauración

Se revisaron los informes y el código de las fases 12, 13 y 14. El informe independiente de la fase 11 sigue ausente. La fase 14 ya conservaba las huellas, los expedientes de visita y los desbloqueos. La captura automática aún abría una expedición desde React. Las posiciones empezaban a procesarse antes de quedar en una bandeja duradera. Además, el cambio de cadencia de primer plano podía solapar temporalmente dos observadores. Se conserva el árbol de la fase 14, incluidos sus archivos aún sin confirmar en Git, y su APK en `%LOCALAPPDATA%\TerraUncoveredToolchain\geography-phase15`. El SHA-256 del archivo de restauración del código es `84f912e04236670878ed02802bdefeb04bad66d9338d8278f5fc2d6cd0177d17`.

## Flujo de captura

`captureService.ts` serializa las operaciones del sensor y mantiene una sola suscripción, bien de uso visible, bien la tarea persistente de Expo. `backgroundTask.ts` recibe los lotes nativos desde `index.js`. React comunica el ciclo de vida de la app y presenta el estado. La tarea puede recibir y procesar posiciones sin abrir el mapa, el diario o los ajustes.

1. `fixes.ts` valida origen, antigüedad y fecha de la muestra. El máximo de antigüedad en la entrega es 15 s en primer plano y 90 s en segundo plano. Se admiten 2 s de adelanto de reloj. El máximo de incertidumbre horizontal para la cola es 22 m.
2. `gpsInbox.ts` comprueba si la entrada está autorizada y guarda `gps_inbox` antes de calcular huellas. La marca de tiempo original es la clave y cada muestra manual queda vinculada a su expedición. El estado de la cola se actualiza mediante disparadores de SQLite.
3. El procesador lee lotes ordenados de hasta 16 posiciones. La escritura de las huellas, estadísticas y cursor y el borrado del lote se confirman juntos. Una interrupción conserva el lote completo o deja el resultado confirmado. Una muestra que llega después del cursor queda fuera para evitar reescribir el recorrido anterior.
4. Se reutilizan las colas derivadas de límites, lugares y distancia nueva. Los tramos y las celdas siguen teniendo las reglas de la fase 14. Las muestras de permanencia siguen los umbrales del catálogo, normalmente 3 min para monumentos y 10 min para capitales. Los catálogos instalados funcionan en modo avión. Las zonas que requieren un paquete siguen pendientes.
5. La reanudación intenta procesar la cola pendiente y configura el sensor solo si la autorización sigue vigente. Cada invocación de fondo procesa hasta tres páginas de muestras, más el trabajo derivado acotado. La interfaz muestra las actualizaciones al volver a abrir. La vista nativa del mapa se desmonta mientras la app está en segundo plano.

SQLite v11 añade `gps_inbox`, `gps_runtime`, `gps_notices` y el origen automático de las expediciones. La migración conserva rutas, huellas, visitas, marcadores, logros y premios de la fase 14. Si alguien activó el modo automático anterior con el perfil implícito durante el uso, conserva ese alcance hasta que elija el permiso de fondo. Las importaciones v6–v10 siguen admitidas. Una copia restaurada deja el seguimiento pausado hasta la reactivación explícita en el nuevo dispositivo. El borrado total elimina también la cola y el estado del sensor.

## Permisos y expediciones automáticas

La bienvenida ofrece activar la exploración automática y otra opción para entrar al mapa. El perfil predeterminado es Equilibrado. La app explica el permiso adicional y solicita ubicación precisa durante el uso antes de pedir el permiso del sistema para el segundo plano. Si este se deniega y la ubicación precisa durante el uso está disponible, mantiene el modo visible. Ajustes permite cambiar los permisos, pausar, desactivar o reanudar. Una pausa explícita se conserva al reiniciar la aplicación.

El sensor autorizado puede quedar activo sin una expedición de diario abierta. La primera lectura terrestre útil abre un registro sin tocar un botón. Después de 25 min de reposo observado, el registro se cierra y la captura queda a la espera del siguiente movimiento. Una interrupción de al menos 75 min entre observaciones también separa expediciones. Los semáforos y paradas breves conservan el mismo registro. Si el usuario termina una expedición desde el mapa, se desactiva la exploración automática. Los ajustes indican la diferencia entre terminar, pausar y cambiar el permiso.

## Movimiento y consumo

Las estimaciones combinan velocidad nativa, distancia geodésica, precisión, tiempo y altitud fiable. El resultado puede ser movimiento sin clasificar, reposo, a pie, posible bicicleta, posible vehículo, desplazamiento terrestre rápido o posible vuelo. La clasificación se estabiliza con varias muestras. Un posible vuelo interrumpe la continuidad y exige varias evidencias terrestres antes de volver a descubrir. Un túnel o un salto largo abre un tramo nuevo. El radio físico continúa siendo de 40 m. La ubicación aproximada no revela terreno.

| Perfil | Cadencia inicial Android | Efecto |
| --- | --- | --- |
| Equilibrado | 3,5 s en segundo plano | Captura de referencia y lecturas para permanencia |
| Precisión alta | 1,5 s | Pide la precisión de navegación durante el movimiento |
| Ahorro | 4,5 s, deferencia de 10 s | Puede perder detalle cuando llegan menos lecturas |

En primer plano se cambia la configuración nativa como máximo cada 90 s cuando cambia el movimiento. En reposo se permiten hasta 8 s de intervalo solicitado. Se conservan muestras para las visitas, agrupando lecturas repetidas. En Android, Expo Location SDK 58 restringe el inicio o registro de un servicio de primer plano desde segundo plano. Por ello la app mantiene la petición ya instalada al bloquear la pantalla y adapta el costo del procesado local. iOS decide el intervalo real. Expo documenta `timeInterval` para Android. No se usan sensores adicionales de movimiento. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Acceso eficiente a ubicación en iOS](https://developer.apple.com/documentation/xcode/accessing-the-device-s-location-efficiently)

## Android, iOS y diagnóstico

Android usa el servicio `location` de Expo con notificación persistente y permite volver a la app desde ella. Se mantienen los permisos de ubicación fina, aproximada, de fondo y del servicio. La pausa está disponible en el mapa y en Ajustes. La API de Expo usada por el servicio no expone un botón de pausa propio. El cambio de app o el bloqueo pueden mantener el servicio. El sistema, el fabricante y el ahorro de energía determinan la entrega. La app no incluye un receptor para forzar el arranque de GPS al encender el teléfono. Tras reinicio o cierre forzado, se puede reactivar al volver a abrirla con permisos vigentes. [Restricciones Android de servicios](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)

En iOS se declara `UIBackgroundModes=location` y se comprueba la autorización `Always` y la ubicación precisa para fondo. Las actualizaciones estándar pueden continuar con la pantalla bloqueada cuando el sistema permite entregar muestras. Suspensión, cierre manual, reinicio y permisos revocados pueden requerir reabrir la app. Se evaluaron los cambios significativos y la monitorización regional de Core Location. Los cambios significativos directos requieren una integración nativa adicional con este stack y las geocercas son finitas. El proyecto mantiene la tarea estándar y no registra una geocerca del sistema por monumento. [Ubicación en segundo plano en iOS](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background)

En **Ajustes → Ubicación → Ver diagnóstico GPS** se pueden consultar permisos, tarea registrada, ahorro de energía del sistema, conexión, movimiento estimado, precisión, fecha de la última muestra y tamaño de la cola. El estado visible depende de muestras recientes. Una tarea registrada por sí sola no confirma la entrega de coordenadas. El ahorro de batería global se consulta con Expo Battery. Las restricciones individuales de fabricantes requieren revisar los ajustes del teléfono. [Expo Battery SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/battery/)

Los avisos locales son opcionales. Pueden agrupar nuevos lugares y premios en un aviso silencioso cada 15 min como máximo. Los errores observados por la app también pueden generar aviso. Un evento ya marcado se conserva en el diario y no se reenvía. El texto de la notificación no lleva coordenadas ni nombres de lugares privados. Se usa programación local, sin tokens ni servidor de notificaciones. [Expo Notifications SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)

## Privacidad y simulación

Las muestras crudas de la cola se eliminan al confirmar su procesamiento. Se conserva únicamente la ruta que sirve al diario, el último estado móvil necesario para reanudar y el progreso derivado. Las huellas permanentes y los segmentos de distancia nueva siguen en el dispositivo hasta que el usuario borra el progreso. Las copias exportadas pueden contener posiciones y se mantienen bajo el flujo cifrado existente. OpenFreeMap y los proveedores de relieve pueden recibir solicitudes de teselas de la zona visible cuando se usa cartografía en línea. Las fases de GPS, geocercas y desbloqueo trabajan con SQLite local.

La simulación exclusiva de desarrollo permite guardar un lote y aplazar deliberadamente su procesamiento. Las escenas incluyen reposo y caminata, bicicleta, coche sin cartografía en línea, ferrocarril rápido, posible vuelo, túnel, monumento, capital y frontera. Se reproducen con coordenadas ficticias en otra base SQLite. El estado de simulación es independiente del progreso real. Las pruebas del motor territorial y del mapa siguen en el [informe de la fase 14](FASE_14_MOTOR_DESBLOQUEO.md).

## Objetivos y pruebas físicas

Los objetivos son reproducir un lote confirmado sin duplicados, conservar los datos si falla una transacción, mantener la consulta de estado acotada con historiales extensos y evitar conceder distancia durante lagunas no verificables. Se debe medir la continuidad con el dispositivo autorizado en cada condición, el tiempo efectivo desde la entrega hasta SQLite y el consumo antes de compararlo con otra configuración. El protocolo, los casos pendientes y los campos que se deben anotar están en la [guía de pruebas con teléfonos](PRUEBAS_GPS_DISPOSITIVOS.md).

## Medidas reales en Windows

El ensayo usó SQLite de Node en Windows y una base desechable. Sembró ubicaciones sintéticas, segmentos y visitas. Procesó ocho páginas por tamaño, con 16 muestras por página. También midió la escritura de una nueva muestra al final de la cola y la lectura del diagnóstico. El ensayo mide recuperación incremental. Procesó 128 posiciones por tamaño y dejó explícitamente el resto en cola.

| Posiciones en cola | Población del conjunto | Página mediana / máxima | Nueva muestra | Diagnóstico | SQLite | RSS de Node y Jest |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10.000 | 44 ms | 8 / 126 ms | 4 ms | 1 ms | 2,19 MB | 180 MB |
| 100.000 | 490 ms | 6 / 14 ms | 3 ms | 1 ms | 19,27 MB | 184 MB |
| 1.000.000 | 3.309 ms | 6 / 15 ms | 3 ms | Menos de 1 ms | 97,74 MB | 185 MB |

Las cifras corresponden a un proceso de prueba y a lotes sintéticos principalmente estacionarios. El cálculo sobre rutas nuevas e identificación territorial tiene un costo adicional. La memoria observada incluye el entorno de Jest. El emulador Android sirve para verificar la entrega y la persistencia. La duración de batería, la precisión en campo y la ejecución iOS en un iPhone firmado requieren teléfonos físicos.

```powershell
$env:TERRA_GPS_BENCHMARK = '1'
npm.cmd test -- --runInBand tests/persistence.test.ts -t 'benchmarks bounded'
Remove-Item Env:\TERRA_GPS_BENCHMARK
```

## Resultados de verificación

- Pasaron 137 pruebas Jest y 17 de Python, además de TypeScript, ESLint, la comprobación de dependencias de Expo y las 20 comprobaciones de Expo Doctor. La auditoría de dependencias de producción informó de cero vulnerabilidades. El ensayo de volumen se ejecutó por separado.
- La prueba SQLite de interrupción forzó el fallo de una transacción después de preparar una ruta. La cola sobrevivió y la reaplicación procesó cada posición una vez. Otras pruebas simularon una caminata de 30 min, cierre tras reposo, pausa persistente, vuelo, aterrizaje, perfiles y la conservación del consentimiento de una instalación v10.
- En Android 16 se ejecutó `scripts/qa/android-gps-automatic.ps1` en un perfil de emulador. El paso de SQLite v10 a v11 conservó 2.646 celdas, 316 puntos de ruta, 316 huellas, dos visitas, 15 logros, un marcador y un premio territorial. El seguimiento automático inició una expedición durante una secuencia de GPS inyectada con los ajustes del sistema como app visible. Con pantalla apagada y modo avión, Cork City Gaol se registró una vez y la agrupación de Cork se desbloqueó por Aventurero. Se marcaron dos eventos para el aviso agrupado. Tras forzar el cierre y volver a abrir, la pausa voluntaria seguía activa, la cola estaba vacía y SQLite devolvió `ok`.
- Con el APK final se volvió a presentar el aviso de esos dos eventos en el perfil de pruebas y Android publicó una sola notificación local. Se comprobó que el cierre forzado detuvo la recepción y que, con la autorización vigente, se registró una nueva muestra al volver a abrir. Las capturas están en `dist/capturas-gps/`. El SHA-256 del APK verificado es `57568e2b704e5a559e8b424242d817ec76e98396886461dc928ed15894db487e`.
- El APK de Android conserva paquete y firma local y admite arm64-v8a y x86_64. Se generó el bundle Hermes para iOS y la configuración Expo declara el modo de fondo de ubicación y las descripciones de permiso. Quedan pendientes la firma, la instalación y las pruebas en un iPhone, las pruebas de campo en teléfonos Android y las mediciones físicas de consumo.
