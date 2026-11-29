# Fase 12 · Generador geográfico mundial

Terra Uncovered identifica países, zonas de exploración y las divisiones disponibles mediante polígonos locales. El catálogo es público y se guarda aparte de los datos personales. Los países y regiones del pasaporte anterior conservan sus identificadores y fechas. Las nuevas observaciones quedan disponibles para las reglas de desbloqueo de una fase posterior.

## Punto de partida y restauración

Se buscó `FASE_11_ARQUITECTURA.md` en los proyectos locales. La revisión se basó en el código existente de GPS, en los índices del pasaporte y en la base SQLite v7. El generador reutiliza Expo SQLite y los puntos que ya registra la expedición. Se guardaron el árbol editable y el APK previo en `%LOCALAPPDATA%\TerraUncoveredToolchain\geography-phase12\before-phase12.tar.gz` y `before-phase12.apk`. Los archivos de restauración contienen el proyecto y el APK, sin historial personal.

## Fuentes y licencias

| Datos usados | Fuente, cobertura y licencia |
| --- | --- |
| Países, dependencias y disputas | Natural Earth 1:10m, 5.1.1, dominio público. Es la base mundial y una generalización cartográfica. [Países](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/) · [Licencia](https://www.naturalearthdata.com/about/terms-of-use/) |
| Divisiones de la mayor parte del mundo | Natural Earth Admin 1, 1:10m, 5.1.1, dominio público. El nivel y el tipo reflejan la organización que representa la fuente. [Estados y provincias](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) |
| Ciudades de referencia provisionales | Puntos poblados de Natural Earth 5.1.2. Conserva por separado las banderas de capital y las cifras de población del conjunto. Estas cifras tienen la vigencia del conjunto de origen. [Lugares poblados](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) |
| Irlanda | Tailte Éireann, vía geoBoundaries gbOpen gb80, ADM0, ADM1 y ADM2, año representado 2024, CC BY 4.0. Contiene datos del Gobierno de Irlanda adaptados por Terra Uncovered. Se conservan las unidades urbanas de la fuente y se deriva County Cork excluyendo Cork City. [geoBoundaries](https://www.geoboundaries.org/api) |
| España | geoBoundaries gb80, con datos de IGN y del Registro Central de Cartografía para comunidades y municipios, años representados 2017–2018, CC BY 4.0. La capa de provincias se redistribuye con atribución al INE según sus términos de reutilización. [geoBoundaries](https://www.geoboundaries.org/api) · [Términos del INE](https://www.ine.es/aviso_legal/) |
| Comarcas catalanas | ICGC, capa de divisiones administrativas 1:5.000, obtenida el 28 de noviembre de 2026. CC BY 4.0. La geometría se adapta al formato del catálogo. [ICGC](https://www.icgc.cat/es/Geoinformacion-y-mapas/Datos-y-productos/Geoinformacion-cartografica/Divisiones-administrativas) |
| Vaticano | Contorno de Wikimedia Commons redistribuido por geoBoundaries gb80, año 2017, dominio público. Ajusta el hueco correspondiente de la geometría italiana de Natural Earth. [geoBoundaries](https://www.geoboundaries.org/api) |
| Australia, Canadá y Sudáfrica | geoBoundaries gb80 con fuentes de ABS (2022, CC BY 4.0), Statistics Canada (2022, licencia abierta), y Municipal Demarcation Board/OCHA ROSEA (2020, CC BY 3.0 IGO). Canadá usa regiones económicas delimitadas por Statistics Canada, identificadas como unidades estadísticas. [ABS](https://www.abs.gov.au/website-privacy-copyright-and-disclaimer#copyright-and-creative-commons) · [Statistics Canada](https://www.statcan.gc.ca/en/terms-conditions/open-licence) · [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/) |

`tools/geography/config/sources.json` fija el archivo, URL, versión, autoría, licencia, tamaño máximo y SHA-256 de cada fuente. La generación final utilizó los archivos originales ya verificados en la caché. OpenStreetMap continúa aportando datos al mapa visual a través de OpenFreeMap. Wikidata sirve de identificador cuando Natural Earth lo incluye. Las consultas del catálogo funcionan sin consultar ninguno de estos servicios.

Los límites nacionales y administrativos pueden diferir al provenir de fechas y escalas distintas. Para el mosaico de juego, el generador recorta los grupos al país y mide los restos. Las geometrías administrativas mantienen su procedencia. Los lagos y huecos que representa el contorno se conservan. La superficie calculada depende de la hidrografía de la fuente y tiene diferencias respecto a una cifra oficial de superficie terrestre que descuente todas las aguas interiores.

## Preparación en Windows

Abre la raíz del proyecto en Visual Studio Code. El generador se ejecutó con Python 3.13.12 x64. Shapely valida los polígonos, PyProj calcula superficies y distancias WGS84, PyShp lee los Shapefiles y la biblioteca estándar se ocupa de HTTP, caché, JSON y SQLite. NumPy y Certifi se fijan por reproducibilidad. No se necesita GeoPandas, GDAL ni un servidor de bases de datos.

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r tools/geography/requirements.txt
.\.venv\Scripts\python.exe -m tools.geography.build_catalog download
.\.venv\Scripts\python.exe -m tools.geography.build_catalog build --offline --countries IRL ESP --output catalogs/examples
.\.venv\Scripts\python.exe -m tools.geography.build_catalog build --offline --mobile assets/geography
.\.venv\Scripts\python.exe -m tools.geography.build_catalog update --offline --countries IRL --mobile assets/geography
.\.venv\Scripts\python.exe -m tools.geography.build_catalog maps
.\.venv\Scripts\python.exe -m tools.geography.build_catalog validate
.\.venv\Scripts\python.exe -m unittest discover -s tools/geography/tests -v
.\.venv\Scripts\python.exe -m tools.geography.benchmark
```

Los comandos admiten `--cache` para usar otra carpeta y `--countries` para uno o varios códigos. Usa una carpeta de salida separada para subconjuntos. Con `--offline` falta la fuente si no está en caché o cambia el hash. El endpoint del ICGC es mutable. Para reproducir la versión con exactitud hay que conservar su respuesta original. Una actualización de fuente implica revisar su licencia y cobertura, fijar su nuevo hash y volver a validar los casos de control.

`update` sustituye los paquetes indicados de la versión actual y reconstruye el índice mundial. Se conserva la información de los demás países. Si cambian los miembros de una zona, la publicación requiere su equivalencia en `rules.json`. `maps` vuelve a dibujar los SVG con los catálogos exportados.

## Cómo se generan las zonas

1. `prepare.py` convierte los insumos a WGS84 y conserva los identificadores y atributos disponibles. `geometry.py` valida anillos, huecos e islas y calcula las áreas de referencia sobre el elipsoide WGS84.
2. `zones.py` aplica los umbrales de superficie y crea un grafo de divisiones con frontera compartida. Da prioridad a unir vecinos por superficie conjunta y longitud de frontera. Si no hay aristas, usa la distancia geodésica entre puntos representativos. Las excepciones de Irlanda y España agrupan límites oficiales del catálogo por conjuntos explícitos.
3. Cuando existen niveles inferiores compatibles, se subdivide primero una región grande que esté cubierta suficientemente por ellos. Se conserva la región superior como entidad independiente. El umbral de cobertura evita introducir divisiones allí donde la fuente inferior deja extensiones amplias sin geometría.
4. Se recortan las zonas a la geometría nacional. Los restos del desacuerdo entre fuentes se documentan y se asignan como piezas enteras a la zona vecina. Se comprueban huecos, solapamientos, superficie fuera del país y geometría.
5. Cada zona busca una ciudad compatible con su polígono. Se prioriza un nombre documentado para las excepciones y luego las banderas administrativas y población de Natural Earth. Si no hay una ciudad en la fuente, la referencia queda pendiente. La accesibilidad y el valor cultural requieren validación local posterior.

| Área máxima de referencia en km² | Zonas objetivo |
| ---: | ---: |
| 1.000 | 1 |
| 10.000 | 2 |
| 50.000 | 3 |
| 100.000 | 4 |
| 250.000 | 5 |
| 500.000 | 6 |
| 1.000.000 | 8 |
| 3.000.000 | 12 |
| 7.000.000 | 16 |
| Por encima de 7.000.000 | 24 |

País, zona y región pueden tener distintos niveles y relaciones. `config/rules.json` fija las alternativas con lugares emblemáticos, referencia y kilómetros, y distancia sola. Las distancias de territorios pequeños se acotan por superficie. El país usa el número **real** de zonas y admite el umbral de dos tercios con capital o todas las zonas. Si tiene una zona, esa única zona basta. Estos datos preparan las reglas. El GPS registra observaciones y el motor de concesión de desbloqueos queda para una fase posterior.

## Identificadores y cambios futuros

`country:ESP`, `zone:IRL:MUNSTER`, `region:ESP:CT` y `comarca:ESP:08` usan claves independientes de la traducción. Cuando hay código ISO, de la administración o de Wikidata, se reutiliza. Las demás entidades conservan el ID del conjunto fijado. Un proveedor distinto puede requerir una tabla de equivalencias. Al regenerar sobre una publicación anterior, el generador exige una equivalencia explícita si cambia una zona o su lista de divisiones. El manifiesto incorpora las equivalencias. El historial original de observaciones mantiene la clave y versión que recibió al registrarse.

Hay dependencias y unidades disputadas en Natural Earth. La tabla de países identifica la unidad **cartográfica**, con ISO nulo cuando la fuente carece de código. Su inclusión no decide soberanía. Se conserva una capa independiente de disputas. En Ceuta y Melilla el diagnóstico puede devolver la administración según el catálogo y marcar la disputa. Un resultado geopolíticamente ambiguo queda fuera del registro territorial automático. Las islas, los enclaves y los territorios de ultramar se basan en las piezas de sus fuentes. El campo continente usa la clasificación de la unidad Natural Earth, que puede ser política y agrupar territorios de varios continentes. [Política de Natural Earth sobre límites disputados](https://www.naturalearthdata.com/about/disputed-boundaries-policy/)

## Formato móvil y funcionamiento sin conexión

- `world.db` guarda metadatos, contornos nacionales indexados, disputas y geometrías simplificadas de países y zonas para el dibujo. Las formas de diagnóstico no se usan para clasificar el GPS.
- Cada paquete nacional SQLite guarda las divisiones, las zonas completas, las referencias, las relaciones y los anillos binarios. SQLite evita parsear un GeoJSON mundial y es común a Android e iOS. El índice reduce la consulta a bandas de latitud y cajas candidatas. La pertenencia se determina con los anillos y sus huecos.
- La app incluye el mundo, Irlanda y España. En **Perfil y ajustes → Catálogos territoriales**, se puede instalar un archivo del mismo manifiesto desde Archivos o una URL HTTPS directa. Se muestra el tamaño y se pide confirmación antes de descargar. La URL es opcional y puede apuntar a cualquier copia idéntica alojada por quien distribuye el catálogo. El hash y la cabecera se verifican antes de usar un archivo nuevo. Solo se abre el paquete del país consultado.
- El cálculo se ejecuta tras guardar las muestras GPS aceptadas, también cuando Expo Task Manager recibe posiciones en segundo plano. Se reutiliza una detección reciente lejos de fronteras y se vuelve a consultar cerca de ellas. El radio de incertidumbre distingue fronteras, coordenadas en el agua y señales imprecisas. El antimeridiano se consulta por ambos lados. Solo se ignora un corte interno si el mismo ID continúa al otro lado.
- Sin paquete nacional, la aplicación conserva lo descubierto por el GPS y encola referencias a sus puntos de ruta para revisarlas al instalar el archivo. SQLite v8 conserva celdas, expediciones, marcadores, preferencias y logros de v7. El nuevo índice territorial no modifica la niebla. Borrar una ruta también borra sus pendientes; borrar el progreso elimina las observaciones personales.

El catálogo y las fotos de diagnóstico no incluyen historial. No se transmiten latitud, longitud ni rutas al proveedor de un archivo. Las peticiones del mapa visual siguen siendo independientes.

## Irlanda, España e inspección visual

Irlanda se divide en Munster, Leinster, Connacht y la parte de Úlster dentro de la República. En Cork City se detectan el municipio urbano, la agrupación de juego Cork y Munster. County Cork se detecta fuera de la ciudad. En Belfast se detecta el Reino Unido. Los condados tradicionales y las unidades administrativas de la fuente están distinguidos por metadatos.

España queda en ocho zonas. Cataluña sigue siendo una entidad propia dentro del Nordeste. Reus devuelve municipio, Baix Camp, provincia de Tarragona, Cataluña, Nordeste y España. El catálogo incluye las islas y conserva Ceuta y Melilla en su capa administrativa, con la marca de disputa de Natural Earth en la identificación. El resultado no concede XP ni desbloqueos.

| País | Superficie de la fuente | Zonas | Divisiones en el paquete |
| --- | ---: | ---: | --- |
| Irlanda | 70.280,526 km² | 4 | 26 condados, 3 ciudades, 103 distritos y 1 agrupación de Cork |
| España | 506.019,376 km² | 8 | 19 comunidades o ciudades autónomas, 52 unidades provinciales, 8.205 municipios y 43 comarcas |

- [Irlanda](../catalogs/geography/diagnostics/IRL.svg) · [España](../catalogs/geography/diagnostics/ESP.svg) · [Estados Unidos](../catalogs/geography/diagnostics/USA.svg)
- [Vaticano](../catalogs/geography/diagnostics/VAT.svg) · [Japón](../catalogs/geography/diagnostics/JPN.svg) · [Rusia](../catalogs/geography/diagnostics/RUS.svg)

En una development build, el botón **Diagnóstico territorial** de Ajustes abre la vista MapLibre. Muestra las regiones, zonas, superficies, referencias e identificadores. Para el país del último punto GPS también indica la detección y sus ambigüedades. Las capas de inspección usan colores de laboratorio y la vista de producción mantiene el estilo del atlas.

## Catálogo mundial y validación

La [tabla de países generada automáticamente](../catalogs/geography/PAISES.md) detalla superficie, objetivo, zonas reales, divisiones y estado. El [manifiesto](../catalogs/geography/manifest.json) contiene versiones, licencias, hash, tamaño por paquete y resumen. `limited-administration` indica que hay una partición del país con menos zonas de las solicitadas, debido a falta de divisiones inferiores compatibles. `pending` identifica un error de generación que requiere revisión.

El catálogo final contiene **258 unidades cartográficas, 1.189 zonas y 13.629 divisiones**. 239 unidades alcanzaron el objetivo y 19 quedaron con cobertura administrativa limitada. Se generó un paquete para cada unidad. Quedaron 110 zonas sin una referencia urbana en el conjunto disponible. Los paquetes suman 141.565.952 bytes (135,0 MiB), con aproximadamente 74 MiB incorporados en la app.

La generación base tardó 499,79 s en Windows con las fuentes ya verificadas en disco. La inspección de los mapas detectó polígonos sin administración declarada que quedaban como si fueran divisiones. Se conservaron como parte de sus contornos nacionales y se retiraron como unidades administrativas. También se retiró el contorno antiguo que aparecía dentro del Vaticano. La actualización de ocho países recompuso el índice mundial en 18,75 s. Los mapas muestran con una trama las disputas de la fuente.

La validación vuelve a abrir los archivos exportados, verifica hashes y cabeceras, ejecuta `quick_check`, inspecciona el plan de consulta y decodifica los polígonos. Python cubre umbrales, cobertura, zonas deterministas, microestados, archipiélagos, océano y muestras reales de Irlanda, España y otros países. Jest ejercita el mismo lector espacial que usa el móvil, los bordes de meridiano y la migración de datos personales.

Pasaron 12 pruebas en Python, 94 en Jest, TypeScript, lint, la verificación de versiones de Expo y las 20 comprobaciones de Expo Doctor. La validación recorrió 259 bases SQLite. En el emulador Android se actualizó una base v7 con 1.731 celdas, 254 puntos, 12 logros y un marcador. Tras migrar a v8 conservaba los mismos registros. La prueba detectó Cork sin red y con pantalla apagada, las divisiones de Reus y un país con detalle ausente. Instalar el paquete estadounidense desde Archivos reprocesó sus tres posiciones pendientes hasta dejar la cola vacía. La descarga por URL queda disponible con un enlace HTTPS al archivo exacto; se comprobó en dispositivo la instalación desde Archivos.

El APK Android se compiló con Gradle para arm64-v8a y x86_64, con firma local de pruebas. Tras instalar el APK final, se conservaron 2.228 celdas, 263 puntos y 13 observaciones de la prueba anterior. Una nueva ruta sin Internet en Seattle pudo usar el paquete de Estados Unidos ya instalado y dejó la cola vacía. SQLite devolvió `ok`. El bundle de producción iOS incluyó los tres archivos SQLite con hashes coincidentes y la configuración conservó `location` en segundo plano. Quedan pendientes la ejecución en un iPhone firmado y la comprobación del panel MapLibre en una development build. Los seis SVG finales se renderizaron e inspeccionaron en Windows.

| Paquete | Tamaño MiB | Apertura mediana, ms | Consulta mediana / p95, ms | Pico de memoria Python, MiB |
| --- | ---: | ---: | ---: | ---: |
| Mundial | 22,23 | 0,438 | 33,490 / 180,212 | 38,12 |
| Irlanda | 14,47 | 0,246 | 91,516 / 121,831 | 16,91 |
| España | 37,14 | 0,236 | 38,753 / 54,462 | 8,83 |
| Estados Unidos | 1,80 | 0,228 | 2,644 / 12,078 | 3,01 |

Se midieron 25 aperturas y 140 consultas de puntos por paquete en el equipo Windows. La consulta incluye SQLite y la decodificación de los anillos con Python y Shapely. El pico corresponde a las asignaciones de Python durante 30 consultas adicionales. Android e iOS usan JavaScript para comprobar los anillos y una caché de resultados. Las cifras de la tabla describen el ensayo de escritorio.

Los límites simplificados de Natural Earth requieren más cuidado cerca de costas y fronteras. Las divisiones administrativas completas dependen de las fechas, escala y licencia de cada fuente. Quedan para fases posteriores la verificación de capitales y referencias, los lugares emblemáticos, la atribución definitiva de listas de progreso y las mediciones de batería en dispositivos físicos.
