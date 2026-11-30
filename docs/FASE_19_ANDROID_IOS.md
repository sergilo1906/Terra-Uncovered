# Fase 19 · Compilaciones nativas y preparación de la beta

Terra Uncovered conserva el identificador `app.terrauncovered.mobile` en las dos plataformas. La fase 19 sube la versión visible a **1.0.1** y el código de versión Android y número de compilación iOS a **2**. Esta versión mantiene SQLite v13, el formato cifrado `.terra` v1 y los manifiestos territoriales y reglas existentes. Los siguientes binarios deben subir los números nativos de forma coordinada. Cambia el esquema SQLite, los catálogos y las reglas únicamente cuando sus formatos o contenidos lo necesiten.

## Referencia Git

`main` y `origin/main` apuntaban a `1c28ddc70d844629dce33dac5c56a631dbf1edc0` tras `git fetch origin`. La consulta no mostró cambios remotos posteriores. El commit de corrección de huellas rápidas ya era ancestro de la rama. La recuperación local conserva los cambios confirmados y el árbol de trabajo completo al iniciar la fase, incluidos los archivos propios sin seguimiento. Referencia `refs/terra-checkpoints/before-phase19`, objeto `b4aea67cff7710bd69720cd2db5ff843171adbc3`. Bundle en `%LOCALAPPDATA%\TerraUncoveredToolchain\phase19\before-phase19.bundle`. SHA-256 `9D83C079452A7197BF7543C56AF393B253F1BFF2983B3CB4A9FFEABA1CE044A5`.

Se revisaron los informes de las fases 12, 13, 14, 15, 16, 16.5, 17 y 18 y la guía iOS. El código conserva los catálogos separados de los datos personales, las acreditaciones territoriales por GPS, la composición de niebla, el diario, el pasaporte, los mapas guardados y la restauración cifrada. Se comprobó la implementación con pruebas y con los binarios que se indican en este informe. [Arquitectura territorial](ARQUITECTURA-TERRITORIAL.md) · [Diseño](FASE_17_DISENO_UI_UX.md) · [Persistencia](FASE_18_OFFLINE_Y_PERSISTENCIA.md)

## Entorno comprobado

| Herramienta | Versión |
| --- | --- |
| Sistema | Windows x64, edición desde Visual Studio Code |
| Node.js y npm | 22.23.5 y 10.9.9 |
| Expo y motor JS | Expo 58.1.0, React Native 0.88.1, React 19.3.0 y Hermes |
| Mapa y tipos | MapLibre React Native 11.5.1 y TypeScript 6.0.3 |
| Ubicación y tareas | Expo Location 58.0.23, Task Manager 58.0.14 |
| Persistencia y archivos | Expo SQLite 58.0.18, Expo File System 58.0.15 |
| Avisos e inicio | Expo Notifications 58.1.10, Expo Splash Screen 58.0.15 |
| Android | JDK Zulu 17.0.21.1, Gradle 9.4.1, compilación SDK 37, destino SDK 36, mínimo API 24, Build Tools 37.0.0, NDK 27.1.12297006 y CMake 3.22.1 |
| EAS CLI | 27.11.0 comprobado fuera de las dependencias de la app |

Se conservaron las versiones del proyecto. `npx expo install --check` encontró las dependencias al día. Expo Doctor pasó 20/20. [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [MapLibre para Expo](https://maplibre.org/maplibre-react-native/docs/setup/expo/) · [Expo Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Expo Notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)

## Configuración nativa y firma

- **Android.** El APK local usa release con JavaScript incorporado. El script de Windows habilita deliberadamente el certificado de pruebas y puede comprobarlo con un APK anterior. El AAB de validación se compila sin firmar. El perfil `production` deja la firma de distribución en manos del gestor de credenciales de EAS. Mantén los archivos de claves fuera del repositorio.
- **iOS.** Expo introspectó el Bundle ID, Build Number, modo `location`, los mensajes de permiso y el manifiesto de privacidad. Se eliminó el modo `fetch` añadido por defecto. El SDK instalado comprueba el modo `location` para su consumidor GPS. Expo Filesystem declara sus razones nativas de espacio en disco. El perfil independiente carece de permiso APNs y de excepción de red local en ATS.
- **Interfaz nativa.** Se conserva la brújula original. Android usa la versión de contorno para el icono temático y para los avisos. iOS conserva un PNG opaco de 1.024 × 1.024. El arranque mantiene el color de la app hasta que React pueda mostrar la bienvenida, el atlas o un error local. La orientación sigue adaptándose al dispositivo. La red queda fuera del arranque mínimo.
- **Rutas y privacidad.** El esquema de usuario es `terra-uncovered`. Los perfiles independientes omiten el esquema del lanzador de desarrollo y el resolver empaqueta referencias vacías para `src/development`. Siguen activadas las exclusiones de copias del sistema y desactivadas las actualizaciones remotas de JavaScript. Android desactiva el arranque automático de mensajería de Firebase. Los formularios de las tiendas deberán reflejar también lo que reciben los proveedores cartográficos. [Aviso y documentación de privacidad](SEGURIDAD-Y-PRIVACIDAD.md)

| Perfil EAS | Android | iOS |
| --- | --- | --- |
| `development` | Cliente de desarrollo, distribución interna | Cliente de desarrollo, dispositivo registrado |
| `preview` | APK independiente para distribución interna | Distribución Ad Hoc, dispositivo registrado |
| `production` | App Bundle para firma y distribución futura | Compilación de distribución para TestFlight o tienda cuando se autoricen |
| `ios-simulator` | — | Compilación para simulador con macOS |

Se resolvieron los perfiles con `@expo/eas-json` de EAS CLI 27.11.0. En Windows se puede iniciar EAS Build de iOS, que compila con macOS en el servicio. En este entorno no se confirmó una sesión EAS, vínculo de proyecto, equipo de firma ni un iPhone conectado. El paso personal es autorizar tus cuentas Expo y Apple, confirmar si tienes membresía, registrar tu iPhone y seleccionar el equipo correcto. El coste publicado por Apple es 99 USD por año o el equivalente regional que muestre al inscribirse. El plan gratis de EAS tiene su propia cuota. [Guía exacta para iPhone](INSTALAR_IPHONE_WINDOWS.md) · [EAS Build para iOS](https://docs.expo.dev/build-reference/ios-builds/) · [Coste de Apple](https://developer.apple.com/help/account/membership/program-enrollment/)

## Seguimiento, mapas y transferencia

La configuración registra la tarea de Expo desde `index.js`, antes de Expo Router. Android declara servicio de primer plano de tipo ubicación y su notificación persistente. iOS solicita ubicación durante el uso y luego acceso `Siempre`, con precisión completa cuando la captura lo requiere. Los modos aproximados quedan fuera del registro de terreno. La aceptación de segundo plano depende del permiso y del sistema, y un cierre forzado puede interrumpir la entrega. [Protocolo y límites por dispositivo](PRUEBAS_GPS_DISPOSITIVOS.md)

Los avisos de descubrimientos usan el canal Android `expedition-discoveries`, distinto del servicio GPS. Agrupan capitales, lugares, regiones, zonas y países sin mostrar coordenadas en la notificación. Una reserva SQLite evita entregas dobles entre lotes. Si el sistema rechaza el envío, se libera la reserva y se puede intentar de nuevo. Al revocar el permiso, Ajustes vuelve a mostrar los avisos desactivados. Todo se programa localmente.

El atlas local se inicia con los recursos incorporados. Si falla el estilo local, se ofrece recargar y se informa de que el progreso sigue guardado. La cartografía de detalle en red y las regiones guardadas tienen las condiciones indicadas en fase 18. El flujo cifrado valida el archivo antes del reemplazo, conserva una copia de recuperación y deja el GPS pausado. La versión 13 de la base persiste a través de la actualización nativa sin cambiar el identificador ni el directorio.

## Requisitos de una futura distribución

Google Play pide API 36 para nuevas apps y actualizaciones en el momento de esta revisión. La configuración técnica también debe comprobar la compatibilidad de páginas de 16 KB, la firma y Play App Signing al preparar una entrega. Falta completar la declaración de ubicación en segundo plano y servicios de primer plano, Seguridad de los datos y la ficha de privacidad cuando se autorice una subida. App Store Connect exige revisar los requisitos vigentes de Xcode y SDK, privacidad y exportación de cifrado, incluido el formato AES de las copias. Estas comprobaciones de configuración preparan la futura revisión de la tienda. [Nivel de API Google Play](https://support.google.com/googleplay/android-developer/answer/11926878) · [Ubicación en segundo plano Google Play](https://support.google.com/googleplay/android-developer/answer/9799150) · [Páginas de 16 KB Android](https://developer.android.com/guide/practices/page-sizes) · [Requisitos de Apple](https://developer.apple.com/news/upcoming-requirements/) · [Cifrado de App Store Connect](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/)

La beta prevista puede empezar con un grupo reducido. En Android se distribuye un APK firmado por el equipo. En iPhone se incorpora a la lista Ad Hoc o, más adelante, a TestFlight. Registra incidencias voluntarias por compilación, modelo y función, con capturas revisadas por la persona. Para evaluar retención a 7 y 30 días se puede preguntar si siguió usando la app y por qué. El historial, las coordenadas y las claves permanecen en control del participante. La batería se compara con el protocolo de 24 horas y sus controles de reposo. [Protocolo físico](PRUEBAS_GPS_DISPOSITIVOS.md)

## Guías de instalación

[APK y actualización en Android](INSTALAR_ANDROID.md) · [iPhone desde Windows](INSTALAR_IPHONE_WINDOWS.md) · [Preparación de VS Code](GUIA.md)

## Pruebas de código y de catálogos

Las comprobaciones JS usan la versión fijada en `package-lock.json`. `scripts/check-project.ps1 -Benchmarks` completó TypeScript, ESLint, Jest (**179 pruebas en 17 suites**), la compatibilidad de versiones de Expo y Expo Doctor (**20/20**). Pasaron también las **17 pruebas Python**. Jest cubre las migraciones con SQLite, búsquedas territoriales, niebla, GPS, desbloqueos, copias, recuperación y validación de datos. Los perfiles de carga de GPS y desbloqueo estaban activos. La prueba de avisos simula la entrega nativa, con una base real para verificar permisos denegados, carreras entre lotes, reintento y desactivación.

Los validadores de Python comprobaron 259 paquetes geográficos (índice mundial más 258 territorios) y 259 paquetes de lugares. En el catálogo detallado hay 222 capitales nacionales, 6.568 ciudades de referencia y 3.859 lugares emblemáticos acreditables. Las coberturas parciales siguen señaladas en el manifiesto de cada proveedor. Las bases incorporadas son los índices mundiales y los catálogos de España e Irlanda, dos familias de tres archivos. Los demás detalles se sirven como paquetes públicos independientes. Los inventarios completos se validaron mediante estos comandos desde la raíz del repositorio, con las dependencias de `tools/geography/requirements.txt` instaladas.

```powershell
.\scripts\check-project.ps1 -Benchmarks
python -m unittest discover -s tools/geography/tests -v
python -m tools.geography.build_catalog validate
python -m tools.geography.landmarks.build validate
```

## Fallos y cambios de esta fase

- La plantilla Android aplicaba la clave de pruebas a cualquier release. Ahora se usa explícitamente para el APK local. La guía explica cómo confirmar la firma anterior antes de actualizar. Windows PowerShell 5 convertía algunos avisos de la compilación en excepciones al redirigir la salida. El script comprueba el código de salida de Gradle y conserva sus avisos.
- El manifiesto Android anterior tenía un esquema asociado al cliente de desarrollo. La configuración independiente lo elimina y Metro excluye los módulos de simulación. Una primera inspección de Hermes detectó una etiqueta de diagnóstico dentro de un objeto compartido. La etiqueta quedó dentro del bloque de desarrollo.
- Un fallo del estilo de atlas local podía dejar el mapa esperando. La interfaz muestra un error recuperable y permite reintentar con el progreso guardado. Las fuentes externas conservan la transición al atlas mundial.
- Un intento de entrega de aviso podía consumir permanentemente el evento. Los avisos pasan por una reserva transaccional con reintento cuando falla Expo. Hay un canal específico en Android y el permiso se solicita al activar la preferencia.
- Gradle 9.4.1 informó de APIs obsoletas en el árbol de herramientas nativas y CMake avisó de la longitud de algunas rutas de objetos de Expo. Las dos compilaciones terminaron con el conjunto de herramientas indicado en el informe.

## Archivos generados y recursos

Ruta local del proyecto `C:\Users\sergi\Desktop\Proyectos ST\Terra-Uncovered`. Los binarios y las evidencias en `dist/` están excluidos de Git.

| Archivo bajo la raíz del proyecto | Bytes | SHA-256 |
| --- | ---: | --- |
| `dist/Terra-Uncovered-Android-1.0.1.apk` | 147.544.910 | `E1B8494564F80515C88D8BBB14D8449D22C50D587660F5838985159373CA51B4` |
| `dist/Terra-Uncovered-Android-1.0.1-validacion.aab` | 106.127.182 | `7456D3838DE58279BA7F946B7810944B3954A02D726B400E0B24B9F75E0BF10E` |
| `dist/ios-fase19/_expo/static/js/ios/index-b32b2b807e78a6f9198f18197b773a99.hbc` | 21.011.706 | `A9F182506BCB77A989AA13EDC29F89AFCF8B3EE5993A8A748EC685370A890C8B` |

El APK tiene firma Android v2 de prueba, SHA-256 del certificado `FAC61745DC0903786FB9EDE62A962B399F7348F0BB6F899B8332667591033B9C`, igual al APK de fase 18. La clave de pruebas es para este entorno. `bundletool 1.18.3 validate` aceptó el AAB y el verificador de Java lo identificó como paquete sin firma. Las dos arquitecturas `arm64-v8a` y `x86_64` tienen 27 bibliotecas cada una. Los segmentos ELF tienen alineación de al menos 16 KiB, `zipalign -c -P 16 4` pasó y el AAB declara `PAGE_ALIGNMENT_16K`. La ejecución en un equipo con páginas de 16 KiB requiere otra prueba.

APK y AAB contienen 20.241.544 bytes de Hermes, 86.990.848 bytes de catálogos en seis bases (43.870.879 bytes comprimidos en el APK) y 67.924 bytes en las dos texturas de papel. La geometría local de Natural Earth procede de dos JSON de 308.744 bytes en total y se empaqueta en el JavaScript. Las bibliotecas nativas suman 36.295.776 bytes para arm64 y 37.297.136 para x86_64. La interfaz usa tipografía del sistema y los glifos externos forman parte de la cartografía de detalle. El APK universal incluye los dos juegos de bibliotecas y conserva los recursos de uso sin conexión. El export de iOS consta de 96 archivos y 112.341.917 bytes totales. El IPA sigue pendiente de firma y compilación nativa.

Se inspeccionaron el manifiesto, las bibliotecas, los nombres de las entradas y las cadenas de Hermes. Se buscaron patrones de claves privadas o tokens en el código y archivos habituales de credenciales en el índice de Git. En los artefactos revisados no aparecieron esas entradas, el esquema del lanzador de desarrollo ni las cadenas de los escenarios de simulación comprobadas. El código nativo de Android contiene MapLibre y `LocationTaskConsumer`. Los binarios locales muestran por separado el registro del servicio de ubicación y el permiso de avisos. El tráfico externo autorizado del mapa y los catálogos se describe en la guía de privacidad. [Datos y conexiones externas](SEGURIDAD-Y-PRIVACIDAD.md)

## Actualización en Android con datos existentes

Se usó un emulador Pixel 7 con Android API 36 y una base sintética independiente. Se instaló la fase 18 (1.0.0, código 1), se abrió el atlas y después se instaló la fase 19 (1.0.1, código 2) mediante `adb install -r`, con modo avión y sin túneles ADB. Se compararon las huellas de las filas en 15 tablas. Coincidieron 5.941 celdas, 2.500 huellas, 10.000 puntos, 16 expediciones, 16 referencias a fotos, 230 desbloqueos, 2.501 visitas acreditadas a lugares y las demás filas registradas. También coincidieron el idioma, las unidades, el atlas local, la configuración de captura y las demás preferencias persistentes. La prueba definitiva excluyó únicamente el registro automático de última apertura al comparar las elecciones de la persona. SQLite permaneció en v13 y `PRAGMA quick_check` devolvió `ok`.

La revisión conservó las versiones y los archivos de las compilaciones anteriores. Una desconexión transitoria de ADB ocurrió después de comprobar las tablas. El script retoma la verificación desde el APK ya actualizado. La prueba de actualización mantiene instalado el paquete durante todo el salto de versión.

Se reinició Android en el emulador y se verificó el cambio de identificador de arranque. El paquete mantuvo el código 2. Volvieron a coincidir las huellas de seis tablas, incluidos terreno, rutas, expediciones, visitas y marcadores, y SQLite devolvió `ok`.

## GPS, niebla y avisos en Android

El APK final recibió posiciones inyectadas por Android Emulator, mediante el proveedor nativo y con Metro desconectado. El registro comenzó solo tras activar la exploración automática desde Ajustes. Se observó la primera huella localizada en Cork, con el exterior todavía cubierto, y se abrió y finalizó una expedición. Con otra aplicación abierta, pantalla bloqueada y modo avión, repetir la última posición conservó el diario. Reanudar el movimiento abrió otra expedición y guardó puntos en SQLite. En un caso separado se pulsó Pausar seguimiento, se comprobó que SQLite ignoraba dos nuevas muestras y que la pausa seguía activa al reabrir. Los permisos de ubicación iniciales se concedieron por ADB en el emulador. La prueba de antena, el diálogo de precisión y las restricciones de energía de un teléfono siguen pendientes.

Los avisos estaban desactivados al inicio. Al activar la preferencia se presentó el diálogo nativo de Android y se concedió el permiso. Se sembraron dos eventos de lugares y tres de desbloqueos para probar la entrega independientemente de la acreditación. Un lote GPS recibido con la pantalla bloqueada reservó los cinco eventos y Android mostró un único grupo en `expedition-discoveries`. La agrupación y el canal se comprobaron en el servicio del sistema. Jest valida también el rechazo de permiso y el reintento. La notificación persistente de localización la gestiona un servicio distinto.

## Copias cifradas y restauración

En Android se creó una copia programada `.terra` de 7.074.577 bytes. Se comprobó que el archivo llegó al receptor con el mismo SHA-256. El receptor fue una instalación limpia de prueba con datos distintos, después de completar la prueba independiente de actualización. El selector nativo abrió el archivo, la app aceptó la clave y el resumen se revisó antes de confirmar. Coincidieron las huellas de 15 tablas, incluidos terreno, rutas, expediciones, fotos, lugares acreditados, desbloqueos, logros y marcadores. SQLite devolvió `ok` y el GPS quedó pausado. Los archivos incompatibles y la autenticación fallida tienen cobertura automatizada. Android → iPhone, iPhone → Android e iPhone → iPhone requieren validar el selector y la restauración en teléfonos autorizados. [Guía de transferencia](INSTALAR_IPHONE_WINDOWS.md#4-transferir-desde-android)

## Catálogos descargables

En el APK final, una muestra de Estados Unidos conservó dos observaciones pendientes mientras la descarga estaba desactivada. Al habilitarla por Wi-Fi se instalaron los dos paquetes y se verificó el SHA-256 de cada archivo contra su manifiesto. Las observaciones pendientes pasaron a cero. Las visitas territoriales pasaron de una a tres, las visitas a lugares emblemáticos siguieron en cero y las 92 celdas, la huella, la expedición, la distancia y la superficie permanecieron iguales. La prueba usó el mecanismo público de descarga y la opción de consentimiento que guarda la app.

## Atlas regional y caché en Android

Se guardó una región pequeña de Cork en el APK final. Se cerró la app tras la primera tesela, se reanudó la descarga y el archivo llegó a 36 teselas y 6.902.797 bytes recibidos. `PRAGMA quick_check` devolvió `ok`. En modo avión, MapLibre mostró calles, río y marcadores con la huella clara y la cartografía atenuada de la ciudad y el condado ya desbloqueados en la muestra. La limpieza de caché conservó el archivo regional, 38.612 celdas, 2 expediciones, 214 huellas y 2 desbloqueos. La prueba se limitó a una región iniciada desde la interfaz. Los glifos remotos y el sombreado de elevación quedan fuera del estilo regional guardado. [Condiciones de OpenFreeMap](https://openfreemap.org/tos/) · [Formato y límites del modo regional](FASE_18_OFFLINE_Y_PERSISTENCIA.md)

## Rendimiento de la compilación Android independiente

Una pasada por base sintética en Windows, emulador Pixel 7 API 36 de 2 GiB, con el atlas mundial en modo avión. `TotalTime` es la métrica que entrega `am start -W`. La columna de lectura accesible añade el tiempo que empleó `uiautomator` en identificar el mapa. PSS es la muestra del proceso de la app obtenida con `dumpsys meminfo` después de identificarlo. Cada caso comprobó el conteo esperado y la integridad de SQLite.

| Celdas | SQLite sin WAL en bytes | Arranque en frío Android (ms) | Lectura accesible (ms) | PSS (KiB) |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 479.232 | 1.183 | 6.070 | 154.170 |
| 10.000 | 2.072.576 | 1.090 | 5.168 | 152.230 |
| 100.000 | 18.554.880 | 1.008 | 5.950 | 176.585 |
| 1.000.000 | 184.209.408 | 1.023 | 5.737 | 175.194 |

La primera apertura después de actualizar y con 5.941 celdas registró 2.430 ms en Android y 141.081 KiB de PSS. Volver desde el escritorio con el proceso en memoria dio 86 ms de espera de Activity Manager, 2.768 ms hasta la lectura accesible y 167.046 KiB de PSS. Android no informó `TotalTime` en esa reapertura. El directorio del APK instalado ocupaba 151.984 KiB. El contenedor privado con catálogos extraídos, cachés y la muestra de progreso ocupaba 53.736 KiB. Son medidas puntuales de esta imagen virtual, con la sobrecarga propia del emulador.

La vista mundial respondió a desplazamientos y mantuvo el conteo de celdas. La escala está redondeada y su texto permaneció igual en un primer toque. Luego se midió directamente el zoom de cámara, que pasó de 9,5 a 10,5, y la brújula devolvió de −29,7° a 0° el mapa rotado con dos dedos. Se verificaron el pasaporte y la navegación a diario, mapa histórico y ajustes. Se revisaron capturas de 1.080 × 2.400 y de 720 × 1.520 con escala de letra 1,25. En la vista estrecha el botón de expedición pasó a su propia fila y quedaron visibles las atribuciones y la navegación. Las pruebas de máscara urbana densa, registro prolongado y fotogramas en un teléfono siguen pendientes. Las mediciones de escritorio de fase 18 conservan su metodología. [Rendimiento previo de niebla y copias](FASE_18_OFFLINE_Y_PERSISTENCIA.md)

La comparación física de batería, precisión de la antena, cobertura andando, bicicleta, coche o tren y la jornada de 24 horas están pendientes de un dispositivo. También quedan por medir los tiempos de encendido y el consumo y el rendimiento visual en iPhone. El protocolo distingue reposo, pérdida de señal, ahorro de energía, GPS preciso, pantalla bloqueada y cierre forzado. [Protocolo de dispositivos](PRUEBAS_GPS_DISPOSITIVOS.md)

## Matriz de compatibilidad

Las pruebas automatizadas aquí se ejecutaron en Windows sobre lógica compartida, archivos locales y configuración de Expo. La columna iOS identifica por separado lo que requiere ejecución nativa.

| Función | Android | iOS |
| --- | --- | --- |
| Instalación | **Verificado en emulador.** APK del proyecto con firma de pruebas y código 2. | **Bloqueado por requisitos externos.** Falta una IPA firmada y un iPhone registrado. |
| Arranque independiente | **Verificado en emulador.** Inicio con modo avión y sin enlace a Metro. | **Bloqueado por requisitos externos.** El bundle Hermes y los perfiles están preparados. |
| MapLibre | **Verificado en emulador.** Atlas local, MBTiles, atribuciones, desplazamiento, zoom, rotación y retorno al norte. | **Implementado, pero no verificado.** Hace falta ejecutar el SDK nativo de mapa. |
| Niebla | **Verificado en emulador.** Vista mundial y huella localizada con exterior cubierto al recibir GPS. Las operaciones geométricas tienen pruebas automatizadas. | **Verificado mediante pruebas automatizadas.** Cálculo de máscara compartido. Dibujo iOS pendiente. |
| GPS durante el uso | **Verificado en emulador.** Consentimiento, primera huella y final de expedición con posiciones sintéticas. | **Implementado, pero no verificado.** Precisión y permiso deben comprobarse en iOS. |
| GPS en segundo plano | **Verificado en emulador.** Tarea nativa entrega puntos con otra app abierta y en modo avión. | **Implementado, pero no verificado.** Configuración `location` inspeccionada. |
| GPS con pantalla bloqueada | **Verificado en emulador.** Se registró movimiento inyectado. Pendiente la prueba física. | **Bloqueado por requisitos externos.** Hace falta un iPhone. |
| Expediciones automáticas | **Verificado en emulador.** Inicio por movimiento, finalización e inicio de otra expedición. | **Verificado mediante pruebas automatizadas.** Lógica compartida de viajes y cola. |
| Catálogos | **Verificado en emulador.** Descarga de dos paquetes de Estados Unidos, hash y reclasificación sin cambiar el progreso físico. Validación de 259 paquetes por familia en Python. | **Verificado mediante pruebas automatizadas.** Mismos paquetes y manifiestos. |
| Lugares emblemáticos | **Verificado mediante pruebas automatizadas.** Evidencia de visitas, permanencia y reprocesado. | **Verificado mediante pruebas automatizadas.** Acreditación compartida. |
| Desbloqueos | **Verificado mediante pruebas automatizadas.** Reglas, niveles y casos grandes. | **Verificado mediante pruebas automatizadas.** Motor compartido. |
| Notificaciones | **Verificado en emulador.** Diálogo, cinco eventos, un aviso agrupado y canal Android con pantalla bloqueada. | **Verificado mediante pruebas automatizadas.** Selección de eventos. Presentación del sistema pendiente. |
| Pasaporte | **Verificado en emulador.** Se abrió la pantalla. El cálculo de visitas tiene pruebas automatizadas. | **Implementado, pero no verificado.** Interfaz nativa pendiente. |
| Estadísticas | **Verificado en emulador.** Progreso abre con datos persistentes. Agregación probada en Jest. | **Verificado mediante pruebas automatizadas.** Cálculos compartidos. |
| Diario | **Verificado en emulador.** Apertura desde Progreso y final de expedición. Consultas y persistencia cubiertas por Jest. | **Verificado mediante pruebas automatizadas.** Consultas compartidas. Interfaz y fotos nativas pendientes. |
| Funcionamiento offline | **Verificado en emulador.** Atlas mundial y regional, SQLite y captura GPS en modo avión. | **Verificado mediante pruebas automatizadas.** Recursos y estilos empaquetados. Pintado iOS pendiente. |
| Copias | **Verificado en emulador.** Archivo `.terra` programado y guardado. | **Verificado mediante pruebas automatizadas.** Formato compartido. Selector nativo pendiente. |
| Restauración | **Verificado en emulador.** Selector nativo, validación, GPS pausado y huellas de las filas conservadas. | **Verificado mediante pruebas automatizadas.** Validación compartida. Restauración nativa pendiente. |
| Transferencia | **Verificado en emulador.** Exportación e importación en instalaciones Android separadas de laboratorio. | **Bloqueado por requisitos externos.** Transferencias que impliquen un iPhone. |
| Actualización | **Verificado en emulador.** Firma idéntica, datos y preferencias conservados de 1.0.0 a 1.0.1. | **Bloqueado por requisitos externos.** Se necesitan dos instalaciones firmadas por el mismo equipo. |
| Rendimiento | **Verificado en emulador.** Arranque mundial y memoria hasta un millón de celdas. | **Bloqueado por requisitos externos.** Pendiente de ejecutar una build nativa. |
| Consumo | **Pendiente.** Mediciones físicas de batería y prueba de 24 horas. | **Bloqueado por requisitos externos.** Pendiente de iPhone y firma. |
| Privacidad | **Verificado mediante pruebas automatizadas.** Manifiesto, exclusiones, cifrado y revisión de empaquetado. | **Verificado mediante pruebas automatizadas.** Configuración, permisos y privacidad de archivos inspeccionados. Aplicación por el sistema pendiente. |

## Evidencias locales

Los resultados y las capturas de los emuladores usan muestras sintéticas. Los archivos aparecen bajo `dist/QA-Fase19/` de la raíz del proyecto.

- `android/android-release.json` contiene la actualización, los perfiles de memoria, las integridades SQLite y las cuatro cargas de progreso.
- `android/reboot.json` compara los registros antes y después de reiniciar Android.
- `android/01-android-mapa-offline.png` y `android/02-android-pantalla-estrecha.png` muestran el atlas mundial en los dos tamaños.
- `controles/controls.json` contiene la segunda comprobación de cámara, portada del pasaporte y navegación habitual. `controles/history-navigation.png` muestra el mapa histórico.
- `gps/41-primera-huella.png`, `gps/42-fin-expedicion-real.png` y `gps/notices-permission.png` documentan la huella con GPS inyectado, la expedición y el permiso. `pausa/pause.json` comprueba la pausa persistente.
- `backup/result.json`, `backup/resumen-validado.png` y `backup/restaurada.png` contienen los resultados de restauración. La clave y la copia de prueba permanecieron en el laboratorio durante el ensayo.
- `catalogos/android-catalogs.json` y las dos capturas adyacentes contienen el caso Android de descarga y reclasificación.
- `mapa-regional/result.json` y `mapa-regional/05-mapa-sin-red.png` contienen los resultados y el mapa regional abierto en modo avión.
- `android-package-result.json`, `ios-bundle-result.json`, `ios-config-final.json` y `eas-perfiles.json` documentan los artefactos y la configuración.

## Aceptación y pasos personales

- Los criterios **1–4**, **6–7**, **9–10**, **12** y **15–20** tienen evidencia de compilación, datos, emulador, configuración o pruebas según la matriz. El criterio 1 cubre APK y AAB de Android y la exportación Hermes de iOS. El criterio 12 cubre la preparación de iOS desde Windows.
- El criterio **5** tiene cobertura de GPS nativo en emulador con posiciones inyectadas y el criterio **11** se verificó restaurando en Android. El criterio **8** tiene cobertura automatizada para las reglas de desbloqueo. Queda pendiente acreditarlas en recorridos físicos.
- Los criterios **13 y 14** esperan credenciales, firma, dispositivo registrado e instalación física. La transferencia Android ↔ iPhone y el consumo real quedan en la misma ronda física. En iPhone quedan por revisar Dynamic Island, notch, barra inferior, escalado de texto, orientación, teclado, permisos, selector de documentos y presentación de avisos.

En Android, instala el APK sobre la versión anterior solo si coincide su firma. Después concede ubicación precisa y, si vas a usar la captura con el teléfono guardado, concede el permiso de segundo plano. En iPhone, el titular debe autorizar las cuentas Expo y Apple, confirmar si la membresía ya existe y registrar el dispositivo. A partir de esa autorización se puede generar el build `preview`, instalarlo y comprobar la transferencia con una copia cifrada propia. Las pruebas de batería y uso habitual se hacen en los teléfonos que vayan a participar en la beta. [Android](INSTALAR_ANDROID.md) · [iPhone](INSTALAR_IPHONE_WINDOWS.md) · [Pruebas físicas](PRUEBAS_GPS_DISPOSITIVOS.md)
