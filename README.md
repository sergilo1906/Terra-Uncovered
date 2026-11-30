# Terra Uncovered

## Estado actual y primeros pasos

La versión de referencia incorpora las fases 12 a 16: catálogo mundial de territorios, visitas verificadas, tres vías alternativas de desbloqueo, seguimiento automático voluntario y atlas con niebla. Consulta los informes de cada fase para los resultados de prueba y sus límites.

- En la bienvenida o en Ajustes se puede autorizar la exploración automática, sin iniciar manualmente cada expedición. El registro depende de los permisos y de la entrega de ubicaciones por Android o iOS; un cierre forzado puede interrumpirlo. En esta versión, finalizar una expedición manualmente puede desactivar el modo automático.
- El terreno recorrido físicamente, el territorio revelado mediante premios y las visitas reales son datos distintos. Un premio no añade kilómetros ni visitas ficticias.
- El índice mundial y el detalle de España e Irlanda se incluyen en la app. Para otros países, el detalle puede requerir instalar un paquete verificado desde Archivos o una URL HTTPS directa. Las observaciones pendientes pueden reprocesarse al instalarlo.
- El GPS y el atlas básico pueden funcionar sin Internet. Las calles, edificios y el relieve detallado dependen de los recursos cartográficos disponibles; no se ofrece aún una descarga mundial de mapas detallados.
- Se ha documentado una compilación y pruebas de Android en emulador y la generación del bundle iOS. La instalación firmada en iPhone, las pruebas físicas de GPS y las mediciones de batería siguen pendientes.

Las secciones siguientes conservan también instrucciones y verificaciones históricas de las primeras fases. Para el comportamiento actual del GPS y el atlas, prevalecen [fase 15](docs/FASE_15_GPS_AUTOMATICO.md) y [fase 16](docs/FASE_16_MAPA_Y_NIEBLA.md).

Terra Uncovered es una app de exploración para Android e iOS. El mapa empieza cubierto por niebla. Cada posición GPS fiable de un viaje descubre terreno a su alrededor en un radio físico de 40 m. SQLite guarda el progreso. La app incluye estadísticas, pasaporte, mapa histórico, diario, marcadores, desafíos opcionales y 52 logros en español e inglés.

[Instalación nativa en iPhone y transferencia del progreso](docs/IOS.md) · [Optimización técnica](docs/OPTIMIZACION.md) · [Seguridad, privacidad y estabilidad](docs/SEGURIDAD-Y-PRIVACIDAD.md)

El registro GPS funciona sin conexión. El atlas incluye una vista mundial local de Natural Earth. OpenFreeMap y Mapzen suministran las teselas de detalle y relieve cuando hay conexión. La app funciona sin cuenta, claves de API ni backend propio. Las coordenadas del viaje y el historial se guardan en el dispositivo. Los proveedores reciben las solicitudes de las teselas que se visualizan.

[Instalación, compilación y manual](docs/GUIA.md) · [Arquitectura](docs/ARQUITECTURA.md) · [Guía para entender y modificar el código](docs/GUIA-DEL-CODIGO.md) · [Interfaz y accesibilidad](docs/INTERFAZ.md) · [Auditoría y resultados](docs/AUDITORIA.md)

[Generador geográfico mundial](docs/FASE_12_GENERADOR_GEOGRAFICO.md) · [Capitales, lugares y visitas GPS](docs/FASE_13_CAPITALES_Y_LUGARES.md) · [Motor de desbloqueo territorial](docs/FASE_14_MOTOR_DESBLOQUEO.md)

[Seguimiento GPS automático](docs/FASE_15_GPS_AUTOMATICO.md) · [Pruebas de GPS con teléfonos](docs/PRUEBAS_GPS_DISPOSITIVOS.md)

## Ejecutar en Windows

Abre esta carpeta en Visual Studio Code. Un entorno nuevo requiere Node.js 22.13 o posterior dentro de la rama 22, JDK 17, Android SDK con plataforma 37.0 y Build Tools 37.0.0, y un emulador o un teléfono con depuración USB. Android Studio permite instalar y gestionar estos componentes.

En el equipo donde se creó el proyecto se instalaron herramientas portables en `%LOCALAPPDATA%\TerraUncoveredToolchain`. Carga las variables en cada terminal nueva con el script incluido. Si ya tienes Node, Java y Android configurados, puedes ejecutar los comandos de npm directamente.

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned -Force
. .\scripts\windows-env.ps1
npm.cmd ci
adb devices
npm.cmd run android
```

Abre el emulador antes de compilar. Si estás en el equipo con las herramientas portables, el dispositivo virtual se llama `Terra_Uncovered_API_36` y se puede abrir en otra terminal con `emulator -avd Terra_Uncovered_API_36`. En una instalación nueva puedes crear tu propio dispositivo desde Android Studio.

La primera compilación descarga Gradle, las dependencias nativas y el NDK. El comando genera `android/` con Expo Prebuild e instala la development build. Para las siguientes sesiones, abre esa app y ejecuta `npm.cmd start`. Después de cambiar un permiso, plugin o dependencia nativa, vuelve a generar el proyecto correspondiente con `npx.cmd expo prebuild --clean --platform android` y recompila. El comando `--clean` sustituye el directorio nativo generado. Expo Go carece del módulo nativo de MapLibre.

El plugin local `plugins/withWindowsCmakePaths.js` acorta las rutas de objetos de CMake en Windows y genera los archivos intermedios de la aplicación en `%USERPROFILE%\.terra-cxx`. Esto evita el error de Ninja observado en la carpeta del proyecto. [CMake](https://cmake.org/cmake/help/latest/variable/CMAKE_OBJECT_PATH_MAX.html) · [Gradle para Android](https://developer.android.com/reference/tools/gradle-api/8.3/com/android/build/api/dsl/Cmake)

## Ejecutar en iOS

Desde Windows, el perfil `preview` de EAS permite generar una app independiente para un iPhone registrado en tu equipo de Apple Developer. En macOS con Xcode 26.4 o posterior, puedes usar `npm ci` y `npm run ios` para una development build local en el simulador. [Instalación nativa para iPhone](docs/IOS.md)

## Probar el flujo de exploración

1. Abre la bienvenida y entra al mapa. Debe mostrarse la niebla gris con cero celdas descubiertas.
2. En un teléfono, pulsa **Iniciar viaje**, concede ubicación precisa y camina. Para ensayar el recorrido en un emulador, usa la simulación de desarrollo descrita más abajo.
3. Al recibir una posición válida, el mapa se centra en el primer punto del viaje y muestra las zonas descubiertas. El botón de objetivo vuelve a centrarlo en la última posición registrada.
4. Finaliza el viaje. Comprueba el total de celdas, distancia y superficie, cambia el nombre en el diario y reabre la app para comprobar el guardado.
5. En **Perfil y ajustes → Ubicación**, selecciona **Equilibrado** o **Ahorro de batería**. Inicia una expedición, concede el permiso adicional y bloquea la pantalla durante el recorrido. Desbloquea para comprobar el avance y pulsa **Pausar seguimiento** o **Finalizar expedición**.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --runInBand
npx.cmd expo install --check
npx.cmd expo-doctor
```

## Verificación de las primeras fases

Esta sección recoge comprobaciones históricas. El [motor actual de exploración](docs/MOTOR-DE-EXPLORACION.md) documenta sus propias pruebas y resultados.

- Se compiló la development build y se abrió en un emulador Android 16, API 36. Un recorrido simulado mostró el mapa base bajo la niebla y descubrió celdas H3 en Hermes. Un segundo recorrido aumentó las celdas descubiertas con la pantalla apagada.
- Se comprobaron el resumen de distancia y superficie, la edición del diario, el primer logro, el cambio al español y el guardado al cerrar y volver a abrir la app.
- TypeScript, las ocho pruebas Jest y las 20 comprobaciones de Expo Doctor 1.21.8 para las versiones fijadas pasaron.
- Metro generó bytecode Hermes para Android e iOS. La introspección de Expo confirmó los permisos de iOS y el modo de ubicación en segundo plano. La prueba nativa en iOS requiere macOS con Xcode.

## Atlas

El estilo personalizado vive en `src/maps/atlasStyle.ts`. Las capas dibujan las referencias mundiales, el relieve regional y el detalle local según el zoom. La máscara combina el terreno recorrido, los premios en sepia y la niebla opaca. [Fase 16, mapa, niebla y verificación](docs/FASE_16_MAPA_Y_NIEBLA.md) · [Diseño y fuentes del atlas](docs/ATLAS-CARTOGRAFICO.md)

- Desliza para desplazar el mapa, pellizca para cambiar el zoom y gira con dos dedos. La brújula indica el ángulo del mapa y, al pulsarla, vuelve al norte. La barra de escala se ajusta al zoom y a la latitud.
- Pulsa el objetivo rojo para centrar el GPS. Si hace falta, la app pide permiso y obtiene una posición puntual; los descubrimientos se registran durante un viaje.
- El botón de las esquinas activa o cierra la pantalla completa. En Android también puedes salir de ese modo con el botón Atrás.
- La vista mundial incluida viene de [Natural Earth 1:110m](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/). Los avisos distinguen la pérdida de red de un error de cartografía. Al recuperarse la conexión se restaura el atlas de detalle.
- Las teselas vectoriales son de [OpenFreeMap y OpenMapTiles](https://openfreemap.org/quick_start/#attribution) con datos de [OpenStreetMap](https://www.openstreetmap.org/copyright). El sombreado usa [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). Las atribuciones y licencias, incluidas las de los proveedores de elevación, son accesibles desde el mapa. [Fuentes y atribución de elevación](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)

Esta versión incorpora `expo-network` y nuevos recursos de inicio. Recompila la development build al actualizar una instalación de la primera fase.

En el emulador Android 16 se verificaron los botones de zoom, el pellizco, el desplazamiento, la rotación, la brújula, la escala métrica y la pantalla completa. El centrado GPS pasó de la vista mundial a la escala de calle sin sumar superficie. Un viaje simulado reveló el mapa de detalle y el marcador. Tanto al cortar y restaurar la conexión como al simular un fallo de teselas, se comprobó que el atlas conservaba el progreso. El reintento volvió a mostrar el estado de carga. TypeScript y las 13 pruebas de Jest, incluidas las de validación del estilo, pasaron.

## Motor de niebla

Durante un viaje se guardan huellas geodésicas de **40 m** de radio. El mapa las fusiona y difumina por dentro del contorno. H3 13 contabiliza las celdas completas dentro de la huella. Las celdas históricas de resolución 11 conservan su superficie, fechas y visitas. El radio y los umbrales GPS están en `src/exploration/config.ts`. Mover el mapa, cambiar el zoom o centrarlo solo actualiza la cámara.

El motor descarta ubicaciones simuladas por el proveedor nativo, muestras antiguas, duplicados, saltos imposibles y precisiones peores de 22 m. Usa un anclaje de movimiento independiente para filtrar el ruido estacionario. Une hasta 150 m con precisión suficiente y señal continua. Tras un túnel o un corte, empieza otra huella en la posición recuperada.

SQLite guarda las huellas de los viajes y la superficie de cada celda junto con sus fechas y visitas. Las celdas históricas conservan su progreso. La migración introduce un corte al continuar un viaje que estaba abierto. **Ajustes → Borrar progreso de exploración** elimina celdas, rutas y huellas con confirmación.

Un índice espacial permite consultar la zona visible y reutilizar una caché de teselas. El fundido de 680 ms actúa sobre la diferencia entre la huella nueva y la ya abierta. La geometría se corta en el antimeridiano. El atlas Web Mercator muestra hasta ±85,051° de latitud. [Geometría, persistencia y resultados](docs/MOTOR-DE-EXPLORACION.md)

### Simulación de desarrollo

En una development build, activa **Ajustes → Simulación de desarrollo** y elige una ruta. Vuelve a **Explorar** y pulsa **Reproducir ruta**. El simulador usa `terra-uncovered-simulation.db`. Puedes reiniciar solo esta base desde **Borrar progreso simulado**. La compilación de producción omite el selector.

Las pruebas Jest cubren, entre otros casos, la migración, la reapertura de SQLite, los filtros GPS, el antimeridiano y una región con miles de celdas.

## Seguimiento con la pantalla bloqueada

| Modo | Distancia mínima | Intervalo mínimo solicitado en Android | Pantalla bloqueada |
| --- | --- | --- | --- |
| Máxima precisión | 5 m | 1,5 s | El registro se interrumpe. Al volver se abre un tramo nuevo. |
| Equilibrado | 8 m | 2,5 s | Puede registrar mientras el sistema entrega ubicaciones. |
| Ahorro de batería | 14 m | 3,5 s | Puede agrupar muestras. Se reduce la frecuencia de escritura y pueden omitirse giros cortos. |
| Seguimiento pausado | — | — | El registro se detiene. El viaje sigue abierto y se puede reanudar en otro modo. |

Los intervalos son valores solicitados al sistema. Máxima precisión ajusta el intervalo y la distancia según el movimiento. iOS aplica el filtro de distancia de Core Location. Ahorro de batería solicita entregas agrupadas durante unos 12 s cuando el sistema lo admite. El motor solo acepta posiciones con hasta 30 m de error y limita la interpolación a 150 m. [Perfiles GPS y mediciones](docs/OPTIMIZACION.md)

La tarea de Expo Task Manager se define en `index.js` mediante el módulo `src/location/backgroundTask.ts`. Android usa un servicio de ubicación en primer plano con notificación e iOS declara `location` en `UIBackgroundModes`. La ubicación precisa se solicita al iniciar un viaje o centrar el mapa. El permiso «Permitir siempre» se solicita al iniciar o reanudar un viaje que lo requiere. Si iOS solo concede acceso una vez, cambia el permiso desde Ajustes o selecciona el modo activo. [Expo Location 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Expo Task Manager 58](https://docs.expo.dev/versions/v58.0.0/sdk/task-manager/)

Cada entrega GPS válida guarda localmente los puntos, celdas, estadísticas y logros en una transacción. La migración conserva viajes y celdas existentes. Los trayectos anteriores no tenían historial de puntos completo. Los nuevos puntos tienen un número de tramo para distinguir pausas y pérdidas de señal. Al volver a abrir la app se recuperan el viaje y el progreso, y se intenta retomar un viaje en segundo plano si sigue abierto y conserva los permisos. El cierre forzado y las restricciones del sistema pueden detener la captura hasta que se abra de nuevo. La app avisa si el GPS está desactivado o deja de recibir muestras.

Si el dispositivo proporciona ubicaciones, el GPS y SQLite funcionan sin Internet. En ese caso se muestra el atlas mundial incluido. Cuando vuelve la red, se solicitan las teselas de la vista actual y aparecen los detalles disponibles de las zonas registradas. Los proveedores de cartografía pueden recibir peticiones de las áreas visibles. La app guarda el historial de rutas en el dispositivo, sin backend propio ni rastreadores publicitarios.

Para poner a prueba el registro nativo en un emulador Android, usa el GPS del dispositivo virtual. El simulador dentro de la app sigue siendo una herramienta para comprobar la niebla y conserva sus datos en una base separada. Para verificar cortes y desbloqueo en un teléfono, usa una development build con Metro accesible o una compilación con el bundle incluido. El teléfono debe poder obtener una posición GPS con el modo avión habilitado.

### Copia local y borrado

En **Perfil y ajustes → Datos y mapas → Exportar copia cifrada**, guarda primero la clave de recuperación y luego el archivo `.terra`. **Importar progreso** acepta la copia cifrada y también las antiguas copias SQLite compatibles. Valida el archivo y pide confirmación antes de sustituir los datos. [Trasladar el progreso de Android a iPhone](docs/IOS.md)

**Borrar todos los datos personales** requiere confirmación, detiene el viaje y elimina celdas, sesiones, rutas, estadísticas, logros, marcadores, preferencias y copias temporales. Las copias exportadas a otras carpetas permanecen bajo el control del usuario. Android desactiva la copia automática de los datos de la app. La exportación y el cambio de configuración nativa requieren recompilar la development build.

### Verificación inicial del seguimiento

En el emulador Android 16 se comprobó el permiso preciso seguido del permiso de segundo plano y el arranque del servicio de ubicación. La prueba con la pantalla apagada, modo avión y wifi deshabilitada añadió tres puntos y pasó de 14.742 a 29.484 m². Al recuperar Internet apareció el detalle cartográfico de la misma zona. Una compilación con Hermes incluido arrancó sin Metro y, en ahorro de batería, pasó de 88.451 a 103.192 m² con la pantalla apagada y sin red.

Se comprobaron la pausa, la recuperación de viajes, el aviso al desactivar el GPS, el borrado durante una sesión y la integridad de la copia SQLite exportada. Pasaron 25 pruebas Jest y la comprobación de TypeScript. En iOS se verificaron el bundle Hermes y la configuración de permisos y ubicación en segundo plano. El entorno de prueba solo tenía un emulador Android disponible.

## Progreso, diario y marcadores

- **Datos** muestra la suma de la superficie geográfica de las celdas únicas, los kilómetros registrados, el récord diario, el tiempo confirmado entre posiciones GPS, los días de exploración y los países y ciudades identificados. Los filtros de día, semana, mes y año suman las celdas descubiertas por primera vez durante esos períodos. Usa los botones anterior y siguiente para consultar otros períodos. El registro usa la fecha local del dispositivo y las semanas empiezan el lunes.
- **Logros** incluye 52 hitos en diez categorías. El nivel avanza desde Principiante hasta Explorador legendario con 1 XP por cada 1.000 m² únicos. Repetir una ruta puede sumar distancia, mientras que el XP depende exclusivamente de la superficie nueva.
- **Pasaporte del mundo** muestra países, regiones y ciudades confirmados por GPS, fecha del primer descubrimiento, cobertura aproximada e historial por día y expedición. Se accede desde el panel del mapa o desde Estadísticas.
- **Mapa histórico** muestra las zonas descubiertas hasta el final del día, semana, mes o año elegido, o todo lo registrado. Las celdas antiguas sin fecha aparecen únicamente en Todo el historial.
- **Diario** permite filtrar por fecha de inicio y por países donde se registraron posiciones, editar nombres y notas, añadir hasta cuatro fotos de la galería y exportar el recorrido en GPX o GeoJSON. Al finalizar un viaje aparece un resumen. El borrado de una expedición retira la ruta, las notas y las fotos del diario y conserva el territorio, las estadísticas acumuladas y los sellos. Los tramos guardan los cortes por pausa y pérdida de señal.
- **Marcadores** se abre con el icono lateral del mapa. Puedes guardar el centro o mantener pulsado otro punto. Elige entre siete categorías, busca por nombre, edita, elimina o usa **Ver en el mapa** para centrar un lugar.
- **Lugares por descubrir** se abre desde el panel desplegable del mapa o al tocar un sello. Incluye fichas, objetivos cercanos y visitas confirmadas durante expediciones. Las fichas muestran cuándo el lugar solo sirve como referencia.
- **Desafíos opcionales** ofrece una propuesta diaria, semanal y mensual. Puedes activarla, cambiarla por una meta de distancia, territorio nuevo o expediciones completadas, y quitarla. Su avance se calcula en SQLite.
- **Compartir imagen del mapa** genera un PNG a partir de la cartografía local de Natural Earth. **Solo países visitados** conserva una vista mundial fija con los países resaltados. **Zona visible con detalle** usa la cámara y la máscara de exploración, cuya forma puede revelar lugares precisos. Ambas opciones omiten los marcadores y la ubicación actual. Los archivos de ruta contienen coordenadas GPS. [MapLibre Static Map Manager](https://maplibre.org/maplibre-react-native/docs/modules/static-map-manager/) · [Expo ImagePicker 58](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/)

Las visitas se identifican desde posiciones GPS en polígonos locales, fuera del renderizado del mapa. Los países usan los polígonos Admin 0 a escala 1:50m, agrupados por soberanía según Natural Earth. Las ciudades se cuentan de forma conservadora cuando el punto cae en un área urbana que contiene un único centro candidato y queda a no más de 5 km de ese centro. El conjunto empaquetado reúne 1.231 coincidencias y la cobertura de ciudades es parcial. `scripts/build-atlas-places.cjs` reproduce el recurso a partir de `ne_50m_admin_0_countries`, `ne_50m_urban_areas` y `ne_10m_populated_places` de la versión 5.1.2. [Natural Earth 5.1.2](https://github.com/nvkelso/natural-earth-vector/releases/tag/v5.1.2) · [Datos de dominio público](https://www.naturalearthdata.com/about/terms-of-use/)

Las regiones usan Natural Earth Admin 1 a escala 1:10m con 4.589 geometrías simplificadas. Los solapes ambiguos quedan sin asignar. Se contabiliza el área real de las celdas según la posición de su centro. El porcentaje de un país o región es aproximado. Se omite en ciudades, porque la mancha urbana identificada tiene alcance parcial. La migración recupera visitas a partir de las coordenadas y fechas que ya existían. [Natural Earth Admin 1](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/)

### Pruebas del pasaporte y del diario

Pasaron 73 pruebas Jest, TypeScript y ESLint. Las pruebas SQLite comprueban el corte por fecha de la niebla, la repetición sin XP adicional, el registro de dos países sin conectar un salto de GPS y el borrado de una expedición conservando el progreso. También cubren la lectura del estado recién guardado aunque un lector anterior mantenga abierta su consulta.

En Android 16 se actualizó la instalación de laboratorio y se recuperaron sus 654,27 km². Se abrieron el pasaporte y el filtro histórico, y se registró y finalizó una expedición para comprobar su resumen. Se guardó una foto desde el selector del sistema y se abrieron los paneles de compartición de GPX, GeoJSON y PNG. Se inspeccionaron los archivos generados en el dispositivo. La prueba de Android usó ubicaciones inyectadas en el emulador. Las capturas se guardan en `dist/capturas-pasaporte/`. En iOS se generó el bundle Hermes. La ejecución en iPhone y las pruebas con GPS físico quedan pendientes.

El ensayo de consulta y geometría de niebla en Windows usó 1.000, 10.000 y 100.000 celdas. Con 100.000 celdas, la mediana de siete ejecuciones fue 934 ms para la vista de ciudad y 196,2 ms para la de calle. Son tiempos del cálculo en Windows. La fluidez y el consumo en un teléfono quedan por medir.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `app/` | Entrada y rutas de Expo Router |
| `src/screens/`, `src/components/` | Pantallas, tema y controles |
| `src/maps/` | MapLibre, consulta por vista y geometría de niebla |
| `src/location/` | Permisos, GPS y tarea de segundo plano |
| `src/database/` | SQLite, viajes, celdas y preferencias |
| `src/exploration/` | Filtrado y conversión de posiciones a celdas H3 |
| `src/services/` | Estado de la app y reglas de los logros |
| `src/types/`, `src/utils/`, `src/i18n/` | Tipos, utilidades y textos |
| `assets/`, `tests/` | Recursos gráficos y pruebas |

## Decisiones técnicas

- Expo SDK 58.1 fija React Native 0.88.1 y React 19.3.0 con Hermes. MapLibre React Native 11.5.1 requiere la arquitectura nueva y una development build. Las versiones de los módulos Expo se seleccionan con la tabla de dependencias del SDK y se fijan en `package-lock.json`.
- H3 usa la distribución JavaScript para navegador de `h3-js@4.5.0`. Metro y Jest apuntan al mismo archivo, que funciona sin módulos de Node. El motor contabiliza celdas de resolución 13 y conserva la superficie de las celdas históricas de resolución 11.
- El registro descarta posiciones imprecisas y evita rellenar saltos tras una pérdida de señal. Una transacción guarda celdas únicas y actualiza el viaje. La niebla cubre el dominio Web Mercator, entre ±85,051° de latitud. Los recortes se recalculan con las celdas de la vista, con tratamiento específico para el antimeridiano.
- El registro en primer plano es el modo inicial y solo se activa dentro de un viaje. El seguimiento con la pantalla bloqueada es opcional y la tarea se define en la entrada de la app.

Referencias de compatibilidad y atribución. [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [MapLibre para Expo](https://maplibre.org/maplibre-react-native/docs/setup/expo/) · [H3 JavaScript](https://github.com/uber/h3-js) · [Expo Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [OpenFreeMap](https://openfreemap.org/quick_start/#attribution).

## Recursos gráficos

`assets/welcome.jpg` se generó con la herramienta integrada ImageGen. Se usó este prompt.

> Use case: photorealistic-natural. Asset type: portrait welcome-screen photograph for an original mobile map exploration app named Terra Uncovered. A winding, pale trail curves across dark green grassy ridges into a vast partly concealed valley in early morning fog, reminiscent of the highlands but geographically unspecific. Atmospheric, restrained editorial outdoor photography with true-to-life detail, desaturated slate grey and deep spruce with a hint of warm amber at the sunrise horizon, fine natural grain. Vertical portrait 2:3. Strong trail and layered mountains in the upper half, very dark simple shadowed terrain in lower third for a later UI overlay. Edge to edge photograph, no lettering, symbols, watermark, frame, people, or signs.

`assets/atlas-print-grain.png` aporta el grano de papel al mapa y la niebla. Los paneles emplean `assets/atlas-engraving-paper.jpg`. [Diseño y procedencia de los recursos cartográficos](docs/ATLAS-CARTOGRAFICO.md)

Los iconos de inicio `assets/atlas-icon.png` y `assets/atlas-adaptive.png` usan la rosa de los vientos y los tonos del atlas.
