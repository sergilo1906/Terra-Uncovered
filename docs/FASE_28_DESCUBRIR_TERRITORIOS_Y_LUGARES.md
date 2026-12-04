# Fase 28 · Descubrir, territorios y lugares

## Punto de partida

La fase 27 quedó registrada localmente en `3f34c8a`. El punto de restauración `checkpoint/fase28-antes-de-sincronizar` conserva esa revisión. El merge `1d58d49` integró el commit remoto `7954be78db0796c5f53ae71a6add9d2899ffa6ba` y comprobó los siete ancestros solicitados. Los informes locales de las fases 22 a 27 forman parte del historial. El bloque 096 sigue aplazado.

| Hallazgo de partida | Cambio |
| --- | --- |
| El directorio inicial recortaba la lista a 24 países. | El índice mundial permite consultar todos los registros por continente y buscar por nombre. Los niveles administrativos se leen por territorio y por páginas. |
| Cerca de ti competía por espacio con fichas ya visitadas y ubicaciones antiguas. | Se da prioridad al próximo objetivo real. Las recomendaciones locales y las de viajes anteriores tienen encabezados propios. |
| La lista próxima se limitaba por puntuación de dibujo antes de medir la distancia. | Se consulta una caja que contiene el radio geodésico. Se mide distancia entre el usuario y el lugar antes de ordenar y recortar. |
| El orden SQL podía excluir una coincidencia exacta. La búsqueda ignoraba variantes con tildes. | Se compara por relevancia antes del límite y se usan patrones Unicode para los nombres publicados. |
| La ficha de un lugar retirado podía perder la presentación de una visita guardada. | La visita sigue mostrando su sello, las fechas que constan y los vínculos históricos disponibles. Se omite la acción de mapa si falta la ubicación del catálogo. |
| El encuadre de ficha aplicaba un zoom fijo. | La cámara usa la caja geográfica del polígono y dibuja su contorno como una selección de solo lectura. |

## Directorios y fichas

El catálogo Natural Earth distribuido contiene 258 entradas de nivel país, incluidas dependencias y otras entidades cartográficas. El filtro conserva la clasificación original. Rusia figura en Europa, Turquía y Kazajistán en Asia, Groenlandia en América del Norte y la Antártida en su propia sección. La agrupación oceánica de Natural Earth se conserva. Cada registro mantiene su identificador, nombre y categoría cartográfica. [Política de entidades y límites de Natural Earth](https://www.naturalearthdata.com/about/disputed-boundaries-policy/)

La lista mundial usa `FlatList` y carga metadatos de país. Las divisiones se consultan en páginas de 64 con una fila adicional para detectar la siguiente página. La fuente de cada relación es `parent`, `group` o `zones` en el catálogo, según su función. El grupo de Cork reúne la ciudad y el condado. Baix Camp pertenece a Cataluña en el catálogo, y Reus enlaza con Tarragona por su relación municipal. Las zonas de juego se distinguen de las divisiones administrativas. Los capítulos Visitadas y Desbloqueadas consultan la actividad confirmada al abrirse. [Virtualización de React Native](https://reactnative.dev/docs/optimizing-flatlist-configuration)

Las fichas distinguen área total, huella física consultada bajo demanda, territorio revelado, distancia nueva y objetivos propios. Los métodos y requisitos vienen de la evaluación persistida de fase 24. Las fichas de país conservan `CountryPlate`, una representación simplificada que lee su geometría de los archivos locales. El encuadre usa `Camera.fitBounds` de MapLibre RN 11.5.1 con márgenes adaptables y alternativa de centrado si falta la geometría. La longitud se desenvuelve alrededor del territorio y la latitud se limita a Web Mercator. La selección de un contorno sólo afecta a la capa de presentación. [Cámara de MapLibre React Native](https://maplibre.org/maplibre-react-native/docs/components/camera/)

## Lugares, búsqueda y recomendaciones

- Lugares permite elegir un país, abrir el catálogo de un territorio o listar la cercanía desde una posición reciente. Las opciones de radio son 5, 25 y 100 km. Se conservan las categorías publicadas y se distinguen las visitas registradas, los objetivos pendientes y las fichas informativas. El filtro de país se aplica antes de paginar. Las fechas proceden de `poi_visits`. Las fichas explican la evidencia necesaria según el catálogo, y el mapa recibe el identificador original para poder regresar.
- La búsqueda normaliza mayúsculas, marcas diacríticas latinas y separadores en los patrones. Conserva los nombres de pantalla. Consulta nombre español, inglés y original cuando existen. Distingue los resultados homónimos mediante tipo y país, y presenta los marcadores en su propia sección con su categoría. El catálogo mundial conserva la cobertura básica. Un país reconocido con paquete disponible ofrece acceso a su descarga.
- Se utiliza el mismo debounce de 250 ms para búsqueda general y territorial. Un resultado visible corresponde al término actual. Cada término consulta el mundo una vez y los paquetes instalados en lotes de tres. Una cancelación cooperativa evita iniciar otro lote y descarta la respuesta anterior. SQLite puede terminar las lecturas iniciadas.
- Una posición para recomendaciones reales caduca a los 120 segundos, admite hasta dos segundos de adelanto del proveedor y requiere precisión horizontal válida hasta 1.000 m. La resolución de un territorio sigue los márgenes de geografía de fase 24. Dos minutos cubren pausas breves en la app y evitan presentar una expedición antigua como actual. La pantalla relee a intervalos de 30 segundos, al enfocar y al caducar. La ubicación manual queda en memoria, durante su vigencia, y nunca entra en la simulación. La confirmación de visitas y el seguimiento tienen sus propios umbrales.
- Las recomendaciones próximas consideran territorios confirmados en el entorno. Los candidatos históricos aparecen en otra sección. Se ordenan por porcentaje de la mejor vía válida y se descartan los ya desbloqueados. Una recompensa heredada permite seguir completando los objetivos propios. Para la cercanía se calcula una distancia geodésica en línea recta, se omiten los lugares ya visitados y se aplican los 25 km antes de escoger cuatro. Los empates se ordenan por relevancia del catálogo e identificador.
- La app usa el catálogo mundial incluido y los paquetes instalados cuando está sin Internet. Las fichas con datos parciales mantienen sus controles. Se conserva la iconografía cartográfica local, suficiente para distinguir las categorías sin depender de descargas de imágenes.

## Rendimiento del catálogo

`scripts/qa/benchmark-discovery.cjs` ejecuta SQLite 3.54.1 en Node 22.23.5 sobre Windows. Cada punto usa una conexión y 15 ejecuciones por consulta. Las pruebas grandes generan tablas efímeras en memoria. Los tiempos se toman en el host, fuera de React Native. Las cifras de memoria RSS incluyen las tablas de prueba y el asignador de Node.

| Catálogo real | Filas | Consulta anterior p50 | Consulta de fase 28 p50 |
| --- | ---: | ---: | ---: |
| Mundial | 2.878 | 0,70 ms | 2,12 ms |
| España | 6.249 | 3,42 ms | 5,94 ms |
| Irlanda | 327 | 0,20 ms | 0,47 ms |

| Directorio sintético | Primera página p50 | Última posición probada p50 |
| --- | ---: | ---: |
| 50 filas | 0,08 ms | 0,05 ms |
| 250 filas | 0,17 ms | 0,23 ms |
| 1.000 filas | 0,35 ms | 0,91 ms |
| 10.000 filas | 2,78 ms | 11,40 ms |

| Lugares sintéticos | `LIKE` p50 | Búsqueda normalizada p50 | Coincidencias devueltas con el término `sao paulo` |
| --- | ---: | ---: | --- |
| 1.000 | 0,16 ms | 1,22 ms | 0 / 24 |
| 10.000 | 1,57 ms | 12,74 ms | 0 / 24 |
| 100.000 | 18,95 ms | 136,74 ms | 0 / 24 |

La primera implementación de patrones p50 tardó unos 322 ms para 100.000 filas. Evitar repeticiones del mismo nombre entre columnas redujo el coste. La consulta nueva hace más trabajo que `LIKE` y encuentra variantes que antes quedaban fuera. El directorio mantiene el número de filas materializadas por página. Se conserva el formato de los paquetes, cuyos datos originales seguirán disponibles fuera de línea. Un índice derivado podría estudiarse si crece el volumen por paquete. [Resultados completos](../dist/QA-Fase28/benchmark-sqlite.json)

En un segundo banco se abrieron 30 archivos de lugares reales de la carpeta de generación, en lotes de tres. La pasada completa registró la primera coincidencia a los 7,95 ms y terminó a los 415,16 ms. Simular la cancelación al primer lote abrió tres archivos, evitó abrir otros 27 y terminó a los 16,49 ms. Estas cifras corresponden al host y el tiempo a la primera coincidencia se mide dentro del banco. La app muestra los resultados tras consolidar el conjunto. Una prueba independiente comprueba que la cancelación del servicio descarta respuestas y no abre el siguiente lote. [Banco de 30 paquetes](../dist/QA-Fase28/benchmark-30-paquetes.json)

## Recorridos medidos en Android

Las medianas proceden de tres recorridos por APK en un emulador Android API 36. Los tiempos incluyen la apertura por enlace y la consulta del árbol accesible. La fila de búsqueda también incluye foco, escritura por ADB y debounce. El ensayo se ejecutó sobre el perfil de laboratorio y el host tenía otras comprobaciones de compilación o pruebas en curso.

| Recorrido automatizado | Fase 27 | Fase 28 inicial |
| --- | ---: | ---: |
| Abrir Descubrir hasta el buscador | 2.245 ms | 2.255 ms |
| Abrir el directorio hasta el campo de búsqueda | 2.590 ms | 2.395 ms |
| Abrir la ficha territorial hasta sus datos | 2.291 ms | 2.762 ms |
| Abrir la ficha de lugar hasta los requisitos | 2.588 ms | 2.699 ms |
| Escribir y esperar coincidencias | 13.728 ms | 9.360 ms |

Los datos sirven para localizar demoras y no identifican una diferencia causal de tiempo de renderizado o latencia táctil. La inspección del recorrido motivó subir el encuadre del territorio a la cabecera de la ficha. Las mediciones grandes corresponden a SQLite en Windows, mientras que las capturas y controles corresponden al APK en el emulador. [Series de referencia](../dist/QA-Fase28/antes-revision/discovery-performance.json) · [Series de fase 28](../dist/QA-Fase28/despues/discovery-performance.json)

Las capturas de memoria al terminar dos recorridos distintos muestran un RSS de 271.228 KiB para la referencia y 303.616 KiB para la compilación inicial. El APK de fase 28 había pasado también por mapas y por el modo avión en esa lectura. Las instantáneas no establecen una diferencia de memoria atribuible al cambio. No se midieron fotogramas de desplazamiento de los listados a gran escala ni consumo físico. [Memoria de referencia](../dist/QA-Fase28/antes-revision/meminfo.txt) · [Memoria de fase 28](../dist/QA-Fase28/despues/meminfo.txt)

## Evidencia y límites

Los datos de Cork y Cataluña vienen de bases aisladas de laboratorio y posiciones preparadas sólo para la prueba. Se inspeccionaron capturas instaladas del emulador a zoom de territorio y de lugar. El recorrido de Cork encontró Blarney Castle como ficha informativa, conservó la visita de English Market, listó un lugar pendiente real, encuadró County Cork y mantuvo los recuentos de celdas, viajes, huellas, premios y visitas. El de Cataluña recorrió las divisiones, fichas de país, región, municipio y comarca, y distinguió Barcelona en España y Venezuela. La prueba de Fiji abrió el encuadre mediante el catálogo y registró la vista de sus islas. El catálogo de Irlanda, la búsqueda y la ficha de lugar funcionaron con el modo avión activo y las radios de datos apagadas.

La inspección de Barcelona mostró que la ficha de ciudad necesita reconocer el tipo de acceso `city` cuando el catálogo contiene un área de visita. Se ajustó la presentación y los filtros con la misma condición. El catálogo conserva el área y los requisitos que aplica el motor de fase 24. En el directorio de lugares se añadieron nombres visibles para los filtros de categoría, estado y distancia. En el tamaño más estrecho, la barra conserva las etiquetas de accesibilidad y muestra los iconos cuando el texto de las cuatro pestañas no cabe.

| Captura | Referencia existente | Fase 28 |
| --- | --- | --- |
| Descubrir sin ubicación | [Fase 27](../dist/QA-Fase28/antes/01-descubrir-sin-ubicacion.png) | [Sin ubicación](../dist/QA-Fase28/despues/01-descubrir-sin-ubicacion.png) |
| Descubrir con ubicación, recomendación y lugares cercanos | [Fase 27](../dist/QA-Fase28/antes/02-descubrir-con-ubicacion.png) | [Cork y recomendación](../dist/QA-Fase28/despues/02-descubrir-con-ubicacion.png) · [Objetivo y cercanía](../dist/QA-Fase28/despues/03-objetivo-y-cercania.png) |
| Directorio | [Directorio anterior](../dist/QA-Fase28/antes/10-directorio-mundial.png) | [Mundo](../dist/QA-Fase28/despues/10-directorio-mundial.png) · [Europa](../dist/QA-Fase28/despues/11-directorio-europa.png) · [España](../dist/QA-Fase28/despues/12-divisiones-espana.png) · [Cataluña](../dist/QA-Fase28/despues/13-divisiones-cataluna.png) |
| Fichas y objetivos | [España](../dist/QA-Fase28/antes/14-ficha-espana.png) · [Cataluña](../dist/QA-Fase28/antes/15-ficha-cataluna.png) | [España](../dist/QA-Fase28/despues/14-ficha-espana.png) · [Cataluña](../dist/QA-Fase28/despues/15-ficha-cataluna.png) · [Métodos](../dist/QA-Fase28/despues/16-metodos-cataluna.png) · [Reus](../dist/QA-Fase28/despues/17-ficha-reus.png) · [Baix Camp](../dist/QA-Fase28/despues/18-ficha-baix-camp.png) |
| Cork y Fiji en el mapa | [Ficha de Cork de fase 27](../dist/QA-Fase27/despues/09-ficha-territorio.png) | [County Cork](../dist/QA-Fase28/despues/08-condado-cork.png) · [Encuadre](../dist/QA-Fase28/despues/09-condado-encuadrado.png) · [Fiji](../dist/QA-Fase28/despues/29-fiji-encuadrada.png) |
| Estados de lugar | [Búsqueda anterior](../dist/QA-Fase28/antes/04-busqueda-blarney.png) | [Informativo](../dist/QA-Fase28/despues/05-blarney-informativo.png) · [Visita registrada](../dist/QA-Fase28/despues/06-mercado-cork.png) · [Pendiente](../dist/QA-Fase28/despues/25-lugar-pendiente.png) |
| Búsqueda ambigua, sin resultados y catálogo por instalar | [Fase 27](../dist/QA-Fase28/antes/19-resultados-ambiguos.png) | [Barcelona](../dist/QA-Fase28/despues/19-resultados-ambiguos.png) · [Japón](../dist/QA-Fase28/despues/20-catalogo-japon.png) · [Sin coincidencias](../dist/QA-Fase28/despues/21-busqueda-vacia.png) |
| Funcionamiento sin Internet y zona desbloqueada |  | [Directorio de lugares](../dist/QA-Fase28/despues/22-lugares-irlanda-offline.png) · [Ficha offline](../dist/QA-Fase28/despues/24-ficha-offline.png) · [Zona desbloqueada](../dist/QA-Fase28/despues/26-zona-desbloqueada.png) |
| Revisión final de controles |  | [Encuadre y vuelta a la ficha](../dist/QA-Fase28/confirmacion/85-territorio-encuadrado.png) · [Ciudad acreditable](../dist/QA-Fase28/entrega/34-ciudad-acreditable.png) · [Marcador personal](../dist/QA-Fase28/entrega/31-marcador-en-mapa.png) |
| Texto al 200 % |  | [Descubrir](../dist/QA-Fase28/entrega/35-descubrir-texto-ampliado.png) · [Directorio desplazado](../dist/QA-Fase28/texto-ampliado/36-lista-texto-ampliado.png) · [Ficha territorial](../dist/QA-Fase28/entrega/33-ficha-texto-ampliado.png) |

Las fotografías de los lugares quedan fuera de esta fase. El catálogo aporta nombres y geometrías publicados, categorías y requisitos de visita. Los nombres alternativos quedan condicionados a esos archivos. En los paquetes incluidos, `Catalunya` está en el nombre original y `Munich` y `Múnich` figuran en el registro mundial. `München` y `Corcaigh` requieren una fuente que los publique como alias en el catálogo. Las medidas de batería, VoiceOver y la instalación nativa iOS necesitan dispositivos o herramientas de firma. Una futura prueba física debe cubrir un cruce de frontera y una reconciliación de catálogos con expediciones activas.

## Archivos y estado

| Bloque | Archivos principales | Estado |
| --- | --- | --- |
| 056 · Directorio | `TerritoriesScreen.tsx`, `geography/catalog.ts`, `geography/model.ts`, `discoveryLedger.ts` | Directorio mundial, agrupación por continente y divisiones comprobados. Medidas de desplazamiento de listas grandes en teléfonos pendientes. |
| 057 · Fichas | `TerritoryRecord.tsx`, `TerritoryObjectives.tsx`, `ExplorationMap.tsx`, `unlockGeometry.ts` | Fuentes de área y objetivos, Cork, Cataluña, zona desbloqueada y encuadre de Fiji comprobados. Pendiente recorrido nativo en iPhone. |
| 060 · Lugares | `LandmarksScreen.tsx`, `landmarks/catalog.ts`, `landmarkVisits.ts` | Visita, ubicación, fichas informativas, pendientes y lectura offline revisadas. Cartografía y fuentes determinan la cobertura. |
| 061 · Buscador | `DiscoverScreen.tsx`, `discoverAtlas.ts`, `catalogNames.ts`, `MarkerBook.tsx` | Búsqueda con tildes, homónimos, acceso a ficha y cancelación comprobados. Pendiente comparar más teclados y lectores de pantalla físicos. |
| 062 · Recomendaciones | `discoverAtlas.ts`, `discoveryPosition.ts`, `useDiscoveryLocation.ts`, `geo.ts`, `discovery.ts` | Radio, vigencia, aislamiento, orden y la vista de Cork comprobados. La utilidad real en viajes y los cambios de frontera quedan pendientes de campo. |

Las pruebas nuevas viven en `tests/discovery.test.ts` y `tests/interface.test.ts`. `tests/unlockIntegration.test.ts` conserva la comprobación de cancelación y cubre los metadatos de búsqueda añadidos. Los recorridos y medidas se reproducen con `scripts/qa/android-phase17.ps1` y `scripts/qa/benchmark-discovery.cjs`. [Plan maestro](PLAN_MAESTRO_100_BLOQUES.md)

## Compilaciones y comprobaciones

El APK independiente tiene 147.685.319 bytes, incluye ARM64 y x86_64 y conserva el certificado de pruebas usado por la fase 27. Pasó la validación de firma y alineación de 16 KiB. SHA-256 `f507d49fb1c2b10e2b97a5a9135f7e828e81dbed10c3a774657e00c4215c87f8`. La copia local con el número `1.0.2` apunta a la misma compilación. [APK Android](../dist/Terra-Uncovered-Android-Fase28.apk)

El bundle Hermes de iOS se generó desde Windows, junto con la introspección nativa de Expo. Se verificaron el identificador de aplicación y la declaración de ubicación en segundo plano. La instalación requiere un binario firmado y sigue pendiente de prueba con un iPhone o simulador. [Metadatos del bundle iOS](../dist/ios-fase28-final/metadata.json)

TypeScript, ESLint, Jest y las verificaciones de dependencias de Expo se ejecutaron con la configuración del proyecto. Jest pasó 271 pruebas en 21 suites, con dos bancos de estrés opcionales excluidos. `expo install --check` confirmó las versiones instaladas y Expo Doctor pasó 20 de 20 comprobaciones. La validación de los cambios se realizó sobre la rama local `fase28/descubrir-territorios-y-lugares`.

Las doce comprobaciones de Android tienen un resultado aprobado en las tandas consolidadas. En la primera ejecución nativa el guion esperaba encontrar el encuadre sin desplazarse por la ficha. La nueva acción de cabecera pasó el enlace desde la búsqueda, el encuadre y el retorno. El caso que combinaba marcador y fuente ampliada falló al navegar durante la recreación de Android por el cambio de tamaño. El guion separa las pruebas del marcador y de la fuente y aplica el cambio de Android antes de abrir la aplicación. El registro de fallos del proceso conservaba una excepción del día anterior sin entradas de la sesión de fase 28. [Resultados consolidados](../dist/QA-Fase28/resultados-consolidados.json) · [Ejecución inicial](../dist/QA-Fase28/despues/result.json) · [Comprobaciones dirigidas](../dist/QA-Fase28/confirmacion/result.json) · [Verificación del APK final](../dist/QA-Fase28/entrega/result.json)
