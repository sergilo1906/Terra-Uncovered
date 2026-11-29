# Fase 14 · Motor de desbloqueo territorial

## Base del proyecto y restauración

Se partió de `a1896ca`. El [informe de la fase 12](FASE_12_GENERADOR_GEOGRAFICO.md) describe 258 entidades nacionales y 1.189 zonas. El [de la fase 13](FASE_13_CAPITALES_Y_LUGARES.md) documenta las fichas, las geocercas de visita y las fuentes de capitales y referencias. Los paquetes SQLite y el código confirman que Cork City, County Cork y Cork tienen tres identificadores distintos. Cataluña está registrada como `region:ESP:CT`. El informe independiente de la fase 11 no apareció en el proyecto. Se contrastó su arquitectura territorial con las migraciones, los identificadores y las relaciones que usa la aplicación.

El punto de restauración local contiene `before-phase14.tar.gz` y `before-phase14.apk` en `%LOCALAPPDATA%\TerraUncoveredToolchain\geography-phase14`. El SHA-256 del código es `8e19b6cea53236f068a11d27826a199566d54e54c277cdab52d6c697f7b473a2`. Se conserva también la referencia Git local a `a1896ca`.

## Cómo funciona

| Evidencia | Qué representa | De dónde sale |
| --- | --- | --- |
| Exploración física | Huellas y superficie visitadas | Posiciones precisas verificadas, celdas H3 y trazos permanentes |
| Visitas | Permanencia acreditada en capitales, referencias o lugares | Geocercas y tiempos del catálogo de la fase 13 |
| Desbloqueos | Recompensas visuales permanentes | Reglas evaluadas sobre distancia nueva y visitas verificadas |

`src/unlock/rules.ts` evalúa condiciones sin GPS ni SQLite. `src/unlock/catalog.ts` traduce el catálogo público a objetivos válidos. `src/database/unlockDistance.ts` captura y atribuye distancia nueva por lotes. `src/database/unlocks.ts` evalúa el progreso afectado, concede premios y emite cambios después de confirmar la transacción. Las pantallas hacen consultas de lectura. El GPS de primer y segundo plano conserva el flujo de Expo Location y Task Manager de las fases anteriores. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

La exploración automática se activa desde Ajustes con el perfil GPS elegido y su permiso correspondiente. Guarda la expedición de forma automática. Pausar conserva la expedición y detiene el GPS. Finalizar una expedición mientras el modo automático está activo desactiva ese modo. Android e iOS determinan cuándo entregan ubicaciones, en particular tras suspender o forzar la detención de la aplicación.

## Reglas iniciales

Los valores base y los ajustes de esta fase están en `tools/geography/config/rules.json`. `territorialUnlock.version` identifica las reglas efectivas de la app. Los paquetes de las fases 12 y 13 permanecen válidos con su edición original. La app toma sus geometrías y objetivos, y consolida la configuración de distancias de la fase 14.

| Tipo | Aventurero (lugares) | Explorador (referencia y km nuevos) | Viajero (km nuevos) |
| --- | ---: | ---: | ---: |
| Pueblo | 1 | 1 | 2 |
| Ciudad o municipio | 2 | 5 | 10 |
| Comarca o distrito | 2 | 10 | 20 |
| Condado | 3 | 25 | 50 |
| Provincia | 3 | 35 | 70 |
| Región o comunidad autónoma | 3 | 60 | 120 |
| Gran zona nacional | 3 | 40, 60, 80 o 100 | El doble |
| Agrupación de Cork | 3 | 25 | 50 |
| País | Todas las zonas propias, o al menos dos tercios de ellas y una capital nacional válida | | |

Los cortes de superficie de una zona son 10.000, 50.000 y 150.000 km². En territorios pequeños la distancia de Viajero se acota aproximadamente a `2 × √superficie` km con un mínimo de 100 m. La cota de Explorador es la mitad. Un municipio usa los requisitos de pueblo cuando el catálogo acredita una referencia de hasta 5.000 habitantes. La cobertura municipal depende de la fuente disponible en cada país.

Se cuentan únicamente lugares distintos con objetivo y área de visita verificables. En condados, provincias, regiones y zonas de al menos 250 km² se piden dos subdivisiones cuando la selección permite cumplirlo. La agrupación de Cork tiene una excepción explícita porque el catálogo vigente concentra sus objetivos válidos en una misma subdivisión. El requisito de lugares se adapta a los objetivos disponibles en el paquete de país. Con cero objetivos documentados el método queda indisponible. Si faltan referencias válidas, Viajero sigue disponible.

Una sola vía completa basta. Aventurero muestra la menor proporción entre lugares y diversidad cuando ambas condiciones aplican. Explorador combina el requisito de distancia con la referencia acreditada. Viajero compara la distancia nueva con su umbral. El porcentaje general es el máximo de las vías disponibles y los porcentajes incompletos se redondean hacia abajo. En países, la cuenta se obtiene de las zonas vigentes del catálogo. Una sola zona completada basta en países de una zona.

## Distancia nueva y fronteras

Los trazos permanentes contienen un origen solo cuando el motor GPS ha comprobado continuidad, precisión y límites de interpolación. Los tramos válidos se subdividen en piezas geodésicas de hasta 12 m y se conservan con longitud en milímetros. Para cada pieza se consulta el índice H3 de resolución 11 y sus celdas vecinas. H3 localiza candidatos. La longitud se mide sobre el tramo. [Estadísticas de resoluciones H3](https://h3geo.org/docs/core-library/restable/)

Sobre ese conjunto pequeño se compara el centro con el eje de las piezas ya recorridas. Una diferencia lateral de hasta 11 m y una diferencia angular de hasta 45° se consideran el mismo corredor en ambos sentidos. Un cruce perpendicular conserva su distancia nueva. Calles paralelas separadas por menos de la tolerancia pueden compartir crédito. Cuando una pieza cruza justo el final de un tramo conocido, su longitud se decide desde el centro. El error de discretización puede alcanzar aproximadamente media pieza por transición aislada, además de la incertidumbre del GPS y de las curvas intermedias. La distancia total del viaje sigue procediendo del GPS validado. Los tramos rápidos pueden alcanzar 350 m cuando las lecturas llegan en un máximo de 4 s y concuerdan las velocidades calculada y nativa, la precisión y la altitud. Las lecturas más separadas siguen dejando huecos. El filtro adicional de vuelo combina altitud fiable y velocidad. La identificación exacta del transporte cerca de tierra queda fuera del alcance de estas señales.

Cada pieza nueva contribuye una vez a la distancia global. El centro pasa por el mismo buscador geográfico local que se usa para las visitas. Se atribuye por separado al país, zona y subdivisiones confirmadas. Cerca de una frontera, el margen de precisión puede dejar el nivel afectado sin atribución. El catálogo mundial permite acreditar países aunque falte detalle y, cuando el país tiene una única zona, su zona territorial equivalente. Los límites ambiguos y las aguas se conservan como distancia global cuando el tramo GPS es continuo, sin asignar un territorio dudoso.

## Persistencia, actualización y trabajo sin red

SQLite v10 incorpora `unlock_distance` como cursor y total global, `unlock_lines` como trazas nuevas y trabajo pendiente, `unlock_totals` como distancia por territorio, `unlock_place_links` como índice de visitas confirmadas, `unlock_dirty` como cola y `unlock_awards` como recompensa y evento. Las piezas y el cursor se confirman juntos. Atribuir una pieza, actualizar los totales y poner los territorios en cola constituye otra transacción. Así se puede reintentar tras una interrupción. El país solo lee premios propios de sus zonas. Una zona revelada por un padre sigue con sus objetivos y visitas independientes.

La migración incorpora las visitas ya confirmadas y recorre las huellas históricas en lotes al abrir la app. Los segmentos con origen verificable entran en el cálculo. Las bases anteriores con solo celdas o sin continuidad acreditada conservan sus estadísticas originales. El índice de tramo continúa después de borrar una expedición, igual que sus huellas físicas. El borrado del progreso elimina también estas tablas. Las copias cifradas respaldan el estado v10 y se siguen aceptando los formatos v6 a v9. Las equivalencias unívocas conservan el crédito y la fecha anteriores, y una división en varios sucesores conserva el premio histórico bajo su ID original.

Con el catálogo instalado, el motor funciona sin Internet. Con detalle pendiente, persiste las piezas para atribuirlas al instalarlo. El reprocesamiento reconoce el país y las zonas de una sola pieza acreditados previamente. El historial coincide con la primera evaluación confirmada de cada territorio. Si varias vías se hacen elegibles en el mismo lote se aplica un orden fijo. Para los recorridos antiguos sin fechas intermedias suficientes, la fecha del premio es la de la última evidencia disponible en el lote decisivo.

## Fichas, avisos y cartografía

**Mapa → Territorios** abre las fichas y permite buscar por nombre. Se muestran la distancia nueva, los métodos, los objetivos pendientes, las referencias y el premio. El mapa combina el contorno real del territorio desbloqueado con la máscara física. Aplica tinta sepia al área premiada y deja el papel más claro donde hay huellas físicas. Se recorta la consulta a la vista ampliada y se reutiliza la lista de premios hasta que un evento la invalida. El filtro histórico conserva su lectura de huellas. La captura regional muestra el contorno de Cork City y uniones de renderizado tenues en el atlas local. La fase 16 contempla el pulido de estas máscaras y el atlas sin red sigue condicionado por la cartografía disponible en el teléfono. [MapLibre React Native v11](https://maplibre.org/maplibre-react-native/docs/setup/migrations/v11/)

Cada premio genera un registro único con fecha, territorio, vía y requisitos acreditados. Los avisos opcionales se agrupan dentro de la ficha al terminar la expedición. Las pantallas permiten seguir explorando dentro de las recompensas ya consolidadas. En una compilación de desarrollo, activa la simulación en Ajustes para reproducir posiciones GPS ficticias o abrir una ficha y simular visitas y kilómetros. Sus datos viven en otro archivo SQLite. El control de reinicio borra esa base de prueba.

## Casos de validación

- **Cork.** La prueba alimentó 19 posiciones ficticias de English Market a intervalos de 10 s. Registró una visita con el catálogo de Irlanda. Acreditó distancia física de una ruta corta y comprobó que la referencia Cork City y 25 km simulados desbloquean `group:IRL:CORK`. Munster siguió pendiente.
- **Cataluña.** Los casos de reglas verifican 59,9 km y el umbral exacto de 60 km con Barcelona, 120 km sin referencia y diversidad entre provincias. La prueba SQLite simuló puntos desde Reus hacia Tarragona, una interrupción y un tramo en Barcelona. Comprobó tres objetivos válidos repartidos entre subdivisiones del catálogo real. Se simularon los créditos de seis zonas españolas y la visita a Madrid para probar el premio nacional.
- **Irlanda.** Con tres zonas propias y sin Dublín, el país siguió pendiente. Tras acreditar Dublín, la cartografía de Úlster se reveló por el premio superior y el contador permaneció en tres zonas propias. También se probaron el Vaticano con una zona y el recuento de Estados Unidos.

Los kilometrajes y los sellos sintéticos de las pruebas permanecen separados de los datos reales. Los ensayos de formas, umbrales y cruces comprueban los casos de automatización. El filtrado y el rendimiento de GPS en pruebas de campo dependen del dispositivo y de la calidad de su señal.

## Comprobaciones de entrega

- Pasaron 127 pruebas Jest y 17 pruebas Python, la comprobación de tipos, ESLint y las 20 comprobaciones de Expo Doctor. El ensayo de rendimiento se ejecutó aparte.
- En un perfil secundario de Android 16 se instaló el APK sobre la fase 13. La migración de SQLite v9 a v10 conservó 2.524 celdas, 293 puntos, 293 huellas, 15 logros, un marcador y una visita. El reprocesamiento acreditó 132 m globales durante la comprobación inicial. Se abrió la ficha de Cork y SQLite devolvió `ok`.
- En ese perfil se activó la exploración automática, que abrió una expedición con el servicio de fondo existente. Con la pantalla apagada y el emulador en modo avión se inyectaron posiciones de Saint Fin Barre’s Cathedral. La visita y el registro previo de English Market produjeron un único desbloqueo propio de Cork City por Aventurero. Al finalizar, la exploración automática quedó desactivada y `quick_check` devolvió `ok`. Las capturas están en `dist/capturas-desbloqueo/`.
- Gradle generó el APK para arm64-v8a y x86_64 con la misma firma que la edición anterior. Se generó el bundle Hermes para iOS. Quedan pendientes la compilación firmada y la ejecución en un iPhone.

## Rendimiento medido en Windows

Se usó SQLite real en Node con los catálogos públicos. La base combina territorios sintéticos, visitas y un historial de trazos válidos con repeticiones. La consulta de una ficha se midió 30 veces, la escritura de una muestra GPS 20 veces y la búsqueda espacial 12 veces con su caché invalidada en cada consulta. La fase conjunta de captura y atribución se midió 8 veces, incluido el primer lote frío y llamadas que ya encuentran la cola vacía.

| Territorios | Visitas | Trazos previos | Ficha mediana / P95 | GPS mediana / P95 | Búsqueda espacial mediana / P95 | Captura y asignación mediana / P95 | Reproceso | SQLite | RSS final |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 1.000 | 200 | 1 / 2 ms | 19 / 30 ms | 219 / 255 ms | 2 / 448 ms | 382 ms | 0,54 MB | 180 MB |
| 1.000 | 1.000 | 2.000 | 1 / 2 ms | 16 / 18 ms | 229 / 262 ms | 1 / 469 ms | 992 ms | 0,76 MB | 185 MB |
| 10.000 | 10.000 | 20.000 | 1 / 2 ms | 16 / 21 ms | 215 / 220 ms | 1 / 429 ms | 8.112 ms | 4,31 MB | 213 MB |

El RSS incluye Node, Jest, SQLite y el código de prueba. Se midió la memoria al terminar cada conjunto del mismo proceso. El reproceso recorre todo el historial una vez y conserva un índice de las piezas nuevas. El volumen guardado depende de cuántos kilómetros distintos se recorran. Quedan por medir el consumo de batería, la memoria de Hermes y la velocidad de renderizado en teléfonos físicos.

```powershell
$env:TERRA_UNLOCK_BENCHMARK = '1'
npm.cmd test -- --runInBand tests/unlockIntegration.test.ts -t benchmarks
Remove-Item Env:\TERRA_UNLOCK_BENCHMARK
```
