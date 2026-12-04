# Fase 29 · Pasaporte y gamificación

## Punto de partida

El punto de restauración `checkpoint/fase29-antes-de-sincronizar` conserva `651d0ba` de la fase 28. Se descargó `origin/main` y se integró `ab4f998a31bb7d3862ce64ef2c317d0d4032efdb` en el merge local `543f5d5`. Se verificaron los ocho commits anteriores solicitados y los siete informes locales de fases 22–28. La rama de trabajo es `fase29/pasaporte-y-progresion`. La auditoría específica de seguridad del bloque 096 sigue aplazada.

La referencia Android de fase 28 mostró el pasaporte vacío y con huellas, la colección de castillos, los filtros semanales y los logros en el emulador. Tras el merge, las ocho pruebas iniciales de gamificación pasaron, incluidas las dos añadidas por el cambio remoto.

## Hallazgos, correcciones y archivos

| Bloque | Archivos principales | Hallazgo y corrección |
| --- | --- | --- |
| 063 · Pasaporte | `PassportScreen`, `discoveryLedger`, `passport` | La portada mostraba cifras vacías mientras cargaba. Las fechas se reducían a mínimos y máximos sin validar. La portada usa resultados confirmados y muestra fechas acreditadas. Cada filtro conserva claves estables. |
| 064 · Sellos | `PassportScreen`, `discoveryLedger`, `landmarkVisits` | Las equivalencias de lugares podían aparecer en más de un registro visible. Se agrupan las claves y se conservan las fechas. País visitado, territorio desbloqueado y monumento conservan su propio sello. La ficha de sello permite abrir el registro asociado o conservar la información histórica disponible. |
| 065 · Colecciones | `PassportCollections`, `services/passportCollections`, `landmarks/catalog` | El catálogo mundial de capitales se daba por completo y Cataluña dependía de los objetivos de desbloqueo. Se distingue conjunto del catálogo, cobertura parcial e historial abierto. Cataluña usa las relaciones y áreas acreditables del paquete. Los listados salen en páginas de 20. |
| 066 · Progreso | `StatsScreen`, `AtlasFields`, `gamification` | Se mantienen los accesos a diario, logros e historial. La superficie física, distancia total y distancia nueva encabezan la pantalla. Las etiquetas distinguen presencia, premios y tiempo registrado. |
| 067 · Estadísticas | `progressReadSql`, `discoveryLedger`, `atlasRepository`, `useProgressDate`, `calendar`, `chartPeriods` | Antes se leían todos los sellos para contar y se podía quedar abierto el día anterior. SQLite agrupa las fechas antes de filtrar, la vista relee al cambiar el calendario y las ventanas usan una instantánea WAL. Los valores desconocidos del gráfico quedan sin una barra válida. |
| 068 · XP | `services/achievements`, `StatsScreen` | Integrado el rechazo de superficies no finitas del cambio remoto. La interfaz distingue indisponibilidad de un cero confirmado. La experiencia usa el área física persistida. |
| 069 · Rangos | `services/achievements`, `StatsScreen` | Se mantienen diez umbrales y se muestra la experiencia pendiente dentro del intervalo vigente. Las pruebas cubren todos los lados de los límites y la continuación tras el rango máximo. |
| 070 · Logros | `database/achievements`, `services/achievements` | Se conservan 52 claves y sus fechas. SQLite inserta conjuntamente los logros nuevos y evita duplicados. Si ya están obtenidos, se evita leer el resumen global para evaluar logros. |
| 071 · Pantalla de logros | `AchievementsScreen`, `useReducedMotion` | Los destacados combinan logros recientes acreditados y próximos hitos de categorías distintas. La interfaz diferencia requisito alcanzado y registro persistido. La animación se limita a logros nuevos y respeta el movimiento reducido y el transporte detectado. |
| 072 · Metas | `PersonalGoals`, `goals`, `format`, `atlasRepository` | Se integra la conversión métrica e imperial y se evita reescribir una meta por redondeo al editarla sin cambios. SQLite valida periodo, tipo y valor. Las tres propuestas conservan su dificultad y los contadores usan el intervalo local. |

La auditoría de los 52 logros, las tablas de fuentes, el cálculo de experiencia, la curva de los diez rangos y los escenarios de uso a largo plazo se documentan aparte. Las valoraciones de dificultad son hipótesis geométricas y de diseño. Se conservan las reglas territoriales de fase 24, la navegación de fase 27 y los catálogos de fase 28. [Sistema de gamificación](SISTEMA_DE_GAMIFICACION.md) · [Plan maestro](PLAN_MAESTRO_100_BLOQUES.md)

## Datos y limitaciones

El resumen del pasaporte usa la primera fecha para cada identidad canónica y distingue visita, premio y lugar. El detalle conserva la última fecha si existe. Para las métricas históricas de insignias los países, regiones y ciudades siguen saliendo de `visited_places`. Para las colecciones europeas y las cifras del pasaporte se añade la evidencia nacional más reciente registrada por el catálogo geográfico, con sus respectivas reglas de deduplicación. Los dos recuentos pueden diferir debido a su cobertura.

La fecha local de una observación se guarda con ella. Un cambio de zona horaria actualiza los periodos de presentación y mantiene las fechas históricas. El detector de cambio de día duerme hasta la próxima medianoche, con una comprobación cada minuto para detectar cambios del sistema mientras la pantalla está visible. Los objetivos cuentan expediciones con evidencia terminada en su periodo. El historial de expediciones cerradas utilizado por algunos logros conserva su definición previa. La duración de seguimiento describe tramos observados, separada del tiempo de la expedición y del tiempo de movimiento físico.

La vista anual usa meses, la mensual agrupa tramos de siete días, y la semanal y diaria muestran días. Las columnas muestran el área nueva de cada intervalo. Para advertir sobre cobertura histórica se compara el acumulado físico con el acumulado fechado con tolerancia numérica. El área de recompensa se estima por polígonos y requiere un cálculo manual. El pasaporte virtualiza filas, aunque al ordenar todos los sellos aún prepara la lista de identidades. El banco de 100.000 eventos mide SQLite y materialización en el host, con las limitaciones descritas abajo.

## Rendimiento local de SQLite

`scripts/qa/benchmark-progression.cjs` ejecuta siete repeticiones por medida con Node 22.23.5 y SQLite en memoria en Windows. Los datos son sintéticos y sólo existen durante el banco. La columna anterior reproduce transferir las filas y contar en JavaScript. La columna actual ejecuta la consulta agregada de la app. La última columna mide materializar y ordenar por nombre, una operación de referencia para el pasaporte completo.

| Eventos | Conteo anterior p50 | Conteo en SQL p50 | Ordenar fichas p50 |
| --- | ---: | ---: | ---: |
| 100 | 0,16 ms | 0,21 ms | 0,23 ms |
| 1.000 | 1,64 ms | 0,86 ms | 1,83 ms |
| 10.000 | 16,46 ms | 7,31 ms | 21,64 ms |
| 100.000 | 273,43 ms | 97,86 ms | 294,41 ms |

Con 1.000 expediciones el resumen global midió 0,05 ms y el recuento mensual, 0,002 ms. Con 10.000 expediciones fueron 1,19 ms y 0,008 ms. Cuando están guardadas las 52 claves, evitar la lectura del resumen bajó la mediana de 1,22 a 0,023 ms en ese último banco. En un millón de celdas con fecha, detectar días históricos incompletos pasó de consultar la tabla en unos 26,63 ms a comparar un resumen diario en 0,0013 ms.

El incremento de RSS del escenario de 100.000 eventos fue de unos 362 MB tras la secuencia completa de lecturas, materialización y ordenaciones. Incluye la base en memoria y la memoria retenida por Node. El banco de 1.000.000 celdas retuvo unos 39 MB. Los valores no equivalen a memoria incremental por pantalla ni a mediciones en Android. Falta perfilar desplazamiento y renderizado de miles de filas en teléfonos. [Resultados íntegros](../dist/QA-Fase29/benchmark-sqlite.json)

El segundo banco comprobó la generación de 12 columnas mensuales a partir de 365 días. Ambas implementaciones produjeron las mismas sumas. Sus medianas fueron 0,132 y 0,081 ms para la versión previa y la actual, respectivamente. Se usó SQLite 3.54.1. El tiempo mide el agrupamiento de datos en el host, separado del dibujo de React Native. [Banco con agrupación del gráfico](../dist/QA-Fase29/benchmark-final.json)

## Medición comparativa en Android

Las tres repeticiones por APK usaron el mismo perfil del emulador y la misma base de prueba. Se midió desde la apertura por enlace hasta localizar un control o texto del destino. Los tiempos incluyen la automatización y la lectura del árbol accesible. Las tandas se ejecutaron en el mismo host compartido con tareas de verificación. La muestra sirve para detectar retrasos grandes.

| Vista | Fase 28 p50 | Fase 29 p50 |
| --- | ---: | ---: |
| Pasaporte | 3.002 ms | 2.463 ms |
| Progreso | 2.788 ms | 2.495 ms |
| Logros | 2.484 ms | 2.386 ms |

[Serie de referencia](../dist/QA-Fase29/antes-medidas/apertura.json) · [Serie de fase 29](../dist/QA-Fase29/despues/apertura.json)

## Referencia visual instalada

Las capturas de referencia provienen del APK de fase 28 y usan el perfil Android API 36 de laboratorio. [Pasaporte vacío](../dist/QA-Fase29/antes/05-pasaporte-vacio.png) · [Pasaporte con datos](../dist/QA-Fase29/antes/12-pasaporte.png) · [Colección de castillos](../dist/QA-Fase29/antes/13-colecciones.png) · [Progreso](../dist/QA-Fase29/antes/14-progreso.png) · [Periodo semanal](../dist/QA-Fase29/antes/15-estadisticas.png) · [Logros](../dist/QA-Fase29/antes/19-logros.png)

| Fase 29 | Capturas de Android |
| --- | --- |
| Primer acceso | [Portada vacía y entrada al mapa](../dist/QA-Fase29/entrega/05-pasaporte-vacio.png) |
| Sellos y decisiones | [Portada con descubrimientos](../dist/QA-Fase29/despues/40-pasaporte-con-sellos.png) · [Filtro de desbloqueos](../dist/QA-Fase29/despues/41-sellos-desbloqueos.png) · [Sello regional y método](../dist/QA-Fase29/despues/42-sello-regional.png) · [Ficha territorial](../dist/QA-Fase29/despues/43-ficha-desde-sello.png) |
| Colecciones | [Castillos](../dist/QA-Fase29/despues/13-colecciones.png) · [Cobertura parcial de capitales](../dist/QA-Fase29/revision/45-coleccion-parcial.png) |
| Identidad histórica | [Sello nacional](../dist/QA-Fase29/revision/66-sello-nacional.png) · [Sello de monumento](../dist/QA-Fase29/revision/67-sello-monumento.png) |
| Progreso y periodos | [Resumen](../dist/QA-Fase29/despues/14-progreso.png) · [Semana](../dist/QA-Fase29/despues/15-estadisticas.png) · [Día](../dist/QA-Fase29/despues/49-dia.png) · [Mes](../dist/QA-Fase29/despues/50-mes.png) · [Año](../dist/QA-Fase29/despues/51-ano.png) |
| Gráfico y rangos | [Inicial](../dist/QA-Fase29/despues/47-rango-inicial.png) · [Gráfico y rango intermedio](../dist/QA-Fase29/despues/52-rango-intermedio.png) · [Máximo sintético](../dist/QA-Fase29/despues/54-rango-maximo-sintetico.png) |
| Logros y unidades | [Obtenidos](../dist/QA-Fase29/despues/58-logros-obtenidos.png) · [Pendientes](../dist/QA-Fase29/despues/59-logros-pendientes.png) · [Resumen imperial](../dist/QA-Fase29/despues/55-progreso-imperial.png) |
| Objetivos | [Editor imperial](../dist/QA-Fase29/revision/56-edicion-imperial.png) · [Objetivo cumplido](../dist/QA-Fase29/revision/62-meta-cumplida.png) |
| Texto al 200 % | [Progreso](../dist/QA-Fase29/revision/63-progreso-texto-ampliado.png) · [Filtros de logros](../dist/QA-Fase29/revision/65-logros-filtro-ampliado.png) |
| Lectura sin conexión | [Pasaporte](../dist/QA-Fase29/revision/60-pasaporte-sin-conexion.png) · [Colección local](../dist/QA-Fase29/revision/61-coleccion-local-sin-conexion.png) |

El rango máximo se ejercitó mediante un total de superficie controlado en una base sintética. Para hacer visible el gráfico diario en el emulador se cambió la fecha de un agregado diario en otra copia. Las huellas, la distancia nueva y los sellos originales de esas copias mantienen sus propios tiempos. Estas capturas muestran estados de prueba y su tratamiento visual.

## Pruebas y compilaciones

TypeScript y ESLint pasaron. Jest completó 282 pruebas en 21 suites, con dos bancos de estrés opcionales excluidos. `expo install --check` confirmó las versiones y Expo Doctor aprobó sus 20 comprobaciones. Se verificaron los diez umbrales de experiencia, la distinción de áreas inválidas, los logros sin duplicados, los sellos, la consulta de colecciones, los objetivos en SQLite y el aislamiento de simulación. La prueba de ciclo de React cambió de día con Progreso abierto y comprobó el retorno desde una vista inactiva. Un ensayo con Node y la zona Europa/Madrid comprobó días de 23 y 25 horas al cambiar el horario.

El APK release incluye ARM64 y x86_64 y conserva la firma local de la fase 28. Pasó la verificación de firma y alineación de 16 KiB. El archivo tiene 147.706.115 bytes. SHA-256 `acae0d922d5e35368d260a9035269acaedd79aaf9ca2db69b0b7c9b701e1d355`. El bundle Hermes para iOS se generó en Windows con la configuración de permisos nativos comprobada mediante Expo. La instalación en iPhone, VoiceOver y las pruebas físicas con la pantalla bloqueada necesitan un binario firmado y un dispositivo. [APK de fase 29](../dist/Terra-Uncovered-Android-Fase29.apk) · [Metadatos de iOS](../dist/ios-fase29/metadata.json)

El control nativo de metas guardó primero el objetivo imperial sin modificaciones y comprobó la igualdad exacta del valor SI. Luego editó `0,025 mi²`, verificó `64.749,703 m²` redondeados a tres decimales, eliminó la meta y aplicó la propuesta diaria de 50.000 m². Los recuentos geográficos se conservaron. En la primera tanda, el guion buscó una etiqueta Unicode mal interpretada por PowerShell, usó un nombre de colección distinto al publicado y trató de reabrir el pasaporte desde un sello todavía seleccionado. Las repeticiones usan los nombres visibles y comprueban el retorno con Atrás, las metas y la lectura sin red. [Resultados iniciales](../dist/QA-Fase29/despues/result.json) · [Revisiones dirigidas](../dist/QA-Fase29/revision/result.json)

El registro consolidado reúne once comprobaciones Android aprobadas. La repetición sobre el APK definitivo confirmó la portada vacía, el filtro semanal, los recuentos del progreso anterior y la integridad SQLite. La prueba offline consultó logros, pasaporte y una colección instalada con modo avión activo. Las capturas al 200 % se inspeccionaron con la preferencia de movimiento reducido activa. Quedan pendientes el recorrido audible y la validación física de las animaciones al retomar el seguimiento. El registro de fallos conservado por Android sólo contenía una excepción del día anterior a esta fase. [Resultados consolidados](../dist/QA-Fase29/resultados-consolidados.json) · [Comprobación del APK definitivo](../dist/QA-Fase29/entrega/result.json)
