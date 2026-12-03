# Fase 24 · Geografía, catálogos y desbloqueos

## Base de trabajo

`fase24/geografia-y-desbloqueos` partió de `14078a0`, conservado en `checkpoint/fase24-antes-de-sincronizar`. La integración `d28204e` incorpora `b79fc97`, con las correcciones Python y Jest del generador y de las visitas. La historia incluye `4cf178d`, `9369935`, `a0f5db7`, `a37e1ff` y los dos commits locales de la fase 23. Se resolvió el conflicto del plan maestro preservando la evidencia local y la anotación remota. [Fase 22](FASE_22_ARQUITECTURA_Y_OPTIMIZACION.md) · [Fase 23](FASE_23_GPS_NIEBLA_Y_EXPLORACION.md)

## Hallazgos y cambios

| Bloques | Hallazgo | Corrección y comprobación |
| --- | --- | --- |
| 046–048 | La jerarquía agrupa tipos administrativos distintos. Una equivalencia de un solo salto podía dejar identificadores antiguos fuera de la lectura. | `geography/model.ts` sigue renombres inequívocos hasta la clave vigente. Una bifurcación o un ciclo conserva la clave histórica. Las fichas, las áreas de premio y los sellos comparten la resolución. |
| 049 | Una respuesta territorial confirmada podía sobrevivir a la retirada del paquete. La consulta quitaba duplicados cuando ya había cargado los anillos completos. | `geography/catalog.ts` y `locate.ts` invalidan por revisión y disponibilidad. `spatial.ts` reduce los candidatos espaciales antes de recuperar los anillos. Se comprobó igualdad de las filas y de sus geometrías. |
| 050, 054 | Con una conexión nueva, la ficha aún podía observar una escritura entre consultas. Las claves antiguas podían repetir una zona en los objetivos nacionales. | `database/unlocks.ts` usa una instantánea WAL para la ficha y prepara la jerarquía antes de iniciar la lectura. La evaluación de premios conserva su transacción de escritura. Las zonas equivalentes cuentan una vez. Una prueba inserta un premio y modifica la distancia después de leer el premio previo. La ficha mantiene ambos valores de la misma instantánea. |
| 051–054 | Algunos metadatos publicados tienen distancias anteriores a la regla efectiva de la app. Una definición podía quedar obsoleta al reinstalar un paquete con el mismo estado visible. | `zones.py`, `build_catalog.py` y `unlock/catalog.ts` usan la configuración territorial y las revisiones de ambos paquetes. Python y Jest leen los mismos casos. Se conserva el ajuste efectivo por lugares, población y diversidad. |
| 055 | Un paso nuevo usaba una inserción por cada pieza. En un reprocesamiento, una antigua clave de zona podía ocultar que una pieza ya había recibido ese crédito. | `database/unlockDistance.ts` agrupa las inserciones. El siguiente paso ya ve los tramos escritos en la misma transacción. Compara la zona previamente acreditada por su identidad vigente y reúne los destinos de cada pieza antes de sumar. |
| 058–059 | Una visita antigua podía quedar fuera del agregado tras una posterior. Un segundo registro podía fallar al volver a insertar vínculos territoriales duplicados desde un disparador SQLite. | `landmarks/visit.ts` y `database/landmarkVisits.ts` aceptan una estancia anterior verificable y separada de la primera conocida. Conservan ambas fechas y un solo aviso. El UPDATE explícito respeta la inserción idempotente del disparador. Se reprodujo el fallo y después se comprobó la recuperación en SQLite real y en Android emulado. |
| 093 | La corrección remota actualizaba código y casos. Los binarios seguían fijados a la distribución anterior. | Se verificaron las fuentes, se regeneraron candidatos selectivos fuera de los directorios publicados y se compararon identificadores, anillos y metadatos. `tools/geography/coverage.py` produce el inventario a partir de los paquetes distribuidos. |

## Jerarquía, clasificación y límites

La unidad cartográfica, las zonas de juego, las divisiones oficiales y las referencias conservan claves propias. Cork City y County Cork son entidades independientes de `group:IRL:CORK`, con **7.503,944 km²**. Irlanda tiene Munster, Leinster, Connacht y los condados de Úlster que pertenecen a la República. Belfast se clasifica en GBR. España tiene ocho zonas y conserva sus comunidades, provincias, municipios, comarcas de Cataluña, Ceuta, Melilla y ambos archipiélagos.

La división usa los umbrales de 1 a 24 zonas y agrupa divisiones reales. Prioriza frontera compartida, contigüidad y superficie. Cuando faltan uniones, usa distancia entre puntos representativos del conjunto. Las islas y restos de fuentes diferentes conservan su pertenencia. El área es la superficie WGS84 de los polígonos y sus huecos. Las cifras de publicaciones oficiales pueden usar otra fuente, año o criterio sobre aguas interiores.

La identificación consulta el índice de bandas a 240 m y comprueba anillos y huecos. Aplica al menos 60 m de margen para el mapa mundial y 12 m en el detalle. Distingue confirmación, ambigüedad, zona desconocida, falta de detalle y fuente no disponible. El antimeridiano se consulta desde ambos lados. Solo se ignora su costura cuando la geometría continúa con el mismo identificador. El resultado reciente se reutiliza hasta 60 s si el desplazamiento y la precisión dejan margen suficiente respecto a la frontera. Se evita reutilizar cerca de los polos.

Los ensayos incluyen Belfast, Llívia, Andorra, Céret, Reus, Lisboa, Ceuta, Vaticano, Antártida, Rusia a ambos lados de 180° y mar abierto. Las relaciones de Barcelona, Tarragona, Girona, Lleida, Reus, Baix Camp y Madrid se contrastaron con los paquetes. En Vilar Formoso, la consulta puntual de los polígonos mundiales no encontró país en el punto probado. En el lago Lemán devolvió Suiza para el punto ensayado. Esos casos muestran la resolución desigual de la fuente en fronteras finas y aguas interiores. [Puntos y recuentos](../dist/QA-Fase24/catalog-summary.json) · [Política de fronteras de Natural Earth](https://www.naturalearthdata.com/about/disputed-boundaries-policy/)

## Cobertura de los paquetes distribuidos

Se leyeron **258 paquetes nacionales por familia** y su índice mundial. España e Irlanda se entregan incorporadas junto con ambos índices. Los índices resumidos contienen copias de registros de países. La tabla suma cada paquete nacional una vez.

| Medida | Resultado |
| --- | ---: |
| Unidades cartográficas | 258 |
| Etiquetadas por la fuente como `Sovereign country` / `Country` / `Dependency` | 185 / 19 / 33 |
| Zonas objetivo / zonas publicadas | 1.248 / 1.189 |
| Unidades con las zonas previstas / con menos zonas | 239 / 19 |
| Regiones / provincias / condados | 4.521 / 52 / 26 |
| Comarcas / distritos / municipios / ciudades administrativas | 43 / 155 / 8.205 / 3 |
| Fichas nacionales de lugares | 27.936 |
| Fichas con coordenadas / con áreas y condiciones de descubrimiento | 27.936 / 12.498 |
| Fichas informativas / con acceso sin validar en el catálogo | 15.438 / 13.998 |
| Capitales nacionales con rol y área válidos / referencias con rol válido | 218 / 8.635 |
| Territorios con datos para Aventurero / Explorador / Viajero | 1.348 / 9.060 / 14.195 |
| Zonas sin objetivos de Aventurero / sin referencia válida para Explorador | 880 / 71 |

Las 21 etiquetas restantes son `Indeterminate`, `Disputed`, `Lease` y `Sovereignty`. Los tipos y el campo de soberanía se atribuyen a la fuente. El flujo existente guarda presencia por identificador cartográfico. Se mantuvieron los sellos y visitas guardados. Las fichas descubribles reúnen coordenadas válidas, área, permanencia positiva y acceso público, exterior o urbano según su tipo. El registro de generación indica 222 referencias candidatas a capital, frente a las 218 fichas nacionales con el rol publicado. Las vías se cuentan con el paquete nacional completo. Viajero indica que existe un umbral positivo para el tipo y su viabilidad en una red vial real requiere comprobaciones locales. [CSV por país](../dist/QA-Fase24/cobertura-mundial.csv) · [Totales y unidades con objetivos pendientes](../dist/QA-Fase24/catalog-summary.json)

Los 19 casos por debajo del objetivo son ATA, BOL, BRT, COD, CYN, ESH, ETH, FLK, FRO, GRL, KAB, KAS, MLI, NER, PRI, SGS, SOL, SPI y TKM. Estados Unidos, China, Rusia, Australia y Canadá tienen 24 zonas cada uno. Sus zonas sin Aventurero son 1, 20, 18, 18 y 19. Indonesia tiene 11 de 12, Noruega 4 de 6 y Japón 3 de 6. Italia tiene objetivos para las seis zonas. Hay 145 unidades sin Aventurero en ninguna zona y siete de varias zonas sin capital válida para la vía nacional abreviada. Los resultados de todos los países se pueden reproducir mediante `python -m tools.geography.coverage --output dist/QA-Fase24/cobertura-mundial.csv`. [Filas por unidad](../dist/QA-Fase24/cobertura-mundial.csv)

## Reglas y lugares

Cada vía territorial calcula su propio progreso. Aventurero comprueba sitios elegibles y diversidad cuando el catálogo completo puede acreditarla. Explorador exige referencia visitada y kilómetros nuevos. Viajero usa el umbral mayor de kilómetros nuevos. La evaluación usa milímetros. El porcentaje general muestra la mejor vía y un requisito incompleto queda por debajo de 100 %. Para un país con varias zonas se necesitan dos tercios, redondeados hacia arriba, más una capital, o todas las zonas. Para uno con una sola zona basta completarla. Una lista vacía deja ambas vías indisponibles. Los premios superiores pueden revelar un contorno y la ficha conserva la distinción con sus requisitos propios.

Generador y app comparten `rules.json`. Los casos comunes comprueban los tramos de 40/80, 60/120, 80/160 y 100/200 km en zonas grandes, topes geodésicos en microestados, distrito/comarca, Cork y los umbrales nacionales. Cork requiere tres lugares o Cork City y 25 km, o 50 km. Sus tres objetivos vigentes son la Catedral de San Finbar, el English Market y Cork City Gaol. Connacht, Leinster, Munster y Úlster tienen 4, 10, 5 y 1 objetivos elegibles. El paquete completo acredita un solo objetivo disponible en la porción irlandesa de Úlster. Dublín conserva su rol nacional y Cork su rol de referencia. [Reglas](../tools/geography/config/rules.json) · [Casos compartidos](../tests/fixtures/territorial-rules.json)

Cataluña tiene diez objetivos del catálogo. Aventurero exige tres en al menos dos provincias. Sus alternativas son visitar Barcelona y recorrer 60 km nuevos, o recorrer 120 km nuevos. Los registros elegibles incluyen Sagrada Familia, Sant Climent de Taüll, anfiteatro de Tarragona, monasterio de Montserrat y Seu Vella. Baix Camp tiene seis objetivos publicados y Reus tiene dos, Casa Navàs y Gaudí Centre. Las ocho zonas españolas tienen al menos tres objetivos. Blarney Castle, Charles Fort y Poblet están presentes con permanencia cero en la edición actual. La ficha con nombre Alhambra que coincide con la búsqueda es una localidad de Ciudad Real. La lista adicional compara nombres y variantes. Una coincidencia ausente requiere comprobar la identidad, la fuente y el acceso antes de añadirla. [Candidatos auditados](../dist/QA-Fase24/priority-sites.json)

El motor acredita al menos siete muestras válidas, tres minutos en monumentos o diez en referencias urbanas según la ficha. Conserva 22 m de precisión máxima, 27 s por intervalo efectivo, 65 s de tolerancia y 30 min entre visitas separadas. Un intervalo incierto puede conservar el candidato y deja de sumar permanencia. Las muestras tardías pueden corregir el principio del historial y mantener el último momento. Si una visita antigua cae dentro del intervalo de visitas agregado, el sistema conserva las fechas existentes sin sumar una visita que no puede distinguir de las confirmadas. La recuperación de evidencias posteriores al cierre automático sigue usando la expedición real a la que pertenecía la estancia.

Los kilómetros nuevos usan piezas de hasta 12 m, índice H3 11, tolerancia lateral de 11 m y diferencia de ejes de hasta 45°. Se probó ida y vuelta, ruido, rutas paralelas, cruces, una vuelta circular, ruta parcial y antimeridiano. Dos pasadas paralelas de 10 m se consideran la misma traza en ese ensayo. A 12 m quedan separadas. Cada pieza contribuye una vez a los kilómetros globales. También puede contar en varios niveles territoriales. La atribución usa el centro y un margen conservador. La parte de una pieza muy cercana a una frontera puede quedar sin crédito local mientras la distancia global permanece guardada.

## Fuentes, validación y candidatos

La generación reutilizó **15 fuentes geográficas y cinco de lugares** en caché cuyos hashes coincidieron. Se usan Natural Earth, las versiones fijadas de geoBoundaries para límites de mayor detalle, ICGC para comarcas, GeoNames y registros revisados de Wikidata. Las consultas y las fechas quedan en las configuraciones. GeoBoundaries conserva el proveedor y la licencia de cada geometría. El catálogo distingue coordenadas de áreas visitables y conserva la procedencia. [Hashes comprobados](../dist/QA-Fase24/source-cache.json) · [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) · [geoBoundaries](https://www.geoboundaries.org/api) · [GeoNames](https://www.geonames.org/export/) · [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access)

Python 3.13.12 con Shapely 2.1.2, PyProj 3.7.2 y PyShp 3.0.3 validó **259 archivos geográficos** y **259 de lugares**, incluidos sus índices mundiales. La validación comprueba hash, identidad SQLite, índices, anillos y referencias. El generador divide por país, valida las zonas y conserva los archivos de la edición anterior cuando falla el candidato seleccionado. En una actualización parcial exige que todos los países solicitados estén presentes antes de sustituir los paquetes. [Generación y fuentes](FASE_12_GENERADOR_GEOGRAFICO.md) · [Selección de lugares](FASE_13_CAPITALES_Y_LUGARES.md)

| Paquete candidato | Identificadores | Anillos idénticos | Metadatos de requisitos cambiados |
| --- | ---: | ---: | ---: |
| Irlanda | 153 | 21.100 | 137 |
| España | 8.377 | 25.796 | 8.327 |
| Vaticano | 3 | 1 | 1 |
| Índice mundial de los tres países, solo filas examinadas | 16 | 14.132 | 13 |

Se conservaron todos los identificadores y anillos comparados. El grupo Cork pasa de carecer de requisito generado a 25/50 km. Munster pasa de 70/140 km a 60/120 km en sus metadatos. Vaticano conserva 0,7/1,4 km y pasa a la versión vigente de requisitos. La app ya deriva los requisitos desde la configuración. Los cuatro candidatos tienen manifiesto y hashes propios. Los paquetes que distribuye la aplicación conservan sus bytes y hashes fijados. El índice candidato solo contiene los tres países examinados. [Comparación reproducible](../dist/QA-Fase24/catalog-diff.json) · [Manifiesto de candidatos](../dist/QA-Fase24/geography-candidate/manifest.json)

## Rendimiento

Mediciones en Windows con SQLite de escritorio. Las consultas se alternaron sobre los mismos paquetes y devolvieron las mismas filas. El banco de escritura usa una transacción de prueba con reversión. Los tiempos de SQLite excluyen el puente de React Native, Hermes y el receptor GPS.

| Caso comparado | Mediana anterior | Mediana posterior |
| --- | ---: | ---: |
| Consulta mundial en Cork | 2,810 ms | 1,621 ms |
| Consulta detallada en Cork | 2,994 ms | 2,178 ms |
| Consulta irlandesa en el límite de banda | 4,928 ms | 2,618 ms |
| Consulta detallada en Reus | 1,137 ms | 0,878 ms |
| Consulta española en el límite de banda | 2,263 ms | 1,583 ms |
| Insertar 22 tramos con el mismo índice | 0,0358 ms, 22 sentencias | 0,0120 ms, una sentencia |

| Historial sintético de distancia | Tamaño | Mediana de lectura indexada | Mediana de comparación |
| ---: | ---: | ---: | ---: |
| 10.000 líneas | 999.424 B | 0,119 ms | 0,047 ms |
| 100.000 líneas | 9.617.408 B | 0,099 ms | 0,042 ms |
| 1.000.000 líneas | 96.112.640 B | 0,196 ms | 0,070 ms |

El ensayo de líneas mantiene 22 candidatos locales y dispersa el resto por el mundo. En la tanda mayor, sembrar el historial tomó 13.967 ms y el RSS de Node fue 90.107.904 B. Los tres archivos devolvieron `quick_check=ok`. El banco de lugares concentró parte de los candidatos en la misma zona. En 10.000 y 100.000 lugares, las medianas de consulta y geometría fueron 1,137 y 9,592 ms. El coste local aumenta en la carga concentrada. [SQL antes y después](../dist/QA-Fase24/query-comparison.json) · [Distancia](../dist/QA-Fase24/distance-scale.json) · [Lugares](../dist/QA-Fase24/landmark-spatial.json) · [Catálogos reales](../dist/QA-Fase24/territorial-spatial.json)

El banco integrado midió 100, 1.000 y 10.000 territorios, con 200, 2.000 y 20.000 huellas históricas. La evaluación de la ficha dio **1 ms de mediana** en los tres tamaños, tanto al inicio como al final. Cada tanda de reprocesamiento se cronometró una vez. Los tiempos iniciales fueron 329, 888 y 6.486 ms, frente a 283, 898 y 6.649 ms al final. Los tamaños de SQLite coincidieron en 593.920, 819.200 y 4.366.336 B. La relectura espacial en frío dio medianas de 207, 200 y 200 ms al inicio, y 205, 204 y 205 ms al final. La primera ejecución fue aislada. La última formó parte de toda la suite de Jest. La última tanda de mayor tamaño alcanzó 721,8 MB de RSS del proceso de pruebas, que incluye los casos ejecutados previamente. Las mediciones representan cargas distintas y no permiten atribuir al motor el cambio del RSS. [Banco inicial](../dist/QA-Fase24/unlock-integration-before.json) · [Banco final](../dist/QA-Fase24/unlock-integration-final.json)

## Comprobaciones y alcance

| Entorno | Qué se ejecutó | Resultado |
| --- | --- | --- |
| Windows, TypeScript y Expo | TypeScript, ESLint, validación de dependencias del SDK, Expo Doctor, 19 suites Jest con pruebas de geometría, visitas, distancia, SQLite, catálogo, premios y casos heredados. | 226 pruebas superadas y 20 comprobaciones de Expo Doctor superadas. |
| Windows, Python | Casos comunes de requisitos, cruces, integridad, generación y validación de datos. | 18 pruebas superadas. Los validadores comprobaron 518 archivos publicados entre ambas familias y cuatro archivos candidatos. |
| Emulador Android y SQLite nativo | Instalación de la fase anterior y actualización al APK final. Consulta de Cork y reapertura de la app sin conexión para procesar evidencias antiguas de una estancia reproducida. | Se conservaron las 16 tablas de progreso comparadas y `quick_check=ok` con esquema 13. El lugar quedó con cuatro visitas en vez de tres, conservó la fecha más reciente y su único aviso. Se procesaron las 19 evidencias pendientes y los siete conjuntos de progreso comparados después del reprocesamiento coincidieron. |
| Emulador Android, pantalla de 720 × 1.280 | Inspección de la ficha de Cork antes y después de corregir las columnas para el espacio y el tamaño de letra disponibles. | La superficie de 7.503,94 km² queda en una línea en la captura final. |
| iOS desde Windows | Exportación del paquete Hermes e inspección de la configuración de ubicación. | Se generó el paquete. Quedan pendientes la compilación nativa firmada, la instalación y las pruebas de ejecución en iPhone. |

La prueba Android utilizó una copia de progreso del perfil aislado del emulador y muestras preparadas para la validación. El seguimiento con receptor GPS físico, las estancias reales, el rendimiento de MapLibre en teléfonos y la batería siguen pendientes. El APK se compiló y se comprobó su firma local y su alineación. Su SHA-256 es `B943554E07CDD80F2A1BECEB26518D84EEEC16A19940CFC018C23C404989DD2A`. [APK Android](../dist/Terra-Uncovered-Android-Fase24.apk) · [Resultado de SQLite](../dist/QA-Fase24/android.json) · [Captura inicial](../dist/QA-Fase24/android-cork-before-layout.png) · [Captura corregida](../dist/QA-Fase24/android-cork.png)

Para reproducir la preparación selectiva con las fuentes ya verificadas, sustituye `<cache>` por el directorio de caché local. Los archivos de evidencia generados y los binarios de prueba quedan en `dist`.

```powershell
python -m tools.geography.build_catalog build --offline --cache '<cache>' --countries IRL ESP VAT --output dist/QA-Fase24/geography-candidate
python -m tools.geography.build_catalog validate --output dist/QA-Fase24/geography-candidate
python -m tools.geography.coverage --output dist/QA-Fase24/cobertura-mundial.csv
python -m unittest discover -s tools/geography/tests
```

## Estado y trabajo pendiente

Los bloques 046–049, 051–055 y 093 se comprobaron con pruebas y datos locales. Los bloques 050 y 059 cuentan además con la comprobación correspondiente en emulador Android. El bloque 058 permanece parcial por la cobertura desigual de los lugares comprobados. El bloque 096 sigue aplazado. La ficha de cada bloque detalla el alcance probado y sus límites. [Plan maestro](PLAN_MAESTRO_100_BLOQUES.md#evidencia-local-de-los-trece-bloques-geográficos)

1. Verificar los lugares candidatos que puedan abrir Aventurero en las 880 zonas pendientes. Priorizar áreas, acceso público y procedencia antes de activar la permanencia. Revisar también las 71 zonas sin una referencia válida para Explorador.
2. Completar las fuentes de detalle en las 19 unidades con menos zonas de las previstas y revisar las siete unidades multizona sin capital válida para la vía abreviada. Repetir las pruebas de fronteras y conservar los identificadores al comparar los nuevos paquetes.
3. Medir pasos a pie, en bicicleta y en carretera, estancias y cruces de frontera en Android e iPhone. Incluir pantalla bloqueada, precisión reducida, pérdida de señal y paquetes ausentes. Medir una ruta representativa con muchas huellas cercanas y registrar memoria, consumo y fluidez en ambos sistemas.
