# Fase 17 · Diseño y experiencia de Terra Uncovered

## Estado inicial y restauración

El punto de partida fue `2f2cfe771adab1312e45d7d636155fd044252527` más el trabajo local de la fase 16.5. Antes de editar, el punto de restauración `7e5a712f7189a098c3f65d48f0296ea5f25085cd` recogió los archivos modificados y nuevos de esa fase. Está disponible en la referencia local `refs/terra-checkpoints/before-phase17` y en `%LOCALAPPDATA%\TerraUncoveredToolchain\phase17\before-phase17.bundle`. `git bundle verify` validó la copia. Su SHA-256 es `34E1BB3931B7911182C0F63F455D43431BDEC686CD8307CDCB72F7AB0F1458C9`.

Se revisaron los informes de las fases 12 a 16.5 y sus puntos de entrada en el código. Ya existían catálogos locales, permanencia GPS para lugares emblemáticos, objetivos territoriales, captura automática, niebla física, diario, exportaciones y copia cifrada. Se conservaron Expo, React Native, Hermes, MapLibre, H3 y SQLite. El informe 16.5 documentaba una regresión de tiempo en la vista de calle en un banco sintético extremo y pruebas físicas pendientes. La auditoría de inicio en el emulador permitió continuar con el rediseño. No apareció un estudio de mercado de Terra Uncovered en los archivos del proyecto examinados. [Fase 16.5 y resultados anteriores](FASE_16_5_AUDITORIA_CORRECTIVA.md)

## Hallazgos y cambios

| Antes | Fase 17 |
| --- | --- |
| El panel del mapa reunía enlaces a casi todas las funciones. Los objetivos y el pasaporte estaban a varias pantallas de distancia. | Mapa, Explorar, Pasaporte y Progreso tienen destinos propios. El diario, los logros y el histórico quedan a una acción desde Progreso. Ajustes conserva acceso desde la cabecera. |
| La bienvenida agrupaba la explicación, cuatro conceptos y la solicitud de permisos. | Cuatro pasos cortos muestran qué se descubre, cómo se guarda y para qué sirve el permiso. Omitir o entrar al atlas está disponible sin autorizar el GPS automático. |
| El mapa repetía el nombre de la app y mostraba hasta seis controles laterales. | El título describe lo visible o seleccionado y distingue el estado de ubicación. La brújula, el zoom y el centrado quedan a mano. Las vistas, los filtros, los marcadores y la pantalla completa se agrupan en un panel. |
| Los requisitos se repetían en las dos fichas y asignaban demasiado peso al porcentaje. | La misma ficha explica los objetivos, indica la vía más cercana y separa huella física, revelado heredado y premio propio. Las fichas nacionales dibujan polígonos y capitales del catálogo. |
| Los lugares se buscaban desde la última posición o tocando sellos en el mapa. | Explorar sugiere objetivos válidos y busca localmente por país, región, ciudad, capital, lugar y marcador. Indica cuándo se puede pedir un catálogo de país. |
| El pasaporte registraba presencia por país, región o ciudad. Los lugares y desbloqueos se consultaban por separado. | Los sellos distinguen presencia, premios y visitas a lugares. El orden se puede cambiar por fecha, continente, país o tipo. Las colecciones usan el catálogo y los datos guardados. |
| Estadísticas se centraba en distancia registrada y superficie física. | Progreso muestra distancia nueva y registrada, superficie física, objetivos y calendario. El área de premios se estima bajo petición, con los contornos unidos para eliminar solapes. |
| Ajustes tenía una sola página larga en el orden del código. | Seis grupos muestran GPS, mapa, catálogos, privacidad, preferencias e información. Los enlaces de diagnóstico y de paquetes abren su grupo directamente. |
| La exportación visual ofrecía una imagen mundial o una imagen detallada. | Se añade una postal del país o región con su contorno público y una imagen voluntaria del recorrido de una expedición. La vista general y la territorial omiten las coordenadas privadas, marcadores y fotografías. |

Se mantuvieron `/explore`, `/passport`, `/stats`, `/journal`, `/achievements`, `/places`, `/territories` y `/history`. `/explore` sigue siendo la ruta histórica del mapa. La pestaña Explorar usa `/discover` y `/stats` abre `/progress`. La selección de una ficha o marcador solo mueve la cámara o abre una vista. [Navegación en Expo Router](https://docs.expo.dev/router/advanced/tabs/)

## Identidad, accesibilidad y traducción

`src/components/theme.ts` centraliza carbón `#241E18`, cuero `#342B22`, elevado `#40362A`, pergamino `#E8D7B3`, panel `#F0E3C9`, tinta `#33291F`, texto claro `#F1E5CE`, dorado `#BEA36C` y rojo `#913C2D`. El test de contraste midió 4,40:1 para el dorado inicial sobre la superficie elevada. El tono final da 4,86:1. El atlas mantiene gris `#89837A` y sepia `#C6B598` para distinguir niebla y revelado. La serif del sistema en Android y Georgia en iOS se reservan para encabezados y números principales. La tipografía nativa se utiliza en acciones, notas y etiquetas. Los números de los libros de registro tienen cifras tabulares. Las fuentes de la cartografía y sus atribuciones se mantienen. [Fuentes y licencias del mapa](ATLAS-CARTOGRAFICO.md)

Las filas, encabezados, sellos y cifras se reutilizan en `Editorial.tsx`. La lectura y las acciones vienen de `ui.tsx` y `AtlasFields.tsx`. Los textos de la fase se agrupan en `src/i18n/experience.ts` con español e inglés. Fechas y cifras usan el formato local. Las unidades métricas e imperiales solo cambian el texto mostrado. Los kilómetros y la superficie se siguen guardando en unidades originales. Los controles principales tienen un mínimo de 48 unidades lógicas. Las selecciones y visitas tienen etiqueta textual además de color. El movimiento reducido del sistema y de la app prevalece sobre el fundido. La respuesta háptica se puede desactivar y se evita en viajes rápidos detectados. [Contraste WCAG](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Accesibilidad Android](https://developer.android.com/guide/topics/ui/accessibility/apps#large-controls) · [Accesibilidad Apple](https://developer.apple.com/design/human-interface-guidelines/accessibility)

El grabado `assets/atlas-welcome-engraving.png` se hizo con la herramienta integrada ImageGen. La lámina `assets/atlas-welcome-world.png` se dibujó usando el archivo local de Natural Earth. Los monumentos usan los pictogramas originales de la app y datos de catálogo. [Condiciones de Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)

> illustration-story. A single original landscape engraving for the onboarding of a premium atlas and private exploration journal app. 19th-century copperplate intaglio travel plate, ink sepia and olive charcoal with sparse dusty watercolor on warm old ivory. View from a ridge over a winding footpath that leaves a dark rocky foreground, crosses an open valley, and disappears into mist at a low mountain saddle. Distant overlapping mountains and a few trees as engraved detail, bright luminous fog covering the far terrain. Asymmetrical editorial composition, meticulous authentic crosshatching, tactile but subtle paper, clean tonal separation and simple bold silhouettes when downscaled. Landscape 3:2 composition suitable for cropping to a horizontal mobile hero band, keep the winding trail and visually important valley inside center 65 percent. Art only, no typography, lettering, border, logo, interface, photographs, cartographic outlines or resemblance to a specific real landmark or existing game image.

## Datos y experiencia

- `database/discoveryLedger.ts` consulta los sellos, la distancia nueva por fecha y las recompensas de cada expedición. La migración a SQLite 13 añade un índice de fecha en `unlock_lines`. Mantiene las rutas, celdas, fotos y permisos ya guardados. La importación admite las copias desde la versión 6.
- Explorar restringe las sugerencias de lugares a áreas visitables verificadas y a catálogos disponibles. Las distancias son en línea recta. Las fichas muestran cuándo una entrada sirve de referencia y cuándo cuenta como objetivo. El centro de la cámara carece de efecto en una visita.
- El mapa usa los estados GPS del motor existente. La primera huella aparece tras guardar celdas en SQLite. Al volver, un resumen breve muestra cambios confirmados desde la última salida cuando existe actividad. Los nuevos sellos no bloquean la navegación y sus avisos son opcionales.
- El diario conserva las fotos, las notas, los filtros y GPX/GeoJSON. Las expediciones automáticas tienen un nombre genérico que se puede editar. El resumen vincula los lugares descubiertos por primera vez y los premios registrados en su intervalo. El mapa histórico permite alternar la fecha consultada con el mapa actual.
- El pasaporte conserva las visitas antiguas e incorpora premios y lugares confirmados. Las colecciones por catálogo indican su cobertura. El conteo de unidades cartográficas incluye dependencias y evita presentar un total mundial de Estados soberanos.
- Las postales se crean con la cartografía local. La mundial toma del pasaporte los países y territorios visitados o desbloqueados y dibuja sus contornos públicos. La opción de detalle pide una selección explícita antes de mostrar el menú de compartir del teléfono. [Exportación de MapLibre](https://maplibre.org/maplibre-react-native/docs/modules/static-map-manager/) · [Privacidad y datos](SEGURIDAD-Y-PRIVACIDAD.md)

La interfaz conserva capturas GPS, expediciones, XP y recompensas. Sigue sin exigir cuentas, rachas, objetivos diarios ni notificaciones. La fase se trabaja en local y la fase 18 queda fuera de este alcance.

## Rendimiento medido

El banco `scripts/benchmark-fog.cjs` ejecutó en Windows el código de la fase 16.5 y de la fase 17 sobre copias independientes de las mismas bases sintéticas v12. Usó siete iteraciones por escenario. La primera apertura de la fase 17 contó la migración a v13. Los tiempos siguientes son medianas de consulta y composición de la máscara. RSS es la memoria total del proceso Node del banco, que incluye SQLite, TypeScript y los datos sintéticos. La vista mundial marca muestras localizadas y evita generar polígonos de calle.

| Celdas | Ciudad antes → después, ms | Calle antes → después, ms | RSS antes → después, MiB | SQLite antes → después, bytes |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 98,4 → 96,8 | 120,9 → 124,5 | 443 → 442 | 475.136 → 479.232 |
| 10.000 | 216,9 → 213,5 | 164,7 → 183,2 | 558 → 565 | 2.068.480 → 2.072.576 |
| 100.000 | 849,5 → 847,9 | 171,7 → 160,8 | 566 → 560 | 18.550.784 → 18.554.880 |
| 1.000.000 | 852,8 → 842,6 | 175,5 → 160,8 | 558 → 565 | 184.205.312 → 184.209.408 |

Las cuatro bases devolvieron `ok` en SQLite. Cada archivo creció 4.096 bytes con el índice. La actualización incremental de máscara tuvo una mediana de 0,7 ms en ambos casos y un p95 de 4,7 → 4,5 ms sobre 240 observaciones. El procesador de 3.600 muestras GPS, equivalentes a tres horas de recorrido sintético, tuvo 0,3 ms de mediana y 1,2 ms en p95 en ambas versiones. La primera apertura de la muestra de un millón pasó de 3,72 a 5,62 ms. La máscara de calle subió 18,5 ms en la prueba de 10.000 celdas y bajó 14,7 ms en la de un millón. Una ejecución por tamaño permite observar esa variación sin atribuirla a un cambio concreto de React o MapLibre. Los datos completos están en `fog-before.json` y `fog-after.json` de la carpeta de pruebas local.

El estado de idioma, preferencias y sesión viaja en un contexto estable. Las pestañas inactivas quedan congeladas. El mapa cancela consultas de una vista abandonada, el pasaporte virtualiza sus sellos y el diario limita las vistas previas. Las áreas de premios se consultan solo al pedirlas. Estas cifras miden CPU y memoria de la prueba sintética. El coste de GPU, la fluidez percibida durante rutas largas y la batería de un teléfono requieren pruebas físicas.

El emulador Android abrió tres veces cada APK en cada ronda con el mismo archivo de Cork y el atlas local. El APK final pasó de 2.672 a 1.487 ms de mediana en la actividad que devuelve `am start -W`. El RSS del proceso a los cinco segundos pasó de 277,8 a 278,4 MiB. En la ronda previa al ajuste de postales, las medianas fueron 5.181 → 1.661 ms y 246,5 → 278,2 MiB. El orden de instalación fue fijo y las cachés del sistema siguieron activas. La variación entre rondas deja pendiente medir el coste de memoria y el tiempo hasta que el mapa resulta interactivo en un teléfono. [Mediciones del APK final](../dist/QA-Fase17/rendimiento-android.json) · [Primera ronda](../dist/QA-Fase17/rendimiento-android-preliminar.json)

## Comprobaciones automatizadas y compilación

| Comprobación | Resultado |
| --- | --- |
| `npm run typecheck` y `npm run lint` | Correctos. |
| `npm test -- --runInBand` | 163 pruebas superadas en 15 suites. Los dos bancos opcionales se ejecutaron aparte y pasaron. |
| Dependencias y configuración de Expo | `npx expo install --check` confirmó las versiones instaladas. Expo Doctor pasó 20 de 20 comprobaciones. |
| Python y catálogos | Pasaron 17 pruebas. Se validaron 259 bases geográficas y 259 de lugares, con la mundial incluida en cada grupo. |
| Comparación de código y migración | `git diff --check` correcto. Android abrió la muestra antigua y migró a v13 conservando 38.612 celdas, dos expediciones, 214 huellas, dos premios y dos registros de lugares. `PRAGMA quick_check` devolvió `ok`. |
| Android | Compilación `assembleRelease` en Windows con `arm64-v8a` y `x86_64`. Hermes, MapLibre y el bundle van en el APK. Se instaló y arrancó sin Metro en Android 16. |
| iOS | Expo SDK 58 generó la configuración y un bundle Hermes de 20,8 MB. `app.terrauncovered.mobile` conserva el modo de ubicación en segundo plano y las descripciones de permisos. Siguen definidos los perfiles EAS de desarrollo, distribución interna, simulador y producción. |

Jest comprobó las claves en español e inglés, las unidades, el contraste, la búsqueda local, la deduplicación de sellos y áreas, los periodos, GPS, migraciones, persistencia, copias compatibles y geometrías reales. Se activó `TERRA_GPS_BENCHMARK=1` para una cola de un millón de observaciones y `TERRA_UNLOCK_BENCHMARK=1` para el procesamiento territorial con hasta 10.000 lugares y 20.000 huellas. Ambos bancos verificaron la integridad de las bases de prueba.

APK de pruebas local `dist/Terra-Uncovered-Android-Fase17.apk`, SHA-256 `456F5DD4CB1DF4DFF41563F972CB40F26713A4BF56A13341DE0E51E1E49CC533`. `apksigner` validó su firma de pruebas con el mismo certificado del APK local de la fase 16.5. Al actualizar se conserva el progreso si la instalación anterior usa el mismo certificado. Una instalación de otra firma debe transferir su progreso mediante copia cifrada. [Compilación Android](GUIA.md) · [Firma y distribución iOS desde Windows](IOS.md)

## Revisión visual en Android

Las capturas se hicieron en el emulador Android 16 con bases sintéticas de un perfil secundario. La prueba restaura la base y los ajustes del perfil al terminar. Las capturas de cinco pantallas de la versión 16.5 quedan en `antes/`. Durante la revisión se corrigieron el recorte de la lámina mundial, el acceso al detalle de las colecciones, el contraste del dorado elevado, el título del aviso de permisos y el reparto en una sola columna para las cifras con texto ampliado. Se comprobó la lectura en 720 × 1.280 con escala de texto 1,6. [Vista previa](../dist/QA-Fase17/vista-previa.jpg) · [Todas las capturas](../dist/QA-Fase17/)

`scripts/qa/android-phase17.ps1` reproduce los recorridos de interfaz con ADB. El script requiere el emulador `Terra_Uncovered_Visual_20261127` y el perfil secundario `TerraPhase16QA`. Sus parámetros indican el APK, la carpeta de bases sintéticas y la carpeta de resultados. `-ReferenceApk` activa la comparación de arranque y `-Only` permite repetir un caso por su nombre. Las bases y registros de esta ejecución están en `%LOCALAPPDATA%\TerraUncoveredToolchain\phase17`.

Las rondas reúnen 32 comprobaciones de interfaz y arranque superadas, con el hash del APK empleado en cada caso. La entrega incluye las 24 capturas solicitadas y otras 26 de estados adicionales. [Resultados Android](../dist/QA-Fase17/resultado-interfaz.json)

| Recorrido en el emulador | Resultado observado |
| --- | --- |
| Propuesta y primera entrada | Cuatro pasos, permiso del sistema tras una acción explícita y entrada al mapa después de denegarlo. La base conservó cero celdas, expediciones y visitas. |
| Explorar, Cork y fichas | Búsqueda desde la pestaña, resultados de Cork, requisitos de un territorio, ficha del Mercado Inglés y contornos, zonas y capital de Irlanda. Las fichas distinguen los premios propios del terreno medido. |
| Localización y lugares cercanos | Android concedió ubicación precisa durante el uso. El mapa se centró en la posición inyectada y Explorar mostró lugares elegibles con distancia en línea recta. La consulta conservó los recuentos de la base. |
| Pasaporte y colecciones | Portada vacía, portada con sellos de la muestra y selección de castillos de Irlanda. Las capturas recogen un país y una zona nacional con desbloqueos. |
| Progreso, logros y diario | Filtro semanal, logros destacados, apertura de una expedición, mapa de su ruta y resumen con los valores guardados. |
| Histórico | Apertura desde Progreso, selección del primer mes y comparación con el mapa actual. Los recuentos de descubrimientos, expediciones, premios y visitas se mantuvieron. |
| Controles del mapa | El botón de zoom cambió la escala. Un gesto de dos dedos cambió el rumbo y la brújula devolvió el mapa a 0°. La leyenda abrió el modo GPS y la pantalla completa conservó escala y atribución. Los recuentos se mantuvieron. |
| Vuelta al atlas | El resumen mostró distancia nueva, superficie, lugares y premios de la muestra existente. El enlace a Progreso no concedió de nuevo ningún descubrimiento. |
| Postal privada | El selector de Android recibió el PNG. En la imagen exportada aparece el contorno público de Irlanda a partir del pasaporte. Se revisó la imagen y se cerró el selector sin compartirla. [PNG exportado](../dist/QA-Fase17/39b-postal-mundial.png) |
| Ajustes y permisos | Grupos de privacidad y seguimiento, enlaces del diagnóstico y estados de permiso del sistema. |
| Seguimiento automático | Se activó desde Ajustes. El GPS inyectado abrió la primera huella a escala de calle y guardó 226 celdas. Al finalizar, una posición repetida mantuvo el diario cerrado. El desplazamiento siguiente abrió otra expedición y guardó seis puntos con el emulador bloqueado y sin red. La pausa impidió guardar más muestras y se conservó al reabrir. [Registro de la prueba](../dist/QA-Fase17/resultado-gps.json) |
| Catálogos | Descarga del paquete de Japón tras confirmación y comprobación SHA-256 contra el manifiesto. |
| Carga, falta de cartografía y red | Aviso para una entrada ausente, atlas mundial local en modo avión y acceso a la huella ya guardada. SQLite conservó los recuentos anteriores. |
| Orientación | Se revisó el mapa horizontal de Android con la barra de navegación, la brújula, el botón de centrado, la escala y la atribución visibles. |
| Idioma y unidades | Se eligió español desde Preferencias, se activaron las unidades imperiales y se comprobó Progreso con decimales en español y cifras en millas y millas cuadradas. [Captura en español](../dist/QA-Fase17/45-progreso-castellano.png) |

## Límites de la verificación

- Los recorridos de interfaz son pruebas del equipo de desarrollo. Está pendiente observar a personas nuevas utilizando la app, en particular para entender la diferencia entre terreno recorrido y desbloqueado, encontrar los requisitos de Cork, descargar el primer catálogo y pausar el seguimiento sin ayuda.
- Android queda verificado en el emulador. Quedan por medir batería, memoria a largo plazo y fluidez de MapLibre con GPU móvil, además de la accesibilidad con TalkBack y el uso a una mano en teléfonos pequeños y grandes.
- iOS queda preparado en código y configuración. La instalación nativa requiere una compilación firmada por un equipo Apple. Dynamic Island, VoiceOver, teclado, fotos, selector de archivos, restauración de una copia Android y GPS con pantalla bloqueada requieren un iPhone o un simulador según la prueba. El entorno Windows carece de Xcode, dispositivo iOS y credenciales de firma. [Matriz de prueba iOS](IOS.md)
- Las fechas de las primeras versiones pueden faltar. La pantalla indica esa limitación y calcula periodos solo con registros fechados. La superficie de los premios es una estimación desde contornos simplificados. Cuando faltan contornos o la consulta supera 96 unidades o 120.000 vértices, muestra el estado de estimación no disponible.
- Las recomendaciones de lugares dependen de los catálogos disponibles y la ubicación reciente. Sus condiciones describen el área de visita del catálogo. Los horarios, cierres temporales y acceso público requieren comprobación local.
