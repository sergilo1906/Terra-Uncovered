# Fase 32 · Compilación y preparación comercial

## Base local y versión

La fase parte de `8e95a6d`, conservado en `checkpoint/fase32-antes-de-sincronizar`. El merge `711ee76` incorpora `b037cd1e21240f0016e830aa46ab71981d8a1fc7`. Las fases 22–31 y sus informes siguen en el historial local. Para su incorporación futura a GitHub hace falta integrar la rama con ese historial. [Plan maestro](PLAN_MAESTRO_100_BLOQUES.md)

| Fases | Cierres en la rama local | Evidencia y límites reutilizados |
| --- | --- | --- |
| 22–24 | `a0f5db7`, `6ea4002`, `ca682f8` | Arquitectura, captura, niebla y geografía. Sigue pendiente medir batería y suspensión en teléfonos. |
| 25–28 | `4a4fc77`, `f271f28`, `3f34c8a`, `651d0ba` | Cartografía, interfaz, navegación y búsqueda en Android. Falta la revisión visual y accesible en iPhone. |
| 29–31 | `8c3a22e`, `fdeaeb2`, `8e95a6d` | Pasaporte, expediciones, archivos de recorrido, mapas en modo avión y restauración en Android. Transferencias y compartición iOS pendientes. |

La beta usa **1.1.0**, código Android **4** y número de compilación iOS **4**. El mayor código observado en los APK anteriores era 3. Se mantiene `app.terrauncovered.mobile` en ambas plataformas. Se actualizaron los tres manifiestos de versión, los perfiles EAS, las comprobaciones y las guías de instalación. Se conserva el esquema SQLite 14.

## Entorno y perfiles efectivos

Windows x86_64 con Node.js 22.23.5, npm 10.9.9, Expo 58.1.1, React Native 0.88.1, MapLibre React Native 11.5.1, SQLite de Expo 58.0.18 y Hermes. La compilación utiliza JDK Zulu 17.0.21.1, Gradle 9.4.1, SDK de compilación 37, Build Tools 37.0.0, NDK 27.1.12297006 y CMake 3.22.1. Las dependencias se conservaron.

| Perfil | Destino | Configuración |
| --- | --- | --- |
| `development` | Desarrollo interno con Metro | Cliente de desarrollo |
| `preview`, `android-apk` | Beta interna | APK independiente en Android, diagnóstico disponible por consentimiento |
| `ios-device` | Dispositivo registrado | Beta interna independiente con firma Ad Hoc pendiente |
| `ios-simulator` | Simulador en macOS | Beta con destino simulador |
| `production` | Tiendas | AAB en Android, diagnóstico beta deshabilitado y credenciales de distribución |

EAS toma las versiones locales. Los perfiles de distribución resuelven `TERRA_STANDALONE=1` y `TERRA_ANDROID_TEST_SIGNING=0`. La beta resuelve `TERRA_BETA=1` y producción `TERRA_BETA=0`. El script de Windows habilita la firma de pruebas únicamente para el APK local. El validador pasó diez escenarios, incluidos herencia circular, destino simulador, incoherencia de versión y firma de pruebas en EAS. [Resultados](../dist/QA-Fase32/validador.json)

## Comprobaciones generales

`check-project.ps1` terminó con código 0. TypeScript, ESLint y la comprobación de versiones de Expo pasaron. Jest completó 296 pruebas en 22 suites, con dos pruebas opcionales de estrés omitidas por la configuración. Expo Doctor pasó 20 de 20 comprobaciones. Jest tardó 332,902 s mientras se compilaba Android.

## Android

Se generó el [APK beta independiente](../dist/Terra-Uncovered-Android-1.1.0-beta.apk) con `build-android.ps1 -Target Both -Beta -Offline -PreviousApk dist/Terra-Uncovered-Android-Fase31.apk`. `aapt` confirmó Android 7.0 como mínimo (API 24), Android 16 como objetivo (API 36) y binarios ARM64 y x86_64. `apksigner` confirmó firma v2 y el mismo certificado que en la compilación local 1.0.2. Su huella SHA-256 es `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. `zipalign -c -P 16 4` terminó correctamente.

El manifiesto incluye ubicación aproximada, precisa y en segundo plano, servicio de tipo ubicación y notificaciones. Los permisos generales de lectura y escritura de archivos y de acceso amplio a fotografías están excluidos. El paquete también conserva permisos integrados por las bibliotecas de notificaciones. El informe de manifiesto enumera todos los permisos efectivos. [Guía Android](INSTALAR_ANDROID.md)

El [AAB de validación](../dist/Terra-Uncovered-Android-1.1.0-validacion.aab) superó `bundletool validate`. Su manifiesto confirmó el identificador, la versión, el código, los SDK y los permisos previstos. La configuración empaquetada tiene `betaMetrics=false`. `jarsigner` confirmó que está sin firma. El bundle declara `PAGE_ALIGNMENT_16K` y los segmentos `LOAD` de las 54 bibliotecas ELF de cada artefacto están alineados a 16 KiB o más. [Firma del APK](../dist/QA-Fase32/apk-firma.txt) · [Firma del AAB](../dist/QA-Fase32/aab-firma.txt) · [Manifiesto APK](../dist/QA-Fase32/apk-manifest.txt) · [Manifiesto AAB](../dist/QA-Fase32/aab-manifest.xml) · [Configuración del AAB](../dist/QA-Fase32/aab-config.json)

### Tamaño y compilación

| Artefacto | Tamaño en bytes | Estado |
| --- | ---: | --- |
| APK local 1.1.0 beta | 147.724.095 | Firmado para pruebas. Mismo tamaño que la 1.0.2 de fase 31 y 158.533 bytes más que el APK de fase 21. |
| AAB local 1.1.0 | 106.210.537 | Producción sin firma. 83.355 bytes más que el AAB de validación 1.0.1. |
| Bundle Hermes iOS 1.1.0 beta | 21.175.559 | Exportado desde Windows. Export completo de 112.549.882 bytes. |

[Hashes SHA-256](../dist/QA-Fase32/SHA256SUMS.txt) · [Inspección detallada](../dist/QA-Fase32/paquetes.json)

| Contenido | APK, bytes empaquetados | AAB, bytes empaquetados |
| --- | ---: | ---: |
| 27 bibliotecas ARM64 | 36.297.536 | 12.458.112 |
| 27 bibliotecas x86_64 | 37.299.120 | 12.792.104 |
| JavaScript compilado a Hermes | 20.381.152 | 9.111.101 |
| Catálogos geográficos incluidos | 40.648.073 | 40.676.498 |
| Catálogos de lugares incluidos | 3.222.806 | 3.243.836 |
| Recursos PNG, JPEG y WebP | 4.427.116 | 4.380.746 |
| Código DEX | 3.610.064 | 3.610.064 |

MapLibre suma 22.053.440 bytes en el APK universal. Hermes aporta otros 5.537.712 bytes de biblioteca nativa, React Native 14.306.264 y SQLite 3.484.464. Son componentes de las filas por arquitectura. Los datos del atlas base que Metro incorpora en el código se contabilizan dentro del bytecode. Los catálogos se identificaron por su SHA-256 porque Android acorta sus nombres. Los seis catálogos incluidos aparecieron una vez por artefacto. El AAB conserva 18.874.512 bytes de símbolos y mapas de ofuscación para analizar errores de la versión distribuida.

El APK universal se conserva para el teléfono y el emulador. Restar las bibliotecas x86_64 deja una estimación de 110.424.975 bytes para un APK ARM64, antes de recalcular alineación y estructura ZIP. El AAB permite distribuir por arquitectura cuando se autorice la versión de tienda.

Gradle tardó 13 min 5 s en el APK (770 tareas ejecutadas y 32 reutilizadas) y 8 min 44 s en el AAB (771 y 32). El script completo duró 22 min 38 s con las dos preparaciones nativas. Se reutilizaron los paquetes instalados, el SDK y las cachés. El pico observado de memoria residente de Gradle fue de 3.006 MiB y el del compilador Kotlin de 1.632 MiB, registrados por proceso. Gradle avisó de obsolescencias para Gradle 10 y CMake avisó de rutas largas. Ambos empaquetados terminaron correctamente. [Compilación Android](../dist/QA-Fase32/android.log) · [Memoria observada](../dist/QA-Fase32/memoria-gradle.json) · [Comprobación general](../dist/QA-Fase32/check.log)

### Actualización con datos sintéticos

En un emulador aislado x86_64 con Android 16 se instaló la 1.0.2 de fase 31, se cargó un juego de datos del esquema 11 y se dejó que la versión anterior lo migrara al 14 y procesara sus colas locales. `adb install -r` actualizó del código 3 al 4. La beta abrió el mapa en modo avión, sin redirecciones ADB ni Metro.

Coincidieron los recuentos y los SHA-256 de los volcados de las 19 tablas verificadas. Entre ellas había 38.612 celdas, 214 huellas, 214 posiciones de ruta, dos expediciones, una fotografía, siete visitas territoriales, dos visitas emblemáticas, diez logros, un marcador y un objetivo personal. Se conservaron las preferencias, excluida la marca temporal que cambia al abrir el atlas. Se mantuvo el esquema 14 y SQLite devolvió `quick_check=ok`. [Registro](../dist/QA-Fase32/actualizacion/android-release.json) · [Atlas tras actualizar](../dist/QA-Fase32/actualizacion/01-android-mapa-offline.png)

Android midió 2.115 ms para abrir la actividad en frío y 189.131 KiB de PSS en ese muestreo. Con el proceso residente, ADB informó una espera de 847 ms y se midieron 212.856 KiB de PSS. Las cifras de accesibilidad del registro incluyen la lectura posterior mediante UI Automator. El código instalado ocupó 152.148 KiB y el directorio privado 90.408 KiB con el juego de datos. Son medidas del emulador durante esta ejecución.

La comparación de las 1.372 entradas ZIP con la 1.0.2 de fase 31 confirmó que únicamente cambiaron `AndroidManifest.xml` y `assets/app.config`. Coinciden los hashes de Hermes, bibliotecas y recursos. Las pruebas previas de niebla, desbloqueos, pasaporte, estadísticas, expediciones, fotografías, historial, exportación, restauración, cambio de idioma y limpieza de caché conservan esa referencia de código y recursos. [Comparación](../dist/QA-Fase32/comparacion-apk.json) · [GPS y niebla](FASE_23_GPS_NIEBLA_Y_EXPLORACION.md) · [Diario y exportación](FASE_30_EXPEDICIONES_DIARIO_E_HISTORIAL.md) · [Ajustes y copias](FASE_31_CONFIGURACION_OFFLINE_Y_COPIAS.md)

### GPS y diagnóstico voluntario

Un perfil separado y limpio abrió la bienvenida en modo avión. **Skip introduction** permitió cargar el atlas base con niebla, cero celdas y sin conceder ubicación. Tampoco se creó la base de diagnóstico. [Registro](../dist/QA-Fase32/primer-inicio.json) · [Bienvenida](../dist/QA-Fase32/bienvenida-offline.png) · [Atlas inicial](../dist/QA-Fase32/atlas-nuevo-offline.png)

En Android 16 se concedieron los permisos con ADB y se inyectaron ubicaciones mediante el proveedor del emulador. La secuencia incluyó uso en primer plano, salida a inicio y bloqueo de pantalla, siempre en modo avión. Se recibieron nueve ubicaciones. Los contadores registraron un lote procesado con movimiento en segundo plano y 134 celdas nuevas. Esta secuencia comprueba el flujo con entradas sintéticas y deja pendientes la autonomía y la continuidad en un teléfono.

Antes del consentimiento no existía la base de diagnóstico. Se activó desde privacidad, se abrió la vista previa y el selector de compartir y se cerró sin enviar. El JSON identificó Android, 1.1.0 y compilación 4. La comprobación de campos confirmó el uso de contadores agregados y la revocación dejó cero filas. El análisis de cohortes conserva las métricas de retención activa, pasiva y combinada. [Registro](../dist/QA-Fase32/diagnostico/android-beta.json) · [Captura del consentimiento](../dist/QA-Fase32/diagnostico/diagnostico-beta.png) · [Cohorte vacía](../dist/QA-Fase32/cohorte.json)

## iOS

`prepare-ios.ps1 -Beta` generó [el export local](../dist/ios-1.1.0-beta/metadata.json) de 112.549.882 bytes en 98,28 s. El módulo Hermes ocupa 21.175.559 bytes y su SHA-256 es `6ab1cf4ffe1d6d71e1a91ec2af0100eb3ad44392e1e6b77f9eb94674377862e3`. Expo confirmó versión, identificador, build 4, permisos de fotos y ubicación y modo de fondo `location`. [Configuración comprobada](../dist/QA-Fase32/ios.json)

Windows carece de Xcode y del simulador oficial. El IPA requiere compilación con macOS y un equipo autorizado con firma y aprovisionamiento. En Windows, tras autorizar el equipo Expo y Apple Developer, registra el UDID del iPhone y usa `eas build --platform ios --profile ios-device`. El perfil de simulador produce una compilación diferente que se instala en el simulador oficial. TestFlight requiere acceso al equipo de App Store Connect y su flujo de revisión. [Guía de instalación y credenciales](INSTALAR_IPHONE_WINDOWS.md) · [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)

## Preparación comercial

La [ronda personal](BETA_PRIVADA.md) queda preparada para 7–14 días con un Android físico, un registro de incidencias y una copia verificada antes de actualizar. La ronda externa de 15–30 personas durante unos 30 días depende de la estabilidad observada, la captura y la batería y de la firma autorizada. Se mantienen los cuestionarios y la distinción entre retención activa, pasiva y combinada. La cohorte sigue vacía. [Plan de validación](PLAN_VALIDACION_30_DIAS.md) · [Métricas](METRICAS_PRODUCTO.md) · [Encuestas](ENCUESTAS_USUARIOS.md)

`scripts/modelo-terra.cjs` conserva la meta de 500 € mensuales de beneficio operativo como hipótesis. Distingue devoluciones, impuesto indirecto, comisión, costes, captación y beneficio antes de impuestos directos. El escenario central a 9,99 € necesita 132 compradores nuevos por mes bajo sus supuestos. La prueba comercial debe medir el interés, el uso repetido y la fiabilidad antes de tomar decisiones de precio. [Modelo y supuestos](MODELO_ECONOMICO.md) · [Salida del modelo](../dist/QA-Fase32/modelo.txt)

Se revisaron las fuentes oficiales de las tiendas el 5 de diciembre de 2026. La [lista de preparación](PREPARACION_LANZAMIENTO.md) recoge requisitos, materiales y autorizaciones pendientes. La importación histórica, incluidas Timeline, fotos, GPX, GeoJSON, Apple Health y Health Connect, queda para la fase 34. Cuentas, nube, funciones sociales, rankings, suscripciones, IA y publicidad siguen aplazados. El bloque 096 permanece aplazado.

## Alcance pendiente

- Probar en Android ARM64, en versiones anteriores a API 36 y en un sistema con páginas de 16 KiB. La instalación probada utilizó x86_64 y páginas de 4 KiB.
- Medir en teléfonos la continuidad con pantalla bloqueada, el ahorro de batería, las pérdidas de señal y el retorno de red. La primera ronda personal aporta estos datos.
- Obtener un IPA autorizado y comprobar en iPhone el arranque offline, MapLibre, SQLite, permisos, restauración de una copia y compartición.
- Verificar en la auditoría de fase 33 los márgenes de la barra inferior al volver de una actualización. En una captura temprana del perfil actualizado el indicador de gestos se superpone a dos etiquetas. El atlas inicial del perfil limpio respeta ese margen.
- Completar las declaraciones y revisión de tienda con el equipo autorizado. Los materiales y la preparación técnica quedan registrados. La distribución, las pruebas con participantes y la evaluación comercial siguen pendientes.
