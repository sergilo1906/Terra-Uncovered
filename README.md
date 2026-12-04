# Terra Uncovered

## Estado actual y primeros pasos

Terra Uncovered es una app nativa de exploración para Android e iOS. El mapa empieza cubierto por niebla. Cuando el seguimiento está activo, el GPS descubre terreno en un radio físico de 40 m. SQLite guarda el progreso. La app incluye estadísticas, pasaporte, mapa histórico, diario, marcadores, desafíos opcionales y 52 logros en español e inglés.

[Instalación en Android](docs/INSTALAR_ANDROID.md) · [Instalación en iPhone desde Windows](docs/INSTALAR_IPHONE_WINDOWS.md) · [Prueba personal de la beta 1.0.2](docs/BETA_PRIVADA.md)

La fase 21 deja un APK para la prueba personal, las instrucciones de iOS y el plan de evaluación. La beta externa queda pendiente de las pruebas físicas de GPS, batería y persistencia. [Validación comercial](docs/FASE_21_VALIDACION_COMERCIAL.md) · [Compilaciones y verificación de la fase 19](docs/FASE_19_ANDROID_IOS.md)

La fase 22 revisa la arquitectura, la coherencia del producto y el rendimiento de SQLite. [Informe de arquitectura y optimización](docs/FASE_22_ARQUITECTURA_Y_OPTIMIZACION.md) · [Plan maestro](docs/PLAN_MAESTRO_100_BLOQUES.md)

La fase 28 amplía el directorio mundial, la búsqueda local y las recomendaciones de exploración. El informe enlaza los resultados, la compilación Android y las limitaciones de cada bloque. [Descubrir, territorios y lugares](docs/FASE_28_DESCUBRIR_TERRITORIOS_Y_LUGARES.md)

La fase 29 revisa los sellos, las estadísticas y las metas del pasaporte. Conserva los 52 logros y los diez rangos. [Verificación de fase 29](docs/FASE_29_PASAPORTE_Y_GAMIFICACION.md) · [Sistema de gamificación](docs/SISTEMA_DE_GAMIFICACION.md)

El registro GPS funciona sin conexión. El atlas incluye una vista mundial local de Natural Earth. OpenFreeMap y Mapzen suministran las teselas de detalle y relieve cuando hay conexión. La app funciona sin cuenta, claves de API ni backend propio. Las coordenadas del viaje y el historial se guardan en el dispositivo. Los proveedores reciben las solicitudes de las teselas que se visualizan.

La exploración automática se activa voluntariamente desde la bienvenida o Ajustes. Android e iOS deciden cuándo pueden entregar ubicaciones, incluso con la pantalla bloqueada. Finalizar una expedición la archiva y mantiene la autorización para detectar el próximo desplazamiento. El terreno recorrido, la superficie revelada por premios y las visitas acreditadas se consultan por separado.

[Instalación, compilación y manual](docs/GUIA.md) · [Arquitectura](docs/ARQUITECTURA.md) · [Guía para entender y modificar el código](docs/GUIA-DEL-CODIGO.md) · [Interfaz y accesibilidad](docs/INTERFAZ.md) · [Auditoría y resultados](docs/AUDITORIA.md)

[Auditoría correctiva y comprobaciones actuales](docs/FASE_16_5_AUDITORIA_CORRECTIVA.md) · [Arquitectura territorial y desbloqueos](docs/ARQUITECTURA-TERRITORIAL.md) · [Pruebas pendientes con teléfonos](docs/PRUEBAS_GPS_DISPOSITIVOS.md)

La interfaz de la fase 17 ofrece **Mapa**, **Explorar**, **Pasaporte** y **Progreso**. Explorar reúne la búsqueda y los objetivos locales. Progreso reúne estadísticas, diario, recompensas y mapa histórico. Ajustes se abre desde la cabecera. [Diseño y verificación de la fase 17](docs/FASE_17_DISENO_UI_UX.md)

Las revisiones actuales documentan el estilo compartido, la bienvenida, las rutas entre fichas y la recuperación ante errores. [Sistema de diseño](docs/SISTEMA_DE_DISENO.md) · [Navegación y experiencia](docs/FASE_27_NAVEGACION_Y_EXPERIENCIA.md)

Documentación histórica del desarrollo · [Fase 12, generador geográfico](docs/FASE_12_GENERADOR_GEOGRAFICO.md) · [Fase 13, capitales y lugares](docs/FASE_13_CAPITALES_Y_LUGARES.md) · [Fase 14, desbloqueo](docs/FASE_14_MOTOR_DESBLOQUEO.md) · [Fase 15, GPS automático](docs/FASE_15_GPS_AUTOMATICO.md) · [Fase 16, atlas y niebla](docs/FASE_16_MAPA_Y_NIEBLA.md) · [Fase 18, uso sin conexión y persistencia](docs/FASE_18_OFFLINE_Y_PERSISTENCIA.md)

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

Desde Windows, el perfil `preview` de EAS permite generar una app independiente para un iPhone registrado en tu equipo de Apple Developer. En macOS con Xcode compatible, puedes usar `npm ci` y `npm run ios` para una development build local en el simulador. [Instalación en iPhone desde Windows](docs/INSTALAR_IPHONE_WINDOWS.md) · [Detalles técnicos de iOS y transferencia](docs/IOS.md)

## Probar el flujo de exploración

1. Abre la bienvenida y entra al mapa. Debe mostrarse la niebla gris con cero celdas descubiertas.
2. En un teléfono, pulsa **Iniciar viaje**, concede ubicación precisa y camina. Para ensayar el recorrido en un emulador, usa la simulación de desarrollo descrita más abajo.
3. Al recibir una posición válida, el mapa se centra en el primer punto del viaje y muestra las zonas descubiertas. El botón de objetivo vuelve a centrarlo en la última posición registrada.
4. Finaliza el viaje. Comprueba el total de celdas, distancia y superficie, cambia el nombre en el diario y reabre la app para comprobar el guardado.
5. Activa **Exploración automática** desde el panel del mapa o en ajustes. Concede la ubicación precisa y, para registrar con la pantalla bloqueada, el permiso de segundo plano. Tras finalizar una expedición, el registro automático queda en espera de movimiento. Usa **Pausar seguimiento** para detenerlo y **Reactivar exploración** para reanudarlo.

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
- Pulsa el objetivo rojo para centrar el GPS. Si hace falta, la app pide permiso y obtiene una posición puntual. Centrar la cámara por sí solo carece de efecto sobre el descubrimiento.
- El botón de las esquinas activa o cierra la pantalla completa. En Android también puedes salir de ese modo con el botón Atrás.
- La vista mundial incluida viene de Natural Earth 1:110m. En **Ajustes → Mapas sin conexión** puedes elegir un territorio o el área visible del mapa y descargar detalle cartográfico para un viaje. Sin red, la app usa el mapa guardado si cubre la zona y, en el resto, el atlas mundial. [Natural Earth](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/) · [Funcionamiento offline](docs/FASE_18_OFFLINE_Y_PERSISTENCIA.md)
- Las teselas vectoriales son de [OpenFreeMap y OpenMapTiles](https://openfreemap.org/quick_start/#attribution) con datos de [OpenStreetMap](https://www.openstreetmap.org/copyright). El sombreado usa [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). Las atribuciones y licencias, incluidas las de los proveedores de elevación, son accesibles desde el mapa. [Fuentes y atribución de elevación](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)

Los puntos discretos indican descubrimientos confirmados a escala mundial y nacional. A escala regional también pueden aparecer tramos guardados. Al acercarte se abre la huella detallada bajo la niebla. Los premios territoriales se muestran en sepia. El [informe de la fase 16.5](docs/FASE_16_5_AUDITORIA_CORRECTIVA.md) reúne las comprobaciones de la versión actual.

### Desbloqueos y catálogos

- **Aventurero** acredita visitas a lugares emblemáticos. **Explorador** combina la visita a la capital o ciudad de referencia con kilómetros nuevos. **Viajero** acredita una distancia mayor. Cada método disponible puede completar el objetivo por sí mismo. Los países cuentan las zonas completadas mediante objetivos propios y, según la regla, su capital. El mapa distingue premios, presencia, lugares visitados y huella GPS. [Reglas y división territorial](docs/ARQUITECTURA-TERRITORIAL.md)
- La app incluye el índice geográfico mundial y catálogos detallados para Irlanda y España. Si falta un paquete de otro país, guarda las evidencias para clasificarlas después. En **Ajustes → Catálogos territoriales** puedes descargarlo por nombre, consultar y cancelar encargos, o permitir la descarga automática por Wi-Fi o datos móviles. La opción automática viene desactivada. GitHub recibe la petición del paquete público, su código de país y los metadatos de conexión. La app comprueba el tamaño, SHA-256 y SQLite y revisa solo las evidencias que corresponden al país instalado. [Privacidad y conexiones](docs/SEGURIDAD-Y-PRIVACIDAD.md)

## Motor de niebla

Durante un viaje se guardan huellas geodésicas de **40 m** de radio. El mapa las fusiona y difumina por dentro del contorno. H3 13 contabiliza las celdas completas dentro de la huella. Las celdas históricas de resolución 11 conservan su superficie, fechas y visitas. El radio y los umbrales GPS están en `src/exploration/config.ts`. Mover el mapa, cambiar el zoom o centrarlo solo actualiza la cámara.

El motor descarta duplicados, saltos imposibles, ubicaciones marcadas como simuladas por el proveedor y precisiones peores de 22 m. Filtra lecturas antiguas y conserva los antecedentes de un lote reciente cuando son coherentes. Une hasta 150 m con señal continua, o hasta 350 m en desplazamiento terrestre rápido debidamente acreditado. Tras un túnel o un corte, empieza otra huella en la posición recuperada.

SQLite guarda las huellas de los viajes y la superficie de cada celda junto con sus fechas y visitas. Las celdas históricas conservan su progreso. La migración introduce un corte al continuar un viaje que estaba abierto. **Ajustes → Borrar progreso de exploración** elimina celdas, rutas y huellas con confirmación.

Un índice espacial permite consultar la zona visible y reutilizar una caché de teselas. El fundido de 680 ms actúa sobre la diferencia entre la huella nueva y la ya abierta. La geometría se corta en el antimeridiano. El atlas Web Mercator muestra hasta ±85,051° de latitud. [Geometría, persistencia y resultados](docs/MOTOR-DE-EXPLORACION.md)

### Simulación de desarrollo

En una development build, activa **Ajustes → Exploración → Simulación de desarrollo** y elige una ruta. Vuelve a **Mapa** y pulsa **Reproducir ruta**. El simulador usa `terra-uncovered-simulation.db`. Puedes reiniciar solo esta base desde **Borrar progreso simulado**. La compilación de producción omite el selector.

Las pruebas Jest cubren, entre otros casos, la migración, la reapertura de SQLite, los filtros GPS, el antimeridiano y una región con miles de celdas.

## Seguimiento con la pantalla bloqueada

El perfil de seguimiento define si se registra en primer plano o se solicita acceso en segundo plano. El nivel de energía ajusta el intervalo y la distancia según el movimiento. En reposo, la app solicita intervalos de 12, 16 o 20 segundos según el nivel. Android e iOS deciden cuándo entregan cada ubicación. **Pausar** detiene la captura y permite reanudarla sin cerrar la expedición. [Perfiles GPS y mediciones](docs/OPTIMIZACION.md)

La tarea de Expo Task Manager se define en `index.js` mediante el módulo `src/location/backgroundTask.ts`. Android usa un servicio de ubicación en primer plano con notificación e iOS declara `location` en `UIBackgroundModes`. La ubicación precisa se solicita al iniciar un viaje o centrar el mapa. El permiso «Permitir siempre» se solicita al iniciar o reanudar un viaje que lo requiere. Si iOS solo concede acceso una vez, cambia el permiso desde Ajustes o selecciona el modo activo. [Expo Location 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Expo Task Manager 58](https://docs.expo.dev/versions/v58.0.0/sdk/task-manager/)

La tarea nativa registra aunque el mapa esté cerrado y encola las muestras localmente. SQLite guarda los puntos, celdas y estadísticas confirmados con transacciones. Las pausas y pérdidas de señal quedan como cortes en el trayecto. Al volver a abrir la app se recupera el progreso y se intenta retomar la captura que corresponda si hay permisos. El cierre forzado y las restricciones del sistema pueden detenerla hasta que se abra de nuevo.

Si el dispositivo proporciona ubicaciones, el GPS y SQLite funcionan sin Internet. Los mapas guardados incluyen calles, edificios, vegetación y agua. Los nombres locales y el relieve de detalle necesitan conexión. Cuando vuelve la red, los proveedores de cartografía pueden recibir peticiones de las áreas visibles. La app guarda el historial de rutas en el dispositivo, sin backend propio ni rastreadores publicitarios.

Para poner a prueba el registro nativo en un emulador Android, usa el GPS del dispositivo virtual. El simulador dentro de la app sigue siendo una herramienta para comprobar la niebla y conserva sus datos en una base separada. Para verificar cortes y desbloqueo en un teléfono, usa una development build con Metro accesible o una compilación con el bundle incluido. El teléfono debe poder obtener una posición GPS con el modo avión habilitado.

### Copias locales, almacenamiento y borrado

En **Ajustes → Copias de seguridad → Exportar copia cifrada**, guarda la clave de recuperación y luego el archivo `.terra` en un lugar que puedas abrir desde otro teléfono. **Importar progreso** valida el archivo, muestra su contenido y pide confirmación antes de sustituir los datos. El GPS queda pausado. Puedes activar una copia semanal o mensual cifrada que se genera cuando vuelves a abrir la app. Para recuperarla en otro teléfono, exporta el archivo y conserva su clave por separado. [Trasladar el progreso de Android a iPhone](docs/IOS.md)

En **Ajustes → Datos y almacenamiento** puedes consultar la base de progreso, el espacio de las fotos, los catálogos, los mapas descargados y la caché. Puedes liberar caché y eliminar mapas descargados sin borrar las expediciones ni el terreno descubierto. [Persistencia y pruebas de la fase 18](docs/FASE_18_OFFLINE_Y_PERSISTENCIA.md)

**Borrar todos los datos personales** requiere confirmación, detiene el viaje y elimina celdas, sesiones, rutas, estadísticas, logros, marcadores, preferencias y copias temporales. Las copias exportadas a otras carpetas permanecen bajo el control del usuario. Android desactiva la copia automática de los datos de la app. La exportación y el cambio de configuración nativa requieren recompilar la development build.

### Comprobaciones históricas del seguimiento

En el emulador Android 16 se comprobó el permiso preciso seguido del permiso de segundo plano y el arranque del servicio de ubicación. La prueba con la pantalla apagada, modo avión y wifi deshabilitada añadió tres puntos y pasó de 14.742 a 29.484 m². Al recuperar Internet apareció el detalle cartográfico de la misma zona. Una compilación con Hermes incluido arrancó sin Metro y, en ahorro de batería, pasó de 88.451 a 103.192 m² con la pantalla apagada y sin red.

Se comprobaron la pausa, la recuperación de viajes, el aviso al desactivar el GPS, el borrado durante una sesión y la integridad de la copia SQLite exportada. Pasaron 25 pruebas Jest y la comprobación de TypeScript. En iOS se verificaron el bundle Hermes y la configuración de permisos y ubicación en segundo plano. El entorno de prueba solo tenía un emulador Android disponible.

## Progreso, diario y marcadores

- **Progreso** muestra el terreno recorrido y la distancia registrada junto a la distancia nueva. Los filtros de día, semana, mes, año y todo el historial leen las fechas guardadas. El área revelada por objetivos se estima aparte a partir de la unión de contornos. Usa los botones anterior y siguiente para consultar otros períodos. El registro usa la fecha local del dispositivo y las semanas empiezan el lunes.
- **Logros** incluye 52 hitos en diez categorías. El nivel avanza desde Principiante hasta Explorador legendario con 1 XP por cada 1.000 m² únicos. Repetir una ruta puede sumar distancia, mientras que el XP depende exclusivamente de la superficie nueva.
- **Pasaporte** muestra por separado visitas, desbloqueos por objetivos, capitales y lugares. Reúne fechas, sellos ordenables e historial de visitas. Las colecciones opcionales reutilizan los catálogos existentes.
- **Mapa histórico** muestra las zonas descubiertas hasta el final del día, semana, mes o año elegido, o todo lo registrado. Las celdas antiguas sin fecha aparecen únicamente en Todo el historial.
- **Diario** permite filtrar por fecha de inicio y por países donde se registraron posiciones, editar nombres y notas, añadir hasta cuatro fotos de la galería y exportar el recorrido en GPX o GeoJSON. Al finalizar un viaje aparece un resumen. El borrado de una expedición retira la ruta, las notas y las fotos del diario y conserva el territorio, las estadísticas acumuladas y los sellos. Los tramos guardan los cortes por pausa y pérdida de señal.
- **Marcadores** se abre en **Mapa → Vistas y filtros**. Puedes guardar el centro o mantener pulsado otro punto. Elige entre siete categorías, busca por nombre en **Explorar**, edita, elimina o usa **Ver en el mapa** para centrar un lugar.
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
- El registro requiere autorización y admite expediciones manuales o automáticas. El seguimiento con la pantalla bloqueada depende de los permisos y de la entrega de ubicaciones del sistema. La tarea se define en la entrada de la app.

Referencias de compatibilidad y atribución. [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [MapLibre para Expo](https://maplibre.org/maplibre-react-native/docs/setup/expo/) · [H3 JavaScript](https://github.com/uber/h3-js) · [Expo Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [OpenFreeMap](https://openfreemap.org/quick_start/#attribution).

## Recursos gráficos

`assets/atlas-welcome-world.png` usa los contornos de Natural Earth ya incluidos. `assets/atlas-welcome-engraving.png` es una ilustración original de bienvenida creada con ImageGen. El informe de la fase 17 conserva el prompt. [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)

`assets/atlas-print-grain.png` aporta el grano de papel al mapa y la niebla. Los paneles emplean `assets/atlas-engraving-paper.jpg`. [Diseño y procedencia de los recursos cartográficos](docs/ATLAS-CARTOGRAFICO.md)

Los iconos de inicio `assets/atlas-icon.png` y `assets/atlas-adaptive.png` usan la rosa de los vientos y los tonos del atlas.
