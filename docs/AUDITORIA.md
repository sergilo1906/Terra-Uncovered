# Auditoría de Terra Uncovered

La revisión cubrió el código de navegación, pantallas, mapa, GPS, SQLite, pruebas, scripts y configuración. También se inspeccionaron la lista de recursos, el lockfile, el manifiesto generado y el contenido del APK. Android, iOS, .expo, node_modules y dist contienen dependencias o archivos generados. El código editable y los datos geográficos versionados están en las rutas descritas en la arquitectura.

## Revisión del código del 28 de noviembre de 2026

El ciclo del GPS de una expedición está en `src/location/useExpeditionTracking.ts`. Las pantallas, los permisos y la persistencia se pueden seguir desde la guía de código. La aplicación, Jest y el benchmark usan el mismo lector paginado de huellas. La prueba del cursor comprueba 201 filas en una misma tesela y con la misma fecha. El radio actual es de 40 m. La superficie nueva usa H3 13 y se conserva la de los descubrimientos históricos H3 11. La revisión conserva el esquema SQLite v7. [Guía para entender y modificar el código](GUIA-DEL-CODIGO.md)

Se completó una instalación limpia desde el lockfile en un entorno temporal. TypeScript, lint, 86 pruebas en 9 suites, las 20 comprobaciones de Expo Doctor, la comprobación de versiones de Expo y las auditorías npm con y sin dependencias de desarrollo pasaron. Gradle generó el APK Android para arm64-v8a y x86_64. Metro exportó el bundle Hermes para iOS y la inspección de la configuración confirmó el modo `location` en segundo plano. La instalación firmada y el GPS en un iPhone quedan pendientes.

En Android se instaló el APK sobre el perfil de laboratorio con el progreso anterior. Una ruta inyectada con ADB aumentó los puntos y las celdas con la pantalla apagada. Ambos contadores quedaron fijos durante la pausa y volvieron a crecer al reanudar. Tras finalizar y abrir otra vez la app, SQLite conservó los 252 puntos y las 1.599 celdas de la muestra. Se abrieron el resumen, el diario y las estadísticas. En una segunda expedición se comprobó la captura en máxima precisión y que desplazar o ampliar el mapa por sí solo no añade puntos ni celdas. La captura del atlas local mostró el tramo abierto bajo la niebla. El APK usa firma local de prueba.

En Windows se volvieron a ejecutar siete repeticiones por vista con bases sintéticas de 1.000, 10.000, 100.000 y 1.000.000 de celdas. Las cuatro dieron `ok` en `PRAGMA quick_check`. El p95 del cálculo GPS fue de 2,1 ms en 3.600 posiciones y el de la actualización incremental de la máscara fue de 5,3 ms en 240 huellas. La mediana del recorte completo a escala urbana osciló entre 202,5 y 2.368,8 ms según la muestra. Son medidas de Node y SQLite en el ordenador con carga concurrente. La fluidez sostenida y el consumo de batería en un teléfono requieren mediciones independientes. [Metodología de rendimiento](OPTIMIZACION.md)

## Auditoría histórica de la fase de 10 km

Los resultados de las secciones siguientes se conservaron como registro de aquella versión. Para el comportamiento actual, consulta el motor de exploración y los perfiles GPS vigentes. [Motor de exploración](MOTOR-DE-EXPLORACION.md) · [Perfiles y mediciones](OPTIMIZACION.md)

### Correcciones de aquella fase

- La consulta de niebla carga teselas más próximas al tamaño de la vista. El mapa reutiliza el resultado mientras la cámara siga en las mismas teselas. Los sectores densos del mapa general muestran una muestra de celdas existentes y recuperan el detalle al ampliar.
- La cámara conserva centro, zoom y orientación cuando cambia el estilo o la conexión. Se comparte la decisión de usar cartografía local o remota.
- Los avisos de Ajustes se muestran una vez. Las consultas se actualizan por revisión sin reconstruir sus funciones cada vez que cambia un contador.
- La precisión GPS se comprueba por plataforma. Una muestra antigua que llega tras reabrir un tramo se descarta antes de escribir.
- Borrar progreso respeta los marcadores y objetivos. Borrar todos los datos personales los incluye. Los datos de simulación siguen aislados.
- El radio de descubrimiento es de 10 km. Se conservó H3 11 y se agruparon las consultas e inserciones SQLite para evitar una llamada nativa por celda.
- Los umbrales de los logros de celdas y superficie se ajustaron al nuevo radio. El nivel se recalcula con 1 XP por km², de modo que la primera posición sigue dejando niveles por alcanzar. Las celdas y los logros ya guardados se conservan.

### Medición en Windows

Se ejecutaron siete repeticiones por vista con Node 22.23.5, SQLite real y el código de geometría compartido. Equipo Windows 11, Intel i5-11400H, 16 GB de RAM. Las bases sintéticas contienen celdas H3 válidas y una distribución fragmentada para ejercitar los límites y huecos. La medida incluye consulta SQLite, generación de polígonos y serialización GeoJSON, con el índice reutilizado y sin la caché de React. No mide fotogramas del teléfono.

| Celdas | SQLite en disco | Mundial antes → después, mediana | Ciudad antes → después, mediana | Calle antes → después, mediana |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 241.664 B | 62,9 → 5,8 ms | 47,6 → 5,2 ms | 48,6 → 38,4 ms |
| 10.000 | 1.613.824 B | 691,6 → 12,2 ms | 567,4 → 21,7 ms | 247,9 → 63,2 ms |
| 100.000 | 15.761.408 B | 1.816,1 → 110,0 ms | 2.123,5 → 145,9 ms | 231,8 → 56,6 ms |

En el caso de 100.000 celdas, el p95 de las siete repeticiones quedó en 115,4 ms para la vista mundial, 167,5 ms para ciudad y 65,2 ms para calle. El RSS del proceso después de recoger memoria fue 130 MiB, frente a 323 MiB en la medición inicial. El coste de CPU mediano quedó en 109, 156 y 63 ms respectivamente. El RSS incluye Node, TypeScript y el proceso de medición. Una escena distinta puede generar otras cifras.

    npm.cmd run benchmark -- "$env:TEMP\TerraFog"

El comando crea un directorio temporal por defecto. Si se indica un directorio, el generador rechaza sobrescribir una base que ya existe.

### Laboratorio Android

El equipo tenía un emulador Android API 36 con resolución 1080 × 2400. Los escenarios reproducibles están en scripts/qa/android-audit.ps1. El guion de métricas es scripts/qa/android-benchmark.ps1. Ambos verifican un AVD de auditoría para separar sus pruebas de los datos del usuario.

Configuración reproducible desde Windows, con las herramientas ya cargadas y una development build instalada en el emulador llamado Terra_Uncovered_Audit_API_36 y abierto con el puerto 5556:

    npm.cmd run start -- --localhost --port 8082
    .\scripts\qa\android-audit.ps1 -Phase map
    .\scripts\qa\android-audit.ps1 -Phase routes
    .\scripts\qa\android-audit.ps1 -Phase background
    .\scripts\qa\android-audit.ps1 -Phase screens
    .\scripts\qa\android-audit.ps1 -Phase backup
    .\scripts\qa\android-benchmark.ps1 -DatasetDirectory "$env:TEMP\TerraFog"

Ejecuta el benchmark después de las pruebas funcionales. Importa una muestra distinta para cada medición en el emulador de auditoría. Recoge tiempo de CPU del proceso, PSS y fotogramas de Android mediante adb. [Métricas de Android con dumpsys](https://developer.android.com/tools/dumpsys)

Para probar las pantallas con el APK autónomo, usa `-Standalone` con `android-audit.ps1`. El benchmark requiere el APK de depuración para importar las bases sintéticas.

Se completó una pasada de 14 desplazamientos por vista y por base de datos con Android API 36 y renderizado por software. Los pares muestran calle y ciudad, respectivamente. El tiempo de CPU suma todos los hilos del proceso. El p95 y los fotogramas lentos proceden de `dumpsys gfxinfo` y describen lo que Android contabiliza para la aplicación.

| Celdas | PSS, calle / ciudad | CPU, calle / ciudad | p95, calle / ciudad | Fotogramas lentos, calle / ciudad |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 430 / 448 MiB | 13,17 / 12,53 s | 53 / 44 ms | 69/70 y 55/62 |
| 10.000 | 480 / 502 MiB | 14,66 / 12,17 s | 61 / 44 ms | 71/76 y 61/64 |
| 100.000 | 435 / 542 MiB | 15,66 / 15,39 s | 53 / 65 ms | 65/66 y 37/37 |

Con 100.000 celdas, la vista de ciudad del emulador consumió más CPU y memoria y registró un p95 mayor. La fluidez en un teléfono con GPU física queda pendiente de medir.

### Comprobaciones funcionales

Las cifras de la tabla se recogieron durante la auditoría del radio de 10 km. Tras actualizar las dependencias, el APK final de Expo 58.1 se instaló en el mismo emulador, arrancó sin Metro y mostró 315,89 km² con la primera posición válida del nuevo viaje. El viaje quedó guardado, Estadísticas mostró el nivel 2 de 10 y se abrió el recorrido desde el diario.

| Comprobación | Entorno y resultado |
| --- | --- |
| Primer arranque, controles del mapa y permisos | Android API 36. Mapa mundial con cero superficie, escala de 2.000 a 1.000 km, pantalla completa y denegación de ubicación sin descubrimientos. Un giro de dos dedos cambió la brújula a 300° y el botón la devolvió a 0°. Centrar el GPS fuera de un viaje mantuvo la superficie a cero. |
| Descubrimiento y persistencia | Android API 36, APK autónomo con el nuevo radio. La primera posición registrada mostró 315,86 km². Al volver a abrir la app tras detener el proceso se recuperaron los 631,76 km² de dos áreas registradas. La captura a escala de calle mostró calles y edificios al retirar la niebla. |
| Segundo plano, pantalla bloqueada y pérdida de conexión | Android API 36, posiciones emuladas. Con modo avión, Wi-Fi y datos desactivados, la superficie pasó de 634,90 a 651,16 km². Pausar detuvo el servicio de ubicación. |
| Caminar, vehículo, señal intermitente, repetición y cambio de país | Jest ejecutó muestras de rutas, descarte de saltos, cortes de segmento, países por polígonos locales y persistencia en SQLite. Recepción física y trayectos reales pendientes. |
| Pantallas y datos personales | Android API 36 abrió estadísticas, logros, diario y ajustes, cambió de inglés a español y de vuelta, guardó un marcador y centró el mapa en él. Jest verificó migraciones, notas, marcadores, objetivos, estadísticas y los dos niveles de borrado. |
| Copia de seguridad y eliminación | Android API 36 guardó la copia en la carpeta elegida mediante el selector del sistema. Se abrió el archivo y `PRAGMA integrity_check` devolvió `ok`, con 296.759 celdas y dos viajes emulados. Se comprobó la cancelación del borrado y la confirmación dejó el mapa a cero. La copia externa permaneció en la carpeta. |
| Niebla, polos y antimeridiano | Jest verificó la máscara inicial, las aperturas por celda, la geometría que cruza el antimeridiano y el límite de consulta. Web Mercator conserva su límite de representación polar. |

## Dispositivos y limitaciones

El laboratorio emula las posiciones y los gestos. La recepción real, el consumo en Wh o porcentaje de batería, el comportamiento bajo restricciones de fabricantes y los permisos de iOS requieren teléfonos. La configuración y el bundle de iOS se pueden revisar desde Windows. La compilación interna mediante EAS y la instalación en iPhone requieren vincular una cuenta y disponer de firma.

`npm ci`, ESLint, TypeScript y las 43 pruebas Jest finalizaron correctamente. La comprobación de compatibilidad de Expo pasó tras actualizar seis paquetes del SDK 58. Expo Doctor completó sus 20 comprobaciones. Se generó el APK Android de pruebas para `arm64-v8a` y `x86_64`, y se exportó el bytecode Hermes para Android e iOS. La introspección de iOS confirmó las descripciones de uso de ubicación y el modo `location` en segundo plano. Queda pendiente la compilación nativa de iOS.

`npm audit --omit=dev` devolvió cero avisos en el momento de la comprobación. La auditoría completa registró 20 avisos moderados en dependencias transitivas de desarrollo. Se aplicó minimatch 11.0.1 a @expo/fingerprint y se volvió a ejecutar la instalación. ESLint 9.39.5 se mantiene por compatibilidad con eslint-plugin-react y eslint-plugin-import de la configuración de Expo.
