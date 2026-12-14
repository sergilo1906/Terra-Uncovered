# Primer hito visual e iOS de Terra Uncovered 2.0

## Alcance

La revisión parte del commit `a661d11` y de las [capturas del prompt 07](DESIGN_SYSTEM_V2.md#capturas-comparables). El pie del mapa muestra un estado breve y la cifra de superficie con texto ampliado. El nombre accesible mantiene el estado detallado. Las capas GPS mantienen su identidad al aparecer el rumbo. La prueba reproduce el filtrado de hijos de MapLibre y comprueba la estabilidad de las claves. [ISS-025](KNOWN_ISSUES.md#iss-025--el-mapa-interrumpe-el-recorrido-al-cambiar-la-capa-de-rumbo-gps)

## Resultados en Android

Se instaló encima un APK de pruebas con el bundle Hermes del hito sobre el perfil aislado 12 del emulador `Terra_Phase39_Fresh`. Se recuperó la huella de Cork de 18.765 m², el viaje y su fotografía. Las cinco pestañas fueron accesibles. El zoom pasó de 100 km a 50 km y conservó esa escala al visitar las otras cuatro pestañas y volver. [Panel del mapa](capturas-hito-v2/01-panel-mapa.png) · [Ficha de un recuerdo](capturas-hito-v2/02-ficha-recuerdo.png) · [Privacidad](capturas-hito-v2/03-privacidad.png) · [Copias](capturas-hito-v2/04-copias.png)

También se revisó el tema oscuro en español a 320 dp y con el texto al 200 %. [Mapa](capturas-hito-v2/05-mapa-compacto-es.png) · [Explorar](capturas-hito-v2/06-explorar-compacto-es.png) · [Recuerdos](capturas-hito-v2/07-recuerdos-compacto-es.png) · [Pasaporte](capturas-hito-v2/08-pasaporte-compacto-es.png) · [Perfil](capturas-hito-v2/09-perfil-compacto-es.png)

| Medición | Resultado del emulador |
| --- | --- |
| Arranque en frío, `am start -W`, tres intentos | 2.056, 2.027 y 1.558 ms de `TotalTime` |
| Navegación entre pestañas, zoom y panel, `dumpsys gfxinfo` | 194 frames, 119 fuera de plazo (61,34 %), mediana de 42 ms |
| App en primer plano al volver al mapa | 209.368 KiB PSS y 242.656 KiB RSS |

`TotalTime` mide el lanzamiento de la actividad. La muestra gráfica incluye el coste del emulador y sirve de referencia para repetir la prueba con las mismas condiciones. La composición de MapLibre, las consultas SQLite del arranque y el tiempo de respuesta de cada control requieren instrumentación separada. No hay medición de batería ni comparación válida con un iPhone.

## Conservación de datos y comprobaciones

`check-release`, TypeScript y ESLint pasaron. Jest completó 342 pruebas en 29 suites, con dos benchmarks opcionales omitidos. Se mantienen el esquema SQLite, las migraciones, el formato de copia cifrada, el identificador de aplicación y la persistencia de ajustes. La comprobación de actualización en Android usó únicamente datos de prueba. Jest ejecuta regresiones sobre migraciones, progreso, expediciones, fotos, recompensas y copias. La restauración y firma del iPhone requieren su entorno físico.

Expo Doctor pasó 19 de 20 comprobaciones. La validación restante recomienda `expo ~58.1.3`, `expo-router ~58.1.0`, `expo-dev-client ~58.0.23`, `expo-file-system ~58.0.18` y `expo-sqlite ~58.0.19`. El hito conserva el conjunto instalado para evitar mezclar la auditoría con una actualización del SDK.

## Compilación iOS

El objetivo es Release iPhoneOS con `app.terrauncovered.mobile`, versión 1.1.1 y build 7. La configuración Expo inspeccionada incluye icono, descripciones de ubicación durante el uso y en segundo plano, modo `location`, acceso a fotografías y ATS activo. El script comprueba versión, build, identificador, ARM64, modo de ubicación, bundle JavaScript y la integridad del archivo. [Procedimiento de instalación personal](INSTALAR_IPHONE_GRATIS.md)

## Comprobación en iPhone

1. **Antes de instalar.** Exportar una copia cifrada `.terra`, guardarla fuera del iPhone y conservar la clave por separado. Anotar superficie, sellos, expediciones, foto de referencia y preferencias. Confirmar que Sideloadly va a usar la misma cuenta Apple y el mismo identificador efectivo.
2. **Actualización.** Firmar el IPA en Sideloadly e instalar sobre la aplicación existente. Si iOS ofrece reemplazar con otro identificador o eliminar la instalación, detenerse y revisar cuenta e identificador. Abrir la app con el PC apagado.
3. **Al momento.** Comparar el progreso anotado. Abrir las cinco pestañas, un sello, una foto, Ajustes y Copias. Probar zoom, giro, brújula, centrado, retorno y guardado de cámara. Revisar temas, letras ampliadas, VoiceOver y movimiento reducido. Comprobar permiso preciso, denegación y la salida indicada. En modo avión, contrastar mapa disponible y territorio guardado.
4. **Durante un desplazamiento seguro.** Activar la exploración, salir por terreno nuevo y bloquear el iPhone. Al llegar, revisar huella nueva, precisión, novedades y sello si corresponde. Repetir con otra app activa y con pérdida temporal de red o GPS.
5. **Tras varias horas.** Anotar cierres, reinicios, temperatura y consumo observado en Ajustes de iOS, junto con duración, modo GPS y uso de pantalla. Compartir hora aproximada del fallo y una captura sin ubicaciones privadas.
