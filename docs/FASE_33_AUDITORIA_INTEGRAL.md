# Fase 33 · Auditoría integral y preparación de la prueba personal

## Referencias y alcance

La auditoría local parte de `765fd44` y conserva este estado en `checkpoint/fase33-antes-de-sincronizar`. Se integró `b2b7ce6a11f00c3456881e3f7728049e73fd0f28` en la fusión `eb13bf6`. La rama local ya tenía la lectura de progreso en una sola instantánea y el control básico de revisiones de niebla. Se conservaron las mejoras locales, las relaciones de premios heredados y los informes de las fases 22–32. El código de los artefactos de esta auditoría está en `a228a6377576d3c0f4e0bfa387be39f9215a2e6c`. [Referencia de compilación](../dist/QA-Fase33/source-commit.txt)

La beta sube a **1.1.1**, código **5** en Android y número de compilación **5** en iOS. Conserva el identificador `app.terrauncovered.mobile`, las dependencias, el esquema SQLite 14, el formato `.terra`, el radio físico de 40 m y las reglas de territorios, XP y logros.

El inventario remoto de partida tenía 65 bloques pendientes de verificar, 34 parciales y el 096 aplazado. La revisión local deja **70 verificados, 27 parciales, 1 implementado pendiente de prueba, 1 bloqueado y 1 aplazado**. Los estados describen el alcance comprobado de cada fila. [Plan maestro reconciliado](PLAN_MAESTRO_100_BLOQUES.md)

| Bloques | Evidencia contrastada |
| --- | --- |
| 001–020 | Propuesta de atlas, recursos, contrastes, navegación y estados del inventario de pantallas. Se conservan Mapa, la sección Descubrir con la etiqueta **Explorar**, Pasaporte y Progreso. [Validación de producto](FASE_21_VALIDACION_COMERCIAL.md) · [Diseño](FASE_26_IDENTIDAD_VISUAL_Y_DISENO.md) · [Navegación](FASE_27_NAVEGACION_Y_EXPERIENCIA.md) |
| 021–045 | Geografía real, filtros, océano offline, cámara y cambio de escala. Radio, gaps, cola GPS, geometría por teselas y efectos. [Cartografía](FASE_25_MOTOR_CARTOGRAFICO.md) · [GPS y niebla](FASE_23_GPS_NIEBLA_Y_EXPLORACION.md) |
| 046–062 | Jerarquía y cobertura, Cork y Cataluña, diferencia entre presencia y premio, directorio y resultados obsoletos. [Geografía y desbloqueos](FASE_24_GEOGRAFIA_Y_DESBLOQUEOS.md) · [Descubrir](FASE_28_DESCUBRIR_TERRITORIOS_Y_LUGARES.md) |
| 063–080 | Sellos, estadísticas, 1 XP por 1.000 m² físicos nuevos, diez rangos, 52 logros, unidades imperiales, diario, historial, fotos y exportaciones. [Pasaporte y gamificación](FASE_29_PASAPORTE_Y_GAMIFICACION.md) · [Expediciones y exportaciones](FASE_30_EXPEDICIONES_DIARIO_E_HISTORIAL.md) |
| 081–095, 097–100 | Preferencias, datos locales, caché, copias, arquitectura, escalabilidad y artefactos. El bloque 096 se mantiene aplazado. [Configuración y copias](FASE_31_CONFIGURACION_OFFLINE_Y_COPIAS.md) · [Arquitectura](FASE_22_ARQUITECTURA_Y_OPTIMIZACION.md) · [Compilación anterior](FASE_32_COMPILACION_Y_PREPARACION_COMERCIAL.md) |

## Hallazgos y correcciones

| Prioridad | Hallazgo y comprobación |
| --- | --- |
| P0 | Las pruebas de migración, integridad, restauración y disco lleno completaron sus casos sintéticos sin pérdida de progreso. La instalación firmada de iOS requiere el equipo y las credenciales de la fase 34. |
| P1 | La caché física podía conservar una tesela después de cancelar su composición y perder la revelación al reusarla. `useFog.ts` vuelve a usar la revelación de la revisión pendiente y avanza la revisión solo al reutilizar o componer la vista correctamente. |
| P1 | Un error al componer la recompensa podía dejar la huella física visible sin mostrar el fallo ni ofrecer un reintento. `useTerritoryFog.ts` identifica la composición por vista, fechas y base física. También descarta animaciones de otra base. `ExplorationMap.tsx` permite reintentar ambas máscaras en el lugar actual. |
| P1 | `territorialProgress` conserva la transacción de lectura en conexión propia. La prueba de Cork intercala una escritura entre las lecturas. Primero devuelve los valores anteriores completos y después los nuevos completos. La prueba de `readSnapshot` comprueba además la recuperación tras una consulta fallida. |
| P2 | En una captura de 1.1.0 el indicador inferior invadía dos etiquetas. Se retiró el proveedor de áreas seguras duplicado en `app/_layout.tsx`. Expo Router ya proporciona los márgenes de ventana para la navegación y el mapa. |
| P2 | La cola de reprocesamiento de catálogos tarda más al aumentar el volumen. Se midió en escritorio. La calidad háptica, VoiceOver y la autonomía requieren teléfono. |
| P3 | Espaciados de textos ampliados, espaciado en horizontal y detalles visuales pueden observarse durante la prueba personal. |

Las tres regresiones nuevas montan los hooks con una espera de geometría controlada. Comprueban cancelación, fallo y reintento de la máscara física con el revelado pendiente, y descartan una composición territorial de otra fecha al cambiar simultáneamente la base. [Pruebas](../tests/fogLifecycle.test.ts)

## Resultados automatizados y geográficos

`node scripts/check-release.cjs` validó versión, identificadores y perfiles heredados. `check-project.ps1 -Benchmarks` pasó TypeScript, ESLint, **301 pruebas Jest de 23 suites**, compatibilidad de dependencias y **20/20** comprobaciones de Expo Doctor. Jest tardó 127,549 s. El script completo duró 203,93 s. Python 3.13 ejecutó **18 pruebas** de generadores y contratos geográficos. [Comprobación general](../dist/QA-Fase33/check.log) · [Generadores](../dist/QA-Fase33/python-geografia.log)

| Escenarios | Resultado de laboratorio |
| --- | --- |
| Primera ubicación, caminata, repetición e inversión | El motor guarda huella física con 40 m. SQLite conserva superficie y XP únicos y la distancia nueva cuenta el recorrido una vez, también en sentido inverso. |
| Interrupción, viaje en coche, reposo y vuelo | Se mantienen tramos separados tras un corte. Las muestras coherentes de vehículo se admiten. El reposo conserva evidencia válida y los puntos de vuelo quedan excluidos. |
| Frontera territorial y nacional | Las pruebas usan geometría real de Cork, Cataluña, España y Portugal. Cruces y rutas con gaps conservan evidencia de ambos extremos sin unir la zona intermedia. |
| Monumento y capital | Se aplican precisión, duración y repetición. Cork usa las referencias publicadas. Una expedición que se cierra por reposo puede seguir guardando observaciones de la misma estancia sin generar puntos de diario. El arranque en reposo sin una sesión previa sigue esperando evidencia de movimiento. |
| Recompensas regionales y nacionales | Las pruebas de umbral usan distancias sintéticas explícitas y objetivos de catálogo. Un premio heredado abre su contorno y conserva separadas las cifras de territorio físico, XP y visitas. |
| Paquete ausente, reprocesamiento y restauración | La evidencia pendiente queda en SQLite y se procesa una vez al instalar el catálogo. Las copias se verifican antes del reemplazo y se prueba la reversión de la operación fallida. |

## Rendimiento

El banco de Node/SQLite procesó páginas GPS de 16 lecturas. La cola de 1.000 a 1.000.000 observaciones mantuvo una mediana de 8–9 ms por página y máximos de 13–18 ms en esta ejecución. La cola mayor ocupó 99.090.432 bytes de páginas SQLite. La lectura de progreso territorial tuvo mediana de 1 ms y p95 de 2 ms en 30 consultas por escenario. Reprocesar 10.000 entradas del banco territorial tardó 14.235 ms, incluida la atribución geográfica y escritura. La RSS de Node incluye los catálogos y las pruebas del proceso. [Banco GPS](../dist/QA-Fase33/gps-benchmark.json) · [Banco territorial](../dist/QA-Fase33/unlocks-benchmark.json)

Para panorámicas y mapa con historiales densos se conserva el banco de 1.000 a 1.000.000 celdas del emulador de fase 23 y la medición de consultas de fase 22. El cambio actual conserva las teselas al cancelar y mantiene el algoritmo de composición y los límites de caché. Los valores de CPU, batería y rendimiento visual de teléfonos quedan pendientes. [Banco cartográfico y límites](FASE_23_GPS_NIEBLA_Y_EXPLORACION.md#android-16-en-emulador)

## Paquetes Android

El [APK independiente 1.1.1 beta](../dist/Terra-Uncovered-Android-1.1.1-beta.apk) pesa **147.724.843 bytes**. Se compiló en Windows con Gradle, en 9 min 21 s de tareas y 568,53 s desde la preparación hasta la copia final. Incluye ARM64 y x86_64, API mínima 24 y objetivo 36. La firma de pruebas v2 conserva el certificado de la 1.1.0. Pasó `zipalign -c -P 16 4` y los hashes de sus 54 bibliotecas coincidieron con las que ya superaron la lectura estática ELF de 16 KiB en fase 32. Se comprobó que el bytecode Android cambió y el perfil empaquetado identifica la beta 1.1.1. El AAB de validación pertenece a la fase 32 y conserva la versión 1.1.0. [Manifiesto y SDK](../dist/QA-Fase33/apk-manifest.txt) · [Firma](../dist/QA-Fase33/apk-signatura.txt) · [Verificación de artefactos](../dist/QA-Fase33/artefactos.json) · [Hashes SHA-256](../dist/QA-Fase33/SHA256SUMS.txt)

### Conservación del progreso en Android 16

Se usaron un AVD x86_64 aislado, datos sintéticos y modo avión. La app 1.1.0 llevó la muestra SQLite 11 al esquema 14. `adb install -r` actualizó del código 4 al 5 sin desinstalar. Coincidieron los recuentos y los SHA-256 de los volcados de las 19 tablas, incluidas 38.612 celdas, 214 puntos, 214 huellas, dos expediciones, una foto, los premios, los sellos, un marcador y un objetivo personal. SQLite mantuvo el esquema 14 y devolvió `quick_check=ok`. Las preferencias originales coincidieron al excluir la marca que se actualiza al abrir el atlas. [Informe de actualización](../dist/QA-Fase33/actualizacion/android-release.json)

Los mismos hashes se conservaron al reiniciar Android y volver a abrir, recorrer las cuatro pestañas, hacer zoom y desplazar la cámara, limpiar la caché, pasar a español y unidades imperiales y revocar permisos. Se revisaron las pantallas de diario, estadísticas, historial, logros, lugares, territorios, mapas offline, catálogos, copias, privacidad y exploración. El indicador de gestos quedó por debajo de las cuatro etiquetas al actualizar. La captura tras reiniciar muestra 27 píxeles de separación. Se volvió a abrir el mapa en horizontal con el texto al 125 %. [Recorrido y huellas](../dist/QA-Fase33/recorrido/resultado.json) · [Mapa tras actualizar](../dist/QA-Fase33/actualizacion/01-android-mapa-offline.png) · [Márgenes medidos](../dist/QA-Fase33/recorrido/areas-seguras.json) · [Captura horizontal](../dist/QA-Fase33/recorrido/03-horizontal.png)

Un perfil nuevo abrió la actividad de inicio, omitió la bienvenida en modo avión y entró al atlas desde cero. El botón de centrar mostró el permiso del sistema. Tras denegarlo, el mapa siguió disponible, con cero descubrimientos y sin archivo de diagnóstico. [Resultado](../dist/QA-Fase33/primer-inicio/resultado.json) · [Atlas inicial](../dist/QA-Fase33/primer-inicio/02-atlas-offline.png) · [GPS denegado](../dist/QA-Fase33/primer-inicio/03-gps-denegado.png)

La 1.1.1 también procesó 19 observaciones sintéticas pendientes en el English Market de Cork después de cerrar la expedición. Registró una visita adicional y dejó intactos los 214 puntos, las 38.612 celdas y las cero expediciones abiertas. La prueba cargó la evidencia en la cola antes de abrir la aplicación. [Reprocesamiento en reposo](../dist/QA-Fase33/visita-pendiente.json)

Un AVD separado generó una copia programada cifrada de 7.439.177 bytes y mantuvo la clave al pasar a modo manual. Una instalación nueva de 1.1.1 restauró el archivo con el selector de Android. Coincidieron 19 tablas y `quick_check=ok`, y el GPS quedó pausado. Las pruebas automatizadas permitieron además recuperar el estado anterior tras un fallo de verificación, rechazar archivos incompatibles y repetir la restauración. [Copia y restauración en Android](../dist/QA-Fase33/copias/result.json) · [Validación previa](../dist/QA-Fase33/copias/resumen-validado.png)

En esta ejecución Android midió **1.217 ms** de arranque en frío y **183.101 KiB** de PSS en el muestreo posterior. La fase 32 registró 2.115 ms con otra carga del equipo. Las dos cifras son muestras individuales y no cuantifican una mejora de rendimiento. La retirada de mapas regionales, la instalación de un catálogo con comprobación SHA-256 y su conservación de datos se contrastaron con las pruebas nativas de la fase 31. GPS, MBTiles y autonomía físicos siguen pendientes. [Almacenamiento y catálogos](FASE_31_CONFIGURACION_OFFLINE_Y_COPIAS.md#pruebas-y-alcance)

## Preparación iOS

`prepare-ios.ps1 -Beta` generó el [bundle Hermes 1.1.1](../dist/ios-1.1.1-beta/_expo/static/js/ios/index-9531279da5bb044b6b9aa01ca5695ce3.hbc), de 21.176.544 bytes, en una exportación de 51,5 s. Expo confirmó identificador, build 5, modo `location`, textos de ubicación y fotos y privacidad sin seguimiento. La resolución de módulos Apple identificó SQLite, Location, Task Manager, notificaciones, archivos, selección, imágenes, compartición, SecureStore y los podspec de MapLibre, áreas seguras, pantallas y gestos. La transformación de la plantilla oficial de SDK 58 comprobó la inserción idempotente en AppDelegate y el `post_install` que MapLibre 11.5.1 usa para su paquete Swift. [Configuración Expo](../dist/QA-Fase33/ios-config.json) · [Módulos Expo](../dist/QA-Fase33/ios-modulos-expo.json) · [Módulos React Native](../dist/QA-Fase33/ios-modulos-react-native.json) · [Plantilla](../dist/QA-Fase33/plantilla-ios.json) · [Complemento oficial MapLibre](https://maplibre.org/maplibre-react-native/docs/setup/expo/)

Para la fase 34 se requiere iOS 16.4 o posterior y macOS con Xcode 26.4 o posterior para este SDK, mediante un Mac o un entorno EAS autorizado. El perfil `ios-device` requiere un equipo autorizado para `app.terrauncovered.mobile`, certificado y perfil Ad Hoc que incluya el iPhone. Esta fase deja el IPA, la instalación y las pruebas de iPhone pendientes de ese proceso. [Matriz de Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [Distribución interna de Expo](https://docs.expo.dev/build/internal-distribution/) · [Guía Windows](INSTALAR_IPHONE_WINDOWS.md)

En el iPhone se comprobarán arranque en frío y offline, Safe Areas y gestos con texto ampliado, ubicación precisa y aproximada, permiso Siempre, GPS con pantalla bloqueada, notificaciones, pérdida de señal y recuperación. También se verificará abrir y restaurar una copia cifrada en Archivos, guardar una foto de galería, compartir un GPX y cargar un MBTiles. Las entregas en segundo plano están sujetas al estado de iOS y a los permisos. [Ubicación de Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Protocolo físico](PRUEBAS_GPS_DISPOSITIVOS.md)

## Decisión de salida

**APTA PARA PREPARAR LA INSTALACIÓN PERSONAL EN IPHONE.** Los controles de arranque, actualización, migración y restauración superaron las pruebas disponibles. Los casos de fallo y cancelación de niebla tienen regresiones automatizadas y el margen inferior se comprobó en la beta instalada. No se reprodujeron bloqueos P0 pendientes en el laboratorio.

Conserva una copia cifrada con su clave antes de trasladar progreso y utiliza el mismo identificador al firmar. La prueba personal de 7–14 días empieza después de instalar en el iPhone. Quedan condicionadas a sus resultados la evaluación comercial y la cohorte externa. La instalación firmada corresponde a la fase 34. El bloque 096, la importación histórica, cuentas, nube, funciones sociales, publicidad y monetización permanecen aplazados. [Protocolo personal](BETA_PRIVADA.md)
