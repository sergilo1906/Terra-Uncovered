# Arquitectura territorial

Este documento consolida la arquitectura territorial iniciada en la fase 11 y describe cómo se usa en la versión actual. El atlas combina cuatro datos independientes.

| Dato | Cómo se acredita | Dónde se guarda |
| --- | --- | --- |
| Terreno recorrido | Una posición precisa o un tramo GPS válido deja una huella de 40 m. H3 contabiliza las celdas, y el mapa dibuja la geometría de las huellas. | `cells`, `territory_strokes` |
| Presencia territorial | La posición confirmada cae en un polígono local. Se dejan pendientes los casos que requieren un paquete más detallado. | `geography_visits`, `geography_pending` |
| Visita a una capital o lugar | Serie de muestras precisas en el área de visita durante el tiempo indicado por el catálogo. El acercamiento, el movimiento y las referencias se validan por separado. | `poi_evidence`, `poi_visits` |
| Desbloqueo | Se completan los objetivos del territorio a partir de visitas acreditadas y distancia nueva. La recompensa tiene su propia capa en sepia. | `unlock_lines`, `unlock_awards` y tablas auxiliares de la fase 14 |

## Desde el GPS hasta el mapa

1. El registro de Expo Location entrega muestras en primer o segundo plano. `src/location/fixes.ts` filtra la antigüedad y el origen. La cola SQLite de `src/database/gpsInbox.ts` serializa el procesamiento. El GPS funciona con el mapa cerrado y, si el sistema entrega muestras, sin red.
2. `src/database/explorationRepository.ts` guarda la ruta y calcula distancia y superficie a partir de posiciones coherentes. La distancia total del diario y la distancia nueva de los objetivos se calculan por caminos distintos. La segunda deduplica el terreno recorrido y reparte por territorio los tramos que atraviesan un límite. [Motor de desbloqueo](FASE_14_MOTOR_DESBLOQUEO.md)
3. `src/geography` y las colas de `src/database` consultan los polígonos locales y confirman las visitas. Una clasificación pendiente puede ejecutarse después sin volver a sumar kilómetros, celdas ni puntos.
4. `src/maps` dibuja las huellas, las recompensas y las referencias en capas distintas. Los puntos dorados de la vista mundial se extraen de las celdas registradas. Los trazos regionales usan solo segmentos confirmados. Las huellas mantienen su escala física y sus bordes suavizados en la vista detallada.

## Países, regiones y ciudades

El generador asigna identificadores estables por país y nivel. Cada país puede dividirse en zonas de juego que agrupan divisiones administrativas o usan unidades estadísticas según la cobertura. Una zona puede cruzar varias divisiones administrativas. Las regiones, provincias, municipios y otros niveles disponibles conservan sus propios identificadores. Los límites y sus excepciones proceden de fuentes documentadas. Un punto ambiguo en una disputa no se convierte en una visita territorial confirmada. [Fuentes, excepciones y generación](FASE_12_GENERADOR_GEOGRAFICO.md)

Para un territorio local o regional, **Aventurero** requiere lugares visitables acreditados, **Explorador** una referencia confirmada y distancia nueva, y **Viajero** una distancia nueva superior. Cualquiera de los métodos disponibles basta. El porcentaje representa el objetivo disponible más avanzado y llega al 100 % cuando se acredita el cumplimiento. El estado heredado permite mostrar una región a través de su padre y conserva por separado el cumplimiento propio. Un país con varias zonas puede desbloquearse completando dos tercios de ellas y su capital, o completándolas todas. Un país sin zonas válidas queda pendiente. [Reglas y fuentes](FASE_14_MOTOR_DESBLOQUEO.md)

| Territorio | Aventurero | Explorador | Viajero |
| --- | --- | --- | --- |
| Cork | 3 lugares válidos | Cork City y 25 km nuevos | 50 km nuevos |
| Cataluña | 3 lugares válidos de al menos 2 provincias | Barcelona y 60 km nuevos | 120 km nuevos |

Una entrada del catálogo puede servir de referencia o ser un objetivo visitable. La elegibilidad requiere un área de visita utilizable y reglas de permanencia. Los edificios privados, recintos restringidos o referencias con acceso dudoso quedan fuera mientras falte una revisión. La app puede acreditar una visita exterior documentada. Una línea recta durante una pérdida de GPS y la mera visualización del mapa carecen de efecto. [Catálogo y permanencia](FASE_13_CAPITALES_Y_LUGARES.md) · [Revisiones de acceso](../tools/geography/landmarks/curated.json)

## Paquetes y funcionamiento sin conexión

- El índice mundial y los paquetes detallados de Irlanda y España vienen incluidos. Los demás paquetes oficiales son archivos SQLite públicos disponibles por país, y los manifiestos de `assets/` fijan versión, tamaño y SHA-256. La URL automática apunta a una revisión concreta del repositorio. [Enlaces permanentes de GitHub](https://docs.github.com/en/repositories/working-with-files/using-files/getting-permanent-links-to-files)
- La descarga automática requiere autorización explícita en **Catálogos territoriales**. Puedes elegir Wi-Fi o también datos móviles. El modo de atlas local detiene las descargas. El gestor trabaja con paquetes pendientes de países detectados por el GPS, aplica reintentos limitados y verifica la descarga antes de instalarla.
- Una vez instalado el paquete, el gestor relee en lotes la clasificación, las evidencias de visita y los segmentos pendientes. La comprobación de versiones reevalúa objetivos que tenían datos incompletos y conserva los premios acreditados. Los paquetes y el progreso se administran por separado.
- El atlas Natural Earth incluido permite consultar el progreso cuando faltan teselas de OpenFreeMap o elevación. El registro sigue en SQLite. El detalle cartográfico aparece según la red y el proveedor. [Conexiones y privacidad](SEGURIDAD-Y-PRIVACIDAD.md)
