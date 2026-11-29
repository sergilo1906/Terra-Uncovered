# Fase 13 · Capitales, ciudades de referencia y lugares emblemáticos

Terra Uncovered ofrece fichas de lugares reales y registra visitas durante una expedición. El GPS y la cámara siguen caminos distintos. Una consulta, un toque en un sello o un movimiento del mapa no escriben una visita. La niebla sigue respondiendo a las huellas GPS de 40 m. Las visitas quedan disponibles para el futuro desbloqueo territorial.

## Uso

Abre **Lugares por descubrir** desde el panel desplegable del mapa. También puedes tocar un sello para abrir su ficha. Los filtros usan distancia en línea recta de 5, 25 o 100 km, categoría, territorio y estado. Una ficha indica cuánto tiempo de GPS válido requiere, si ya se visitó y si es solo informativa. **Localizar en el mapa** centra la cámara. El atlas agrupa sellos próximos hasta que amplías la zona. Los sellos verdes indican visitas confirmadas.

**Ajustes → Catálogos** permite elegir el detalle de territorios o de lugares. El atlas incluye el índice mundial y los paquetes de Irlanda y España. Para ampliar otro país, copia su archivo SQLite desde [catálogos de lugares](../catalogs/landmarks/) y ábrelo desde Archivos. La app también permite una URL HTTPS directa al archivo exacto tras tu confirmación. Para este repositorio privado, la descarga autenticada en GitHub y la importación desde Archivos son el flujo directo. Puedes navegar y registrar visitas sin conexión.

## Fuentes y licencias

| Fuente | Uso | Licencia |
| --- | --- | --- |
| [GeoNames](https://www.geonames.org/export/) | Capitales, sedes administrativas, población y puntos geográficos clasificados. Se transformaron y filtraron los extractos del 28 de noviembre de 2026. | CC BY 4.0. Atribución a GeoNames. |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access) | Identificadores, coordenadas, nombres y declaraciones de patrimonio. Consultas acotadas por categoría o por identificadores concretos, con caché y huella SHA-256. | CC0. |
| [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) | Áreas urbanas y datos de referencia reutilizados de la fase territorial. | Dominio público. |
| Sitios institucionales | Revisión de acceso y roles específicos. Las fichas contienen referencias de origen. | Se reutilizaron datos factuales. |

Las menciones a patrimonio mundial proceden de declaraciones de Wikidata. OpenStreetMap conserva su atribución en el atlas, donde se utiliza como cartografía base vía OpenFreeMap. Los paquetes de lugares contienen datos estructurados y los iconos son originales. El archivo [sources.json](../tools/geography/landmarks/sources.json) identifica los extractos y [curated.json](../tools/geography/landmarks/curated.json) documenta las comprobaciones concretas.

## Cómo se genera

1. `data.py` extrae registros de los archivos fijados, filtra coordenadas y clasifica las fichas en ciudades, historia, arquitectura, cultura, naturaleza, paisajes y patrimonio. La deduplicación prioriza identificadores estables y contrasta nombres traducidos, clase y separación geográfica. Conserva las fuentes del registro fusionado.
2. `selection.py` hace una búsqueda sobre los polígonos de fase 12. Una coordenada puede pertenecer a municipio, provincia, región, gran zona y país. Las disputas se excluyen de la adjudicación. Las ciudades se distinguen por su papel administrativo o de referencia; una referencia del juego no se presenta como capital oficial.
3. La selección suma evidencia de la fuente, revisión, categoría, patrimonio y enlaces lingüísticos. Favorece nuevas categorías, subdivisiones y separación geográfica. Los pesos y máximos están en [config.json](../tools/geography/landmarks/config.json). El número de zonas con objetivos depende de la evidencia disponible. Los requisitos publicados se acotan a la cantidad de lugares confirmables, y los territorios pendientes conservan la vía por distancia prevista en su configuración.
4. `export.py` genera `places`, `visit_areas`, `targets`, `territory_rules` y el índice espacial público. El generador exporta por país, grupo de países, mundo o territorio concreto mediante su ID de fase 12. Para filtrar un solo territorio indica también su país y usa un directorio de salida aparte.

Para la mayoría de capitales, el código oficial actual de GeoNames prevalece sobre referencias antiguas. Sudáfrica conserva Pretoria, Ciudad del Cabo y Bloemfontein con sus tres papeles. Sucre cuenta como capital constitucional de Bolivia; La Paz se identifica como sede de gobierno. Andorra la Vella conserva el ID cartográfico de fase 12. [Gobierno de Sudáfrica](https://www.gov.za/about-sa/south-africas-provinces) · [Constitución de Bolivia](https://diputados.gob.bo/wp-content/uploads/2025/05/constitucion-politica.pdf)

```powershell
python -m pip install -r tools/geography/requirements.txt
python -m tools.geography.landmarks.build download --cache .geography-cache/landmarks
python -m tools.geography.landmarks.build build --offline --cache .geography-cache/landmarks --mobile assets/landmarks
python -m tools.geography.landmarks.build build --offline --countries ESP --territory region:ESP:CT --output .geography-cache/pilot
python -m tools.geography.landmarks.build validate
python -m unittest discover -s tools/geography/tests -v
python -m tools.geography.landmarks.benchmark
```

El constructor comprueba el SHA-256 de cada fuente y reutiliza los archivos válidos. Conserva una copia de los extractos fijados para reproducir la misma edición en el futuro. Cuando GeoNames actualiza sus enlaces, un archivo de otra fecha requiere actualizar el manifiesto y validar una edición nueva. Los paquetes distribuidos tienen versión, tamaño y SHA-256. Los tres archivos móviles reproducen los paquetes con el mismo hash.

## Visitas, GPS y conservación

El motor usa círculos construidos en metros sobre WGS84 para exteriores y ciudades sin polígonos fiables. En las ciudades con geometría urbana, recorta el área al tejido urbano. Los puntos exteriores automáticos requieren un entorno urbano conocido. Un castillo de acceso restringido, un parque sin punto de acceso revisado o una localidad histórica sin área representativa se publica con ficha informativa. Los accesos y horarios pueden cambiar.

| Tipo | Permanencia configurada |
| --- | ---: |
| Monumento elegible | 3 min |
| Capital o ciudad de referencia | 10 min |
| Localidad histórica con área o espacio natural elegible | 4 min |

Expo Location y Task Manager alimentan un solo flujo de posiciones en iOS y Android. Se requieren siete lecturas como mínimo, precisión de hasta 22 m y pertenencia al interior del área con margen de precisión hacia dentro. Una lectura separada más de 27 segundos de la anterior no añade el intervalo al total. Se tolera un corte corto y, tras 65 segundos, se reinicia la evidencia provisional. La velocidad, el desplazamiento entre lecturas y la altitud fiable cuando existe ayudan a descartar carreteras, saltos y sobrevuelos. El perfil Ahorro de batería necesita movimiento suficiente para recibir nuevas muestras. El sistema operativo decide la entrega en segundo plano y tras suspender el proceso.

SQLite v9 añade cuatro tablas. `poi_evidence` guarda las muestras reales pendientes de comprobar. `poi_candidates` conserva el tiempo acreditado durante una interrupción. `poi_visits` reúne primera y última visita, permanencia total, número de visitas y asociaciones territoriales. `poi_events` genera un único aviso inicial por lugar. Una visita posterior requiere evidencia nueva y una separación de al menos 30 minutos. Los avisos se consultan dentro de la aplicación, pueden desactivarse y la alerta destacada queda oculta durante una expedición. La simulación no puede crear sellos personales.

Si falta detalle de un país, el índice mundial sigue funcionando. Las lecturas pendientes se reprocesan al instalar el paquete correspondiente. La actualización conserva las visitas de lugares ausentes del catálogo nuevo. Las equivalencias inequívocas se registran en el manifiesto. Las copias cifradas incluyen los sellos, y el borrado completo elimina las observaciones personales. El servidor cartográfico puede recibir peticiones de teselas visibles según los ajustes de red; el detector consulta exclusivamente los paquetes locales.

## Resultados del catálogo

| Ámbito | Capitales | Referencias | Lugares emblemáticos | Con área de visita | Territorios con objetivos | Territorios pendientes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Irlanda | 1 | 58 | 269 | 16 | 12 | 126 |
| España | 1 | 3.598 | 2.651 | 582 | 323 | 8.005 |
| Mundo | 222 | 6.568 | 19.297 | 3.848 | 1.468 | 13.608 |

El mundo abarca 258 entradas territoriales del atlas y 27.936 fichas en los paquetes de país. El proceso eliminó 6.450 duplicados. El índice mundial ocupa cerca de 2,9 MB y el conjunto de lugares 37,1 MB. El [informe automático por país](../catalogs/landmarks/LUGARES.md) contiene los valores completos.

En Irlanda, English Market y St. Fin Barre’s Cathedral tienen áreas de visita. Blarney Castle, Charles Fort, Cobh, Kinsale, Mizen Head y Gougane Barra tienen fichas. Blarney y Charles Fort requieren entrada al recinto. Cobh y Kinsale están pendientes de una geometría urbana adecuada. [English Market](https://www.corkcity.ie/en/english-market/information/information/) · [Blarney Castle](https://blarneycastle.ie/plan-your-visit/) · [Charles Fort](https://heritageireland.ie/visit/places-to-visit/charles-fort-military-fortress/)

En España se verificó que la Sagrada Familia pertenece al municipio de Barcelona, su provincia, Cataluña, la zona noreste y España. Se incluyeron el Anfiteatro de Tarragona, el Monasterio de Montserrat, la Seu Vella, el Delta del Ebro y Casa Navàs, entre otros. Casa Navàs se ofrece como ficha informativa. [Sagrada Familia](https://sagradafamilia.org/en/how-to-get) · [Casa Navàs](https://casanavas.cat/ca/)

## Rendimiento medido en Windows

La medición ejecuta 240 consultas espaciales por conjunto. Incluye SQLite y el cálculo de pertenencia sobre polígonos en Python. Los conjuntos sintéticos concentran parte de sus lugares en una zona pequeña para forzar varios candidatos. La memoria corresponde a asignaciones de Python durante la consulta.

| Lugares sintéticos | Archivo | Mediana | P95 | Pico Python |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 365 kB | 0,169 ms | 0,221 ms | 6,64 KiB |
| 10.000 | 3,28 MB | 0,784 ms | 1,196 ms | 5,41 KiB |
| 100.000 | 33,56 MB | 9,94 ms | 13,98 ms | 5,53 KiB |

La mediana sobre los paquetes reales fue 0,169 ms en Irlanda, 0,143 ms en España y 0,170 ms en el índice mundial, usando una muestra pequeña de coordenadas fijas. El atlas consulta la vista ya estabilizada y limita los sellos a 24, 42 o 90 según el zoom. Los grupos se dibujan con anillos. A escala de calle, hasta 16 sellos cercanos usan pictogramas locales con nombre accesible. Quedan por medir la batería, la memoria del proceso móvil y los fotogramas en teléfonos físicos.

## Comprobaciones y cobertura

Las pruebas automatizadas cubren conservaciones de SQLite, agrupación de equivalencias, permanencia, pérdida de señal, muestras imprecisas, velocidad, altitud, múltiples asociaciones territoriales, validación de archivos y capitales múltiples. Los desbloqueos territoriales mediante estas visitas corresponden a la fase 14. Las zonas con geometrías o accesos insuficientemente documentados requieren revisión de fuentes.

- Pasaron 99 pruebas Jest, 17 de Python, TypeScript, ESLint y 20 comprobaciones de Expo Doctor. Se verificaron 259 archivos públicos de lugares y otros 259 de límites. La auditoría de npm de dependencias de producción informó de cero vulnerabilidades en esta ejecución.
- En Android 16, la migración de SQLite v8 a v9 conservó 2.406 celdas, 266 puntos, 15 logros y un marcador del perfil de pruebas. El emulador recibió posiciones de English Market durante una expedición Equilibrada con la pantalla apagada y en modo avión. Un paso breve produjo cero eventos. Con 184,6 segundos acreditados se guardó una visita y un evento, con cuatro asociaciones territoriales. Al volver al atlas, la pantalla de lugares mostró 1 de 3 objetivos confirmados en Munster. SQLite devolvió `ok`.
- Gradle generó el APK para arm64-v8a y x86_64. Se comprobaron la firma local y los hashes de los seis archivos SQLite incorporados. El bundle Hermes de iOS contiene los mismos archivos y Expo declara el modo de ubicación en segundo plano. La instalación firmada y el registro GPS en un iPhone quedan pendientes.

La revisión del 29 de noviembre comparte la cola de procesamiento de límites y lugares. Al abrir o reanudar la app se procesan los lotes acumulados hasta agotar las muestras disponibles o encontrar un catálogo que falta. Cada actualización GPS en segundo plano procesa un lote por cola. Las pruebas de SQLite cubren la recuperación de varios lotes, el procesamiento concurrente y la generación de un solo evento por lugar. Las pruebas del diario y las estadísticas usan las mismas consultas que las pantallas.

En esta revisión pasaron 100 pruebas Jest, 17 de Python, TypeScript, ESLint y 20 comprobaciones de Expo Doctor. Tras instalar el APK sobre el perfil de pruebas de Android 16 y abrir el mapa, SQLite mantuvo sus 2.524 celdas, 293 puntos de ruta, 15 logros, un marcador y una visita. La comprobación de integridad devolvió `ok`. Se generó el bundle Hermes de iOS.
