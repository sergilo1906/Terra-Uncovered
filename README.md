# Terra Uncovered

Terra Uncovered es una app de exploración para Android e iOS. El mapa empieza cubierto por niebla gris. Al iniciar un viaje, cada posición GPS fiable puede destapar celdas H3 en un radio de 10 km y guardar el progreso en SQLite. Incluye mapa, estadísticas, diario, marcadores, objetivos personales, 36 logros y ajustes en español e inglés.

El registro GPS funciona sin conexión. El atlas incluye una vista mundial local de Natural Earth. OpenFreeMap y Mapzen suministran las teselas de detalle y relieve cuando hay conexión. La app funciona sin cuenta, claves de API ni backend propio. Las coordenadas del viaje y el historial se guardan en el dispositivo. Los proveedores reciben las solicitudes de las teselas que se visualizan.

[Instalación, compilación y manual](docs/GUIA.md) · [Arquitectura y código](docs/ARQUITECTURA.md) · [Auditoría y resultados](docs/AUDITORIA.md)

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

En macOS con Xcode 26.4 o posterior, ejecuta `npm ci` y `npm run ios` para generar e instalar una development build en el simulador. Para probar en un iPhone físico, configúralo como destino en Xcode y usa la firma de desarrollo de Apple. Windows permite editar el proyecto y generar el bundle JavaScript de iOS. La compilación y el simulador nativos requieren macOS.

## Probar el flujo de exploración

1. Abre la bienvenida y entra al mapa. Debe mostrarse la niebla gris con cero celdas descubiertas.
2. En un teléfono, pulsa **Iniciar viaje**, concede ubicación precisa y camina. Para ensayar el recorrido en un emulador, usa la simulación de desarrollo descrita más abajo.
3. Al recibir una posición válida, el mapa se centra en el primer punto del viaje y muestra las zonas descubiertas. El botón de objetivo vuelve a centrarlo en la última posición registrada.
4. Finaliza el viaje. Comprueba el total de celdas, distancia y superficie, cambia el nombre en el diario y reabre la app para comprobar el guardado.
5. En **Ajustes → Ubicación**, selecciona **Exploración en segundo plano** o **Ahorro de batería**. Inicia un viaje, concede el permiso adicional y bloquea la pantalla durante el recorrido. Desbloquea para comprobar el avance y pulsa **Pausar seguimiento** o **Finalizar viaje**.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --runInBand
npx.cmd expo install --check
npx.cmd expo-doctor
```

## Verificación de las primeras fases

Las pruebas descritas en esta sección y en las notas históricas del atlas, GPS y gamificación se hicieron con el radio anterior de 40 m. La auditoría recoge los resultados de la versión actual.

- Se compiló la development build y se abrió en un emulador Android 16, API 36. Un recorrido simulado mostró el mapa base bajo la niebla y descubrió celdas H3 en Hermes. Un segundo recorrido aumentó las celdas descubiertas con la pantalla apagada.
- Se comprobaron el resumen de distancia y superficie, la edición del diario, el primer logro, el cambio al español y el guardado al cerrar y volver a abrir la app.
- TypeScript, las ocho pruebas Jest y las 20 comprobaciones de Expo Doctor 1.21.8 para las versiones fijadas pasaron.
- Metro generó bytecode Hermes para Android e iOS. La introspección de Expo confirmó los permisos de iOS y el modo de ubicación en segundo plano. La prueba nativa en iOS requiere macOS con Xcode.

## Atlas

El estilo personalizado vive en `src/maps/atlasStyle.ts`. Las capas de detalle dibujan vegetación, agua, relieve, edificios, vías y nombres. La niebla se sitúa sobre esas capas. Las costas, fronteras y unos pocos nombres de país quedan legibles sobre la niebla. El motor H3 recorta la textura en las celdas que ya se han visitado.

- Desliza para desplazar el mapa, pellizca para cambiar el zoom y gira con dos dedos. La brújula indica el ángulo del mapa y, al pulsarla, vuelve al norte. La barra de escala se ajusta al zoom y a la latitud.
- Pulsa el objetivo rojo para centrar el GPS. Si hace falta, la app pide permiso y obtiene una posición puntual; los descubrimientos se registran durante un viaje.
- El botón de las esquinas activa o cierra la pantalla completa. En Android también puedes salir de ese modo con el botón Atrás.
- La vista mundial incluida viene de [Natural Earth 1:110m](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/). Los avisos distinguen la pérdida de red de un error de cartografía. Al recuperarse la conexión se restaura el atlas de detalle.
- Las teselas vectoriales son de [OpenFreeMap y OpenMapTiles](https://openfreemap.org/quick_start/#attribution) con datos de [OpenStreetMap](https://www.openstreetmap.org/copyright). El sombreado usa [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). Las atribuciones y licencias, incluidas las de los proveedores de elevación, son accesibles desde el mapa. [Fuentes y atribución de elevación](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)

Esta versión incorpora `expo-network` y nuevos recursos de inicio. Recompila la development build al actualizar una instalación de la primera fase.

En el emulador Android 16 se verificaron los botones de zoom, el pellizco, el desplazamiento, la rotación, la brújula, la escala métrica y la pantalla completa. El centrado GPS pasó de la vista mundial a la escala de calle sin sumar superficie. Un viaje simulado reveló el mapa de detalle y el marcador. Tanto al cortar y restaurar la conexión como al simular un fallo de teselas, se comprobó que el atlas conservaba el progreso. El reintento volvió a mostrar el estado de carga. TypeScript y las 13 pruebas de Jest, incluidas las de validación del estilo, pasaron.

## Motor de niebla

Un viaje iniciado con permiso de ubicación registra celdas H3 de resolución 11 alrededor de cada posición GPS válida, en un disco geodésico de **10 km** de radio. Se guardan celdas completas. El borde sigue la cuadrícula y la primera posición puede revelar algo más de 314 km². El radio, la resolución y los umbrales GPS están en `src/exploration/config.ts`. Mover el mapa, cambiar el zoom o centrarlo solo actualiza la cámara.

El motor descarta muestras con precisión peor de 30 m, marcas de tiempo duplicadas o atrasadas y saltos superiores a 65 m/s en secuencias continuas. Mantiene un anclaje de movimiento separado de la última muestra para que el ruido estacionario no abra celdas y los pasos cortos puedan acumularse. Une trayectos de hasta 150 m cuando el intervalo entre posiciones es de hasta 20 s, o 35 s en modo ahorro. Con un radio de 10 km, los discos de los extremos se solapan a lo largo del tramo. Tras una pérdida de señal vuelve a abrir un disco alrededor de la nueva posición.

SQLite guarda el identificador H3, la superficie, la primera fecha, la última fecha y el número de entradas a cada celda. Las muestras que permanecen dentro de la misma huella actualizan la última visita sin sumar entradas. La migración conserva las celdas anteriores y asigna un mínimo de una visita. La fecha original de descubrimiento queda como desconocida para esas celdas. Su fecha de última visita se registra cuando se vuelve a pasar por ellas. **Ajustes → Borrar progreso de exploración** permite borrar celdas y viajes con confirmación.

El renderizador compone una máscara inversa por teselas. Un índice de prefijos espaciales permite leer únicamente las zonas próximas a la cámara y una caché acotada reutiliza las máscaras. Las teselas densas se subdividen. Cuando el presupuesto de la vista mundial se agota, se muestran muestras conservadoras de las celdas registradas y el detalle aumenta al acercarse. El fundido de 620 ms actúa solo sobre las nuevas aperturas. La geometría se corta en el antimeridiano. H3 admite fijaciones polares y el atlas Web Mercator muestra hasta ±85,051°.

### Simulación de desarrollo

En una development build, abre **Ajustes → Simulación de desarrollo**, vuelve a **Explorar** y pulsa **Reproducir ruta**. La ruta ficticia empieza en Las Palmas y usa `terra-uncovered-simulation.db`. Para repetir el descubrimiento desde cero, usa **Borrar progreso simulado**. El modo se abre desactivado al iniciar la aplicación y queda fuera de la interfaz de producción.

En Android 16 se comprobó que el mapa permanece cubierto al moverlo y cambiar el zoom con el progreso a cero. Durante la simulación, solo el entorno de la ruta mostró el mapa de detalle con un fundido. Los 61.426 m² simulados persistieron tras reiniciar la app y recargar el atlas al cambiar de idioma. Cancelar el borrado conservó el recorrido y confirmar volvió a cubrirlo. El progreso real permaneció a cero.

Las pruebas Jest cubren, entre otros casos, la migración, la reapertura de SQLite, los filtros GPS, el antimeridiano y una región con miles de celdas.

## Seguimiento con la pantalla bloqueada

| Modo | Distancia mínima | Intervalo mínimo solicitado en Android | Pantalla bloqueada |
| --- | --- | --- | --- |
| Exploración activa | 8 m | 2 s | El registro se interrumpe. Al volver se abre un tramo nuevo. |
| Exploración en segundo plano | 12 m | 4 s | Puede registrar mientras el sistema entrega ubicaciones. |
| Ahorro de batería | 25 m | 10 s | Puede agrupar muestras. Se reduce la frecuencia de escritura y pueden omitirse giros cortos. |
| Seguimiento pausado | — | — | El registro se detiene. El viaje sigue abierto y se puede reanudar en otro modo. |

Los intervalos son parámetros solicitados al sistema. En iOS se usa el filtro de distancia de Core Location. Ahorro de batería solicita además entregas agrupadas de 45 m y 15 s cuando el dispositivo admite diferirlas. Mantiene la precisión alta porque el motor solo admite posiciones de hasta 30 m de error. La ventana para conectar muestras coherentes es de 20 s y pasa a 35 s en ese modo. El tope de distancia interpolada sigue siendo 150 m.

La tarea de Expo Task Manager se define en `index.js` mediante el módulo `src/location/backgroundTask.ts`. Android usa un servicio de ubicación en primer plano con notificación e iOS declara `location` en `UIBackgroundModes`. La ubicación precisa se solicita al iniciar un viaje o centrar el mapa. El permiso «Permitir siempre» se solicita al iniciar o reanudar un viaje que lo requiere. Si iOS solo concede acceso una vez, cambia el permiso desde Ajustes o selecciona el modo activo. [Expo Location 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Expo Task Manager 58](https://docs.expo.dev/versions/v58.0.0/sdk/task-manager/)

Cada entrega GPS válida guarda localmente los puntos, celdas, estadísticas y logros en una transacción. La migración conserva viajes y celdas existentes. Los trayectos anteriores no tenían historial de puntos completo. Los nuevos puntos tienen un número de tramo para distinguir pausas y pérdidas de señal. Al volver a abrir la app se recuperan el viaje y el progreso, y se intenta retomar un viaje en segundo plano si sigue abierto y conserva los permisos. El cierre forzado y las restricciones del sistema pueden detener la captura hasta que se abra de nuevo. La app avisa si el GPS está desactivado o deja de recibir muestras.

Si el dispositivo proporciona ubicaciones, el GPS y SQLite funcionan sin Internet. En ese caso se muestra el atlas mundial incluido. Cuando vuelve la red, se solicitan las teselas de la vista actual y aparecen los detalles disponibles de las zonas registradas. Los proveedores de cartografía pueden recibir peticiones de las áreas visibles. La app guarda el historial de rutas en el dispositivo, sin backend propio ni rastreadores publicitarios.

Para poner a prueba el registro nativo en un emulador Android, usa el GPS del dispositivo virtual. El simulador dentro de la app sigue siendo una herramienta para comprobar la niebla y conserva sus datos en una base separada. Para verificar cortes y desbloqueo en un teléfono, usa una development build con Metro accesible o una compilación con el bundle incluido. El teléfono debe poder obtener una posición GPS con el modo avión habilitado.

### Copia local y borrado

En **Ajustes → Datos y mapas → Exportar copia local**, Android permite elegir una carpeta del dispositivo e iOS abre el panel para guardar el archivo en Archivos. Se exporta una instantánea SQLite autocontenida con el progreso, las rutas y las preferencias. Conviene elegir almacenamiento local porque el archivo contiene ubicaciones precisas. [Expo SQLite 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/) · [Expo FileSystem 58](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/)

**Borrar todos los datos personales** requiere confirmación, detiene el viaje y elimina celdas, sesiones, rutas, estadísticas, logros, marcadores, preferencias y copias temporales. Las copias exportadas a otras carpetas permanecen bajo el control del usuario. Android desactiva la copia automática de los datos de la app. La exportación y el cambio de configuración nativa requieren recompilar la development build.

### Verificación del seguimiento

En el emulador Android 16 se comprobó el permiso preciso seguido del permiso de segundo plano y el arranque del servicio de ubicación. La prueba con la pantalla apagada, modo avión y wifi deshabilitada añadió tres puntos y pasó de 14.742 a 29.484 m². Al recuperar Internet apareció el detalle cartográfico de la misma zona. Una compilación con Hermes incluido arrancó sin Metro y, en ahorro de batería, pasó de 88.451 a 103.192 m² con la pantalla apagada y sin red.

Se comprobaron la pausa, la recuperación de viajes, el aviso al desactivar el GPS, el borrado durante una sesión y la integridad de la copia SQLite exportada. Pasaron 25 pruebas Jest y la comprobación de TypeScript. En iOS se verificaron el bundle Hermes y la configuración de permisos y ubicación en segundo plano. El entorno de prueba solo tenía un emulador Android disponible.

## Progreso, diario y marcadores

- **Datos** muestra la suma de la superficie geográfica de las celdas únicas, los kilómetros registrados, el récord diario, el tiempo confirmado entre posiciones GPS, los días de exploración y los países y ciudades identificados. Los filtros de día, semana, mes y año suman las celdas descubiertas por primera vez durante esos períodos. Usa los botones anterior y siguiente para consultar otros períodos. El registro usa la fecha local del dispositivo y las semanas empiezan el lunes.
- **Logros** incluye 36 hitos acumulativos en seis categorías. El nivel avanza desde Principiante hasta Explorador legendario con 1 XP por cada km² único. La distancia y los objetivos siguen registrando actividad según su métrica. La velocidad y las acciones en pantalla carecen de recompensa y los logros se consultan en su pestaña.
- **Diario** permite abrir cada viaje, consultar la duración de la sesión y el tiempo confirmado, recorrer el mapa de sus puntos registrados y editar el título y las notas. Los tramos guardan los cortes por pausa y pérdida de señal. La migración usa las fechas y puntos antiguos que existen. Los campos históricos sin respaldo quedan parciales o sin valor.
- **Marcadores** se abre con la bandera lateral del mapa. Puedes guardar el centro, o mantener pulsado otro punto para guardarlo directamente. Elige entre siete categorías, filtra el listado y usa **Ver en el mapa** para centrar un lugar. Guardar un marcador representa una anotación personal del mapa.
- **Objetivos personales** permite fijar una meta diaria y otra semanal de distancia o de territorio nuevo. Los objetivos se conservan como preferencias de exploración en SQLite y su avance se calcula para cada período vigente. Puedes editarlos o quitarlos.

Las visitas se identifican desde posiciones GPS en polígonos locales, fuera del renderizado del mapa. Los países usan los polígonos Admin 0 a escala 1:50m, agrupados por soberanía según Natural Earth. Las ciudades se cuentan de forma conservadora cuando el punto cae en un área urbana que contiene un único centro candidato y queda a no más de 5 km de ese centro. El conjunto empaquetado reúne 1.231 coincidencias y la cobertura de ciudades es parcial. `scripts/build-atlas-places.cjs` reproduce el recurso a partir de `ne_50m_admin_0_countries`, `ne_50m_urban_areas` y `ne_10m_populated_places` de la versión 5.1.2. [Natural Earth 5.1.2](https://github.com/nvkelso/natural-earth-vector/releases/tag/v5.1.2) · [Datos de dominio público](https://www.naturalearthdata.com/about/terms-of-use/)

En Android 16 se comprobó un recorrido emulado en Madrid. Registró 0,156 km, 16 celdas, 0,0354 km² y 353 XP. La repetición mantuvo el territorio y la experiencia. Se verificaron los filtros de período y logros, los objetivos de superficie y distancia, el mapa del diario y la persistencia de notas y marcadores tras reiniciar. Pasaron TypeScript, 32 pruebas Jest y la exportación Hermes para Android e iOS.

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
- H3 usa la distribución JavaScript para navegador de `h3-js@4.5.0`. Metro y Jest apuntan al mismo archivo, que funciona sin módulos de Node. El motor usa resolución 11 y calcula la superficie real de cada celda visitada.
- El registro descarta posiciones imprecisas y evita rellenar saltos tras una pérdida de señal. Una transacción guarda celdas únicas y actualiza el viaje. La niebla cubre el dominio Web Mercator, entre ±85,051° de latitud. Los recortes se recalculan con las celdas de la vista, con tratamiento específico para el antimeridiano.
- El registro en primer plano es el modo inicial y solo se activa dentro de un viaje. El seguimiento con la pantalla bloqueada es opcional y la tarea se define en la entrada de la app.

Referencias de compatibilidad y atribución. [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [MapLibre para Expo](https://maplibre.org/maplibre-react-native/docs/setup/expo/) · [H3 JavaScript](https://github.com/uber/h3-js) · [Expo Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [OpenFreeMap](https://openfreemap.org/quick_start/#attribution).

## Recursos gráficos

`assets/welcome.jpg` se generó con la herramienta integrada ImageGen. Se usó este prompt.

> Use case: photorealistic-natural. Asset type: portrait welcome-screen photograph for an original mobile map exploration app named Terra Uncovered. A winding, pale trail curves across dark green grassy ridges into a vast partly concealed valley in early morning fog, reminiscent of the highlands but geographically unspecific. Atmospheric, restrained editorial outdoor photography with true-to-life detail, desaturated slate grey and deep spruce with a hint of warm amber at the sunrise horizon, fine natural grain. Vertical portrait 2:3. Strong trail and layered mountains in the upper half, very dark simple shadowed terrain in lower third for a later UI overlay. Edge to edge photograph, no lettering, symbols, watermark, frame, people, or signs.

`assets/map-paper.png` es la textura de niebla del atlas. Se generó con ImageGen y se preparó como tesela de 256 × 256 px. Se usó este prompt.

> A seamless square material swatch for a mobile atlas map, photographed straight overhead. Authentic smooth uncoated antique map paper, delicate randomly distributed tiny fine-grained paper fibers and soft clouded mottling, low contrast grayscale with average mid-gray, subtly mottled as though softened with fog. Even illumination and homogeneous tone edge to edge, no borders, corners, highlights, vignetting, folds, scratches, text, lines, symbols, maps or objects. Seamless repeat with no visible tile boundary. Neutral gray only. Original generic paper material, square 1:1.

Los iconos de inicio `assets/atlas-icon.png` y `assets/atlas-adaptive.png` usan la rosa de los vientos y los tonos del atlas.
