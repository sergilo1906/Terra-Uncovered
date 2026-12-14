# Primer hito visual e iOS de Terra Uncovered 2.0

## Alcance

La revisión parte del commit `a661d11` y de las [capturas del prompt 07](DESIGN_SYSTEM_V2.md#capturas-comparables). El pie del mapa muestra un estado breve y la cifra de superficie con texto ampliado. El nombre accesible mantiene el estado detallado. Las capas GPS mantienen su identidad al aparecer el rumbo. La prueba reproduce el filtrado de hijos de MapLibre y comprueba la estabilidad de las claves. [ISS-025](KNOWN_ISSUES.md#iss-025--el-mapa-interrumpe-el-recorrido-al-cambiar-la-capa-de-rumbo-gps)

## Resultados en Android

Se instaló encima un APK de pruebas con el bundle Hermes del hito sobre el perfil aislado 12 del emulador `Terra_Phase39_Fresh`. Se recuperó la huella de Cork de 18.765 m², el viaje y su fotografía. Las cinco pestañas fueron accesibles. El zoom pasó de 100 km a 50 km y conservó esa escala al visitar las otras cuatro pestañas y volver. [Panel del mapa](capturas-hito-v2/01-panel-mapa.png) · [Ficha de un recuerdo](capturas-hito-v2/02-ficha-recuerdo.png) · [Privacidad](capturas-hito-v2/03-privacidad.png) · [Copias](capturas-hito-v2/04-copias.png)

Al desconectar Wi-Fi y datos, el atlas mundial siguió disponible y conservó 18.765 m². Al restaurar la red, el mapa volvió a solicitar el detalle. [Sin red](capturas-hito-v2/10-mapa-sin-red.png) · [Reconexión](capturas-hito-v2/11-mapa-reconectado.png)

Con GPS inyectado en Cork y conexión restaurada, Perfil registró 43.803 m² mientras esa pestaña estaba visible. Al volver al mapa se mostraron la misma superficie y 25.038 m² de avance desde el inicio de la prueba. El recuadro de novedades apareció sin reproducir el error anterior de capas. [Mapa tras el recorrido](capturas-hito-v2/12-mapa-tras-recorrido.png) · [Novedades](capturas-hito-v2/13-novedades.png)

En una segunda ruta inyectada, con Wi-Fi y datos desactivados y Perfil en pantalla, la superficie subió de 43.803 a 62.400 m². Se conservó al reiniciar la app. [Captura local sin red](capturas-hito-v2/15-gps-sin-red.png)

Al desactivar la ubicación, Centrar mostró la acción de recuperación y Recuerdos siguió accesible sin ese aviso. En la prueba sin red se veía todavía el aviso generado al cambiar el interruptor por ADB. En el recorrido normal, el enlace abrió los ajustes de ubicación de Android. Al reactivar, volver al mapa y pulsar Centrar, el aviso ya no aparecía. La hoja del mapa conservó la apertura y el cierre con las animaciones del sistema desactivadas. El emulador ya tenía cuatro perfiles. La bienvenida de una instalación vacía conserva su evidencia de la auditoría anterior y queda por repetir con la compilación del hito. [GPS desactivado](capturas-hito-v2/14-ubicacion-desactivada.png) · [Ubicación recuperada](capturas-hito-v2/16-gps-recuperado.png) · [Auditoría de bienvenida](UX_AUDIT_V2.md#evidencia-y-límites)

También se revisó el tema oscuro en español a 320 dp y con el texto al 200 %. [Mapa](capturas-hito-v2/05-mapa-compacto-es.png) · [Explorar](capturas-hito-v2/06-explorar-compacto-es.png) · [Recuerdos](capturas-hito-v2/07-recuerdos-compacto-es.png) · [Pasaporte](capturas-hito-v2/08-pasaporte-compacto-es.png) · [Perfil](capturas-hito-v2/09-perfil-compacto-es.png)

| Medición | Resultado del emulador |
| --- | --- |
| Arranque en frío, `am start -W`, tres intentos | 2.056, 2.027 y 1.558 ms de `TotalTime` |
| Navegación entre pestañas, zoom y panel, `dumpsys gfxinfo` | 194 frames, 119 fuera de plazo (61,34 %), mediana de 42 ms |
| App en primer plano al volver al mapa | 209.368 KiB PSS y 242.656 KiB RSS |

`TotalTime` mide el lanzamiento de la actividad. La muestra gráfica incluye el coste del emulador y sirve de referencia para repetir la prueba con las mismas condiciones. Al iniciar, el proveedor abre SQLite, comprueba migraciones y carga preferencias antes de presentar la vista. La actualización de estadísticas y la recuperación de captura se lanzan después. La composición de MapLibre, el tiempo de las consultas de arranque y el tiempo de respuesta de cada control requieren instrumentación separada. No hay medición de batería ni comparación válida con un iPhone.

## Conservación de datos y comprobaciones

`check-release`, TypeScript y ESLint pasaron. Jest completó 342 pruebas en 29 suites, con dos benchmarks opcionales omitidos. Se mantienen el esquema SQLite, las migraciones, el formato de copia cifrada, el identificador de aplicación y la persistencia de ajustes. La comprobación de actualización en Android usó únicamente datos de prueba. Jest ejecuta regresiones sobre migraciones, progreso, expediciones, fotos, recompensas y copias. La restauración y firma del iPhone requieren su entorno físico.

Los dos benchmarks opcionales también pasaron en una ejecución selectiva de Windows con SQLite de prueba. Con un millón de observaciones pendientes, la página GPS tuvo una mediana de 11 ms y un máximo de 22 ms en ocho lecturas. El estado se leyó en 1 ms y la base de prueba ocupó 99.119.104 bytes. La prueba de desbloqueos comprobó la integridad SQLite hasta 10.000 registros territoriales.

Expo Doctor pasó 19 de 20 comprobaciones. `expo install --check` señaló la misma diferencia de versiones. La validación restante recomienda `expo ~58.1.3`, `expo-router ~58.1.0`, `expo-dev-client ~58.0.23`, `expo-file-system ~58.0.18` y `expo-sqlite ~58.0.19`. El hito conserva el conjunto instalado para evitar mezclar la auditoría con una actualización del SDK.

## Compilación iOS

La [ejecución 49276796821](https://github.com/sergilo1906/Terra-Uncovered/actions/runs/49276796821) terminó correctamente con el commit `0333ad21a0b375c47ad4c035647d7b635076ad47` de `fase40-5/hito-ios-v2`. Se descargó el [artefacto de Actions](https://github.com/sergilo1906/Terra-Uncovered/actions/runs/49276796821/artifacts/16748519350) y se comprobó el Mach-O ARM64 para iPhoneOS, el identificador `app.terrauncovered.mobile`, la versión 1.1.1 (7), el modo de fondo `location` y el bundle JavaScript de 21.329.473 bytes. La configuración Expo también declara el icono, los permisos de ubicación y fotos y ATS activo.

El IPA sin firmar se guardó localmente en `dist/ios-personal/Terra-Uncovered.ipa`. Su SHA-256 coincide con el manifiesto de Actions, `57329f0c5d8dd4526d05c70d6f18d592737548b384c74e93f66075f7c7daf9db`. El artefacto de GitHub caduca el 17 de diciembre de 2026. La firma personal, la instalación sobre la versión anterior y las pruebas físicas siguen pendientes. [Procedimiento de instalación personal](INSTALAR_IPHONE_GRATIS.md)

## Comprobación en iPhone

1. **Antes de instalar.** Exportar una copia cifrada `.terra`, guardarla fuera del iPhone y conservar la clave por separado. Anotar superficie, sellos, expediciones, foto de referencia y preferencias. Confirmar que Sideloadly va a usar la misma cuenta Apple y el mismo identificador efectivo.
2. **Actualización.** Firmar el IPA en Sideloadly e instalar sobre la aplicación existente. Si iOS ofrece reemplazar con otro identificador o eliminar la instalación, detenerse y revisar cuenta e identificador. Abrir la app con el PC apagado.
3. **Al momento.** Comparar el progreso anotado. Abrir las cinco pestañas, un sello, una foto, Ajustes y Copias. Probar zoom, giro, brújula, centrado, retorno y guardado de cámara. Revisar temas, letras ampliadas, VoiceOver y movimiento reducido. Comprobar permiso preciso, denegación y la salida indicada. En modo avión, contrastar mapa disponible y territorio guardado.
4. **Durante un desplazamiento seguro.** Activar la exploración, salir por terreno nuevo y bloquear el iPhone. Al llegar, revisar huella nueva, precisión, novedades y sello si corresponde. Repetir con otra app activa y con pérdida temporal de red o GPS.
5. **Tras varias horas.** Anotar cierres, reinicios, temperatura y consumo observado en Ajustes de iOS, junto con duración, modo GPS y uso de pantalla. Compartir hora aproximada del fallo y una captura sin ubicaciones privadas.
