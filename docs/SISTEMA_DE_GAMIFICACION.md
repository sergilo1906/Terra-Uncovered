# Sistema de gamificación de Terra Uncovered

El mapa y el diario conservan las huellas y los recuerdos de las expediciones. El pasaporte aporta hitos legibles y las colecciones ayudan a elegir destinos. La aplicación conserva los premios obtenidos y permite ignorar las metas opcionales. La vista de progreso separa los datos geográficos de las recompensas.

## Qué acredita cada sistema

| Dato | Fuente y regla |
| --- | --- |
| Presencia nacional | `visited_places` histórico y `geography_visits` confirmado para países. El pasaporte agrupa ambas fuentes por identidad cartográfica y conserva la primera fecha conocida. |
| Presencia regional y urbana | `visited_places` conserva los sellos compatibles con versiones anteriores. El nuevo catálogo independiente de regiones sigue disponible desde las fichas y utiliza su propia evidencia gráfica. |
| Desbloqueo propio | `unlock_awards` guarda territorio, fecha y método de fase 24. Un desbloqueo superior modifica la visibilidad del mapa y sus regiones conservan sus objetivos propios. |
| Capital o monumento | `poi_visits` conserva la evidencia de visita. El catálogo mundial identifica las capitales nacionales. Los identificadores equivalentes inequívocos se agrupan y la primera y última fechas permanecen consultables. |
| Superficie física | `statistics.area` acumula las áreas de las celdas únicas mediante los disparadores de `cells`. El motor evita volver a acreditar una celda. La capa de niebla también puede mostrar una recompensa territorial. |
| Superficie revelada | `estimateRevealedArea` combina polígonos de premios. Evita sumar las divisiones cubiertas por el mismo país y une sus contornos. Se consulta bajo demanda y se muestra como aproximación. Si faltan contornos o se superan los límites de cálculo, la estimación queda sin valor. |
| Distancia, récord y actividad | `statistics.meters` y `daily_exploration` reflejan distancia total, distancia diaria máxima, días observados, semanas de lunes a domingo y seguimiento observado. El tiempo suma los tramos GPS aceptados y conserva sus límites de pausa y señal. |
| Distancia nueva | `unlock_distance.millimeters` resume los tramos únicos. `unlock_lines.mm` permite calcularla dentro de un periodo. Su división por 1.000 produce metros. |
| Expediciones | `statistics.trips` conserva el recuento histórico de cierres. `expedition_archive.finished_day` acredita expediciones completadas con muestras para metas, períodos y la expedición completada más larga. Retirar una entrada del diario conserva el archivo de progreso. |
| Objetivos | `personal_goals` guarda periodo, métrica y valor en metros, m² o expediciones. Los recuentos se consultan dentro del día, semana o mes actual. Una meta cumplida se indica en el mismo panel y conserva el progreso geográfico separado. |

Las comparaciones de periodos usan comienzo incluido y final excluido. Los días históricos conservan la fecha local asignada al guardarlos. El cambio de zona horaria actualiza los límites de la vista actual. La evolución temporal refleja sólo períodos fechados y el resumen completo conserva la superficie anterior que carece de fecha individual.

## Colecciones y cobertura

Los países europeos son las entidades clasificadas en Europa en la versión local del atlas. La lista incluye entidades cartográficas y dependencias y su denominador corresponde a ese catálogo. Las capitales europeas muestran una selección parcial de capitales nacionales con área acreditable. Los castillos irlandeses usan los lugares con área pública o exterior del paquete. La colección de Cataluña utiliza lugares acreditables relacionados con `region:ESP:CT` y es independiente del subconjunto Aventurero. Naturaleza e Históricos son colecciones abiertas de visitas registradas en las categorías `nature` y `landscape`, o `history` y `heritage`, respectivamente.

Los conjuntos temporales y de países dependen de la versión de sus datos de referencia. Los catálogos parciales indican su cobertura. Un lugar ya visitado sigue teniendo sus fechas, incluso si su ficha detallada deja de estar disponible. Las colecciones no vuelven a otorgar visitas ni premios.

## Experiencia y rangos

`XP = floor(superficie física confirmada en m² / 1.000)`. La interfaz distingue superficie desconocida y cero confirmado. El progreso mostrado es la fracción del tramo entre el umbral actual y el siguiente. Al llegar al rango máximo la experiencia sigue acumulándose con nuevos descubrimientos. Los diez umbrales y los 52 identificadores de logro existentes se conservan.

| Rango | XP | Superficie física | Corredor recto ideal equivalente |
| --- | ---: | ---: | ---: |
| Principiante | 0 | 0 km² | 0 km |
| Caminante | 100 | 0,1 km² | 1,25 km |
| Explorador | 500 | 0,5 km² | 6,25 km |
| Aventurero | 2.000 | 2 km² | 25 km |
| Cartógrafo | 8.000 | 8 km² | 100 km |
| Viajero | 24.000 | 24 km² | 300 km |
| Pionero | 75.000 | 75 km² | 937,5 km |
| Explorador veterano | 250.000 | 250 km² | 3.125 km |
| Maestro cartógrafo | 700.000 | 700 km² | 8.750 km |
| Explorador legendario | 2.000.000 | 2.000 km² | 25.000 km |

La referencia geométrica usa un corredor de 80 m de ancho, con radio de 40 m, y omite tapas, huecos, precisión y superposiciones. Un kilómetro recto completamente nuevo equivale en ese modelo a 80 XP. Son ejercicios de escala, ajenos a la distancia real de cualquier usuario o a una prescripción de desplazamiento.

| Tiempo desde el inicio | 2 km nuevos por día | 5 km nuevos por día | 50 km nuevos por semana completa |
| --- | ---: | ---: | ---: |
| 1 día | 160 | 400 | — |
| 7 días | 1.120 | 2.800 | 4.000 |
| 30 días | 4.800 | 12.000 | 16.000 |
| 90 días | 14.400 | 36.000 | 48.000 |
| 180 días | 28.800 | 72.000 | 100.000 |
| 365 días | 58.400 | 146.000 | 208.000 |
| 3 años, 1.095 días | 175.200 | 438.000 | 624.000 |
| 5 años, 1.825 días | 292.000 | 730.000 | 1.040.000 |

Como escenarios de transporte, 20 km de espacio completamente nuevo equivaldrían a 1.600 XP en el modelo, y 100 km en otro trayecto, a 8.000 XP. La velocidad no incrementa la recompensa de una misma huella. Una persona que viaja con frecuencia tiene más oportunidades de atravesar terreno nuevo y puede alcanzar antes los rangos medios. En las rutas repetidas el modelo añade cero XP tras el primer recorrido completo. Los escalones muy altos son lentos para el uso peatonal cotidiano. Reducir todos los umbrales cambiaría su significado sin medir antes ese efecto.

## Objetivos, recompensas y accesibilidad

Los objetivos son locales y voluntarios. Las propuestas siguen siendo 50.000 m² diarios, tres expediciones semanales y 1.000.000 m² mensuales. Las millas usan 1.609,344 m y las millas cuadradas 2.589.988,110336 m². El editor admite coma o punto decimal y mantiene el valor exacto al salir sin cambios. Al avanzar el calendario se consulta otro intervalo y se mantiene la meta.

Los indicativos de logro distinguen progreso, requisito alcanzado y desbloqueo persistido. La base guarda la primera fecha y el estado del logro depende de su identificador guardado. Las celebraciones de pantalla se limitan a un cambio nuevo, con movimiento permitido y la aplicación al frente, y se suprimen en los modos de transporte detectados como vehículo, tren o avión. La preferencia háptica local conserva su comportamiento no obligatorio. Los sellos comparten iconos y texto, y las recompensas nacionales mantienen su marca diferenciada.

El atlas personal y el diario ofrecen memoria de lugares y viajes cuando las rutas habituales ya están cubiertas. Un usuario con pocas salidas puede seguir viendo su evolución por periodos y explorar los lugares aún pendientes a su ritmo. En viajes frecuentes, los rangos pueden llegar antes y el valor restante reside en la huella y las colecciones. Faltan pruebas longitudinales para saber si influyen los rangos tardíos, la cobertura local o las colecciones incompletas en el uso real. Las hipótesis que se pueden contrastar en una beta consentida son la comprensión de la primera huella, la percepción del pasaporte tras varios meses y la disposición a volver tras un viaje. Estas hipótesis carecen todavía de tasas medidas.

## Auditoría individual de los 52 logros

La dificultad es una estimación de diseño. Los identificadores antiguos son claves de persistencia y el requisito mostrado se genera a partir del valor vigente. Los logros por celdas cuentan unidades de distintas áreas y resoluciones. Las métricas territoriales de los logros conservan el catálogo histórico de visitas. La cobertura, los ritmos de viaje y el tipo de uso condicionan la dificultad real. Algunos primeros hitos coinciden con la obtención de un sello o con un umbral de rango. Se conservan por compatibilidad y las pantallas presentan el registro y la insignia en sus vistas respectivas.

| ID | Español | Inglés | Categoría | Métrica | Requisito | Dificultad | Coherencia | Decisión |
| --- | --- | --- | --- | --- | ---: | --- | --- | --- |
| `firstKm` | Primer kilómetro | First kilometre | Distancia | metros totales | 1000 m | Inicial | Correcto | Mantener el hito |
| `roverTitle` | Caminante | Wanderer | Distancia | metros totales | 5000 m | Media | Correcto | Mantener el hito |
| `longTrail` | Senda larga | Long trail | Distancia | metros totales | 25.000 m | Media | Correcto | Mantener el hito |
| `hundredKm` | Horizontes lejanos | Distant horizons | Distancia | metros totales | 100.000 m | Alta | Correcto | Mantener el hito |
| `fiveHundredKm` | Pasos de gigante | Giant steps | Distancia | metros totales | 500.000 m | Alta | Correcto | Mantener el hito |
| `thousandKm` | Mil kilómetros | A thousand kilometres | Distancia | metros totales | 1.000.000 m | Muy alta | Correcto | Mantener el hito |
| `firstTitle` | Primeros pasos | First steps | Celdas | celdas únicas | 1 celdas | Inicial | Correcto | Explicar la unidad técnica |
| `scoutTitle` | Rastreador | Trail scout | Celdas | celdas únicas | 125.000 celdas | Alta | Poco comprensible | Conservar la clave. Explicar la unidad técnica |
| `fieldGrid` | Aquí empieza el mapa | Here begins the map | Celdas | celdas únicas | 250.000 celdas | Alta | Poco comprensible | Explicar la unidad técnica |
| `thousandCells` | Mosaico | Mosaic | Celdas | celdas únicas | 500.000 celdas | Muy alta | Poco comprensible | Conservar la clave. Explicar la unidad técnica |
| `fiveThousandCells` | Tras la niebla | Beyond the fog | Celdas | celdas únicas | 1.000.000 celdas | Muy alta | Poco comprensible | Conservar la clave. Explicar la unidad técnica |
| `twentyThousandCells` | Mapa desplegado | The map unfolds | Celdas | celdas únicas | 2.000.000 celdas | Muy alta | Poco comprensible | Conservar la clave. Explicar la unidad técnica |
| `firstCountry` | País de partida | Country of departure | Países | presencias históricas | 1 países | Inicial | Dependiente del catálogo | Indicar la cobertura histórica |
| `twoCountries` | Nuevas fronteras | New borders | Países | presencias históricas | 2 países | Media | Dependiente del catálogo | Indicar la cobertura histórica |
| `fiveCountries` | Cinco países | Five countries | Países | presencias históricas | 5 países | Media | Dependiente del catálogo | Indicar la cobertura histórica |
| `tenCountries` | Pasaporte de explorador | Explorer’s passport | Países | presencias históricas | 10 países | Alta | Dependiente del catálogo | Indicar la cobertura histórica |
| `twentyCountries` | Vuelta al atlas | Around the atlas | Países | presencias históricas | 20 países | Muy alta | Dependiente del catálogo | Indicar la cobertura histórica |
| `fortyCountries` | Sin fronteras | Beyond borders | Países | presencias históricas | 40 países | Muy alta | Dependiente del catálogo | Indicar la cobertura histórica |
| `firstDay` | Día de partida | Departure day | Días | días observados | 1 días | Inicial | Correcto | Mantener el recuento acumulado |
| `sevenDays` | Siete días de campo | Seven field days | Días | días observados | 7 días | Media | Correcto | Mantener el recuento acumulado |
| `thirtyDays` | Días de ruta | Days on the trail | Días | días observados | 30 días | Media | Correcto | Mantener el recuento acumulado |
| `ninetyDays` | Cuaderno de estaciones | Book of seasons | Días | días observados | 90 días | Alta | Correcto | Mantener el recuento acumulado |
| `halfYearDays` | Medio año de ruta | Half a year on the trail | Días | días observados | 180 días | Alta | Correcto | Mantener el recuento acumulado |
| `yearDays` | Un año de exploración | A year of exploration | Días | días observados | 365 días | Muy alta | Correcto | Mantener el recuento acumulado |
| `firstTrip` | Primera expedición | First expedition | Expediciones | expediciones cerradas históricas | 1 expediciones | Inicial | Correcto | Distinguir cierres y expediciones acreditadas |
| `journalBadgeTitle` | Notas de campo | Field notes | Expediciones | expediciones cerradas históricas | 5 expediciones | Media | Correcto | Distinguir cierres y expediciones acreditadas |
| `fifteenTrips` | Diario de ruta | Travel journal | Expediciones | expediciones cerradas históricas | 15 expediciones | Media | Correcto | Distinguir cierres y expediciones acreditadas |
| `fiftyTrips` | Cincuenta partidas | Fifty departures | Expediciones | expediciones cerradas históricas | 50 expediciones | Alta | Correcto | Distinguir cierres y expediciones acreditadas |
| `hundredTrips` | Archivo de viajes | Journey archive | Expediciones | expediciones cerradas históricas | 100 expediciones | Alta | Correcto | Distinguir cierres y expediciones acreditadas |
| `twoHundredTrips` | Crónicas del atlas | Atlas chronicles | Expediciones | expediciones cerradas históricas | 200 expediciones | Muy alta | Correcto | Distinguir cierres y expediciones acreditadas |
| `firstArea` | Primer kilómetro cuadrado | First square kilometre | Superficie | área física única | 1.000.000 m² | Inicial | Correcto | Conservar la clave. Mantener el área física como requisito |
| `quarterKm` | Tierra a la vista | Land in sight | Superficie | área física única | 2.000.000 m² | Media | Correcto | Conservar la clave. Mantener el área física como requisito |
| `atlasTitle` | Cartógrafo | Cartographer | Superficie | área física única | 5.000.000 m² | Media | Correcto | Conservar la clave. Mantener el área física como requisito |
| `fiveKmArea` | Atlas de bolsillo | Pocket atlas | Superficie | área física única | 20.000.000 m² | Alta | Correcto | Conservar la clave. Mantener el área física como requisito |
| `twentyFiveKmArea` | Tierra ganada | Uncovered lands | Superficie | área física única | 75.000.000 m² | Alta | Correcto | Conservar la clave. Mantener el área física como requisito |
| `hundredKmArea` | Gran atlas | Grand atlas | Superficie | área física única | 250.000.000 m² | Muy alta | Correcto | Conservar la clave. Mantener el área física como requisito |
| `firstRegion` | Primer sello regional | First regional stamp | Regiones | presencias históricas | 1 regiones | Inicial | Dependiente del catálogo | Conservar la distinción con desbloqueos |
| `regionalCrossing` | De una región a otra | Across regions | Regiones | presencias históricas | 2 regiones | Media | Dependiente del catálogo | Conservar la distinción con desbloqueos |
| `regionalNotes` | Cuaderno de regiones | Regional field notes | Regiones | presencias históricas | 5 regiones | Media | Dependiente del catálogo | Conservar la distinción con desbloqueos |
| `regionalAtlas` | Atlas regional | Regional atlas | Regiones | presencias históricas | 15 regiones | Alta | Dependiente del catálogo | Conservar la distinción con desbloqueos |
| `firstCity` | Primer sello urbano | First city stamp | Ciudades | presencias históricas | 1 ciudades | Inicial | Dependiente del catálogo | Indicar cobertura urbana |
| `threeCities` | Tres plazas | Three town squares | Ciudades | presencias históricas | 3 ciudades | Media | Dependiente del catálogo | Indicar cobertura urbana |
| `tenCities` | Callejero de viaje | City atlas | Ciudades | presencias históricas | 10 ciudades | Media | Dependiente del catálogo | Indicar cobertura urbana |
| `twentyCities` | Escalas urbanas | Urban stopovers | Ciudades | presencias históricas | 20 ciudades | Alta | Dependiente del catálogo | Indicar cobertura urbana |
| `twoWeeks` | Vuelta al camino | Back on the trail | Semanas | semanas con días observados | 2 semanas | Inicial | Correcto | Conservar semanas acumuladas |
| `fourWeeks` | Cuatro semanas de campo | Four field weeks | Semanas | semanas con días observados | 4 semanas | Media | Correcto | Conservar semanas acumuladas |
| `twelveWeeks` | Constancia en ruta | Steady explorer | Semanas | semanas con días observados | 12 semanas | Media | Correcto | Conservar semanas acumuladas |
| `yearWeeks` | Calendario de campo | Field calendar | Semanas | semanas con días observados | 52 semanas | Alta | Correcto | Conservar semanas acumuladas |
| `journey10` | Más allá del horizonte | Beyond the horizon | Travesías | máxima expedición terminada con GPS | 10.000 m | Inicial | Correcto | Mantener el récord por expedición |
| `journey40` | Jornada larga | A long journey | Travesías | máxima expedición terminada con GPS | 40.000 m | Media | Correcto | Mantener el récord por expedición |
| `journey120` | De lejos | From afar | Travesías | máxima expedición terminada con GPS | 120.000 m | Media | Correcto | Mantener el récord por expedición |
| `journey300` | Gran travesía | Grand crossing | Travesías | máxima expedición terminada con GPS | 300.000 m | Alta | Correcto | Mantener el récord por expedición |
