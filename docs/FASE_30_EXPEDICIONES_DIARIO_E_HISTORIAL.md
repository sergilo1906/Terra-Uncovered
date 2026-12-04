# Fase 30 · Expediciones, diario e historial

## Base e integración

- Base local `8c3a22e`. Punto de restauración `checkpoint/fase30-antes-de-sincronizar`.
- `055bbeb8f66732313fffe0f92d504aba8673eb44` incorporado en el merge local `49ba8a0`. La rama local y `origin/main` habían divergido.
- Se conservaron los extremos de cada tramo que aportó el cambio remoto, el conteo indexado local y las pruebas de ambas ramas.

## Hallazgos y correcciones

| Bloques | Cambio | Archivos |
| --- | --- | --- |
| 073 | Revisadas las reglas manuales y automáticas, el cursor de recuperación y la separación de tramos ante pérdida de GPS. Se reutilizan las reglas de las fases anteriores. | `explorationRepository.ts`, pruebas de GPS y persistencia |
| 074–075 | La distancia nueva usa el cursor de tramos comprobados. Se omite la atribución dudosa cuando dos expediciones comparten la hora de un hallazgo. El resumen calcula el incremento de XP con la superficie física acumulada y comprueba la concordancia de las celdas fechadas. Las capitales confirmadas aparecen con distintivo propio. | `atlasRepository.ts`, `discoveryLedger.ts`, `ExpeditionSummaryScreen.tsx`, `ExpeditionFinds.tsx` |
| 076 | Lista virtualizada de 24 entradas por página con cursor estable y consulta agrupada de países registrados. Las muestras conservan los extremos y los puntos aislados. Una entrada con más de 512 puntos de muestra invita a abrir la ficha cartográfica para evitar miles de vistas pequeñas en el listado. | `explorationRepository.ts`, `JournalScreen.tsx` |
| 077 | La ficha distingue duración de tiempo observado, avisa de cambios sin guardar al volver y protege las acciones frente a pulsaciones repetidas. La vista del recorrido avisa de que es una muestra. | `JournalScreen.tsx`, `i18n/passport.ts` |
| 078 | La visualización reconoce la firma JPEG o PNG de los datos guardados, incluidas las copias anteriores. El límite de cuatro imágenes sigue protegido por SQLite. | `JourneyPhotos.tsx`, `photoFormat.ts`, `i18n/passport.ts` |
| 079 | El historial actualiza el presente al retomar la pantalla y mantiene la selección histórica anclada. La fecha de corte es exclusiva y se limita al momento de consulta. La comparación conserva la cámara y los filtros. | `HistoryScreen.tsx` |
| 080 | GPX y GeoJSON se escriben directamente en un temporal en bloques de 1.024 puntos bajo una instantánea SQLite. El selector solo se abre al terminar. GPX escribe decimales y representa el meridiano +180° como −180°. GeoJSON corta el antimeridiano y conserva la latitud GPS. | `routeFormats.ts`, `shareExports.ts`, `atlasRepository.ts`, `JournalScreen.tsx` |

La migración 14 incorpora un índice de tiempo en `territory_strokes`. Las copias de esquema 13 siguen admitidas y se migran conservando notas y fotos. [Esquema GPX 1.1](https://www.topografix.com/GPX/1/1/) · [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946#section-3.1.9)

## Rendimiento local

Windows, Intel i5-11400H, Node 22.23.5 y SQLite de Node. Datos sintéticos en memoria y escritura en disco local. El heap es el incremento máximo observado en puntos de muestreo durante cada ejecución.

| Puntos | Formato | Antes, tiempo y heap | Después, tiempo y heap | Archivo final |
| ---: | --- | --- | --- | ---: |
| 10.000 | GPX | 49,9 ms · 10,0 MiB | 45,1 ms · 5,0 MiB | 0,87 MB |
| 10.000 | GeoJSON | 25,5 ms · 8,6 MiB | 18,2 ms · 5,9 MiB | 0,25 MB |
| 100.000 | GPX | 383 ms · 89,0 MiB | 342 ms · 24,7 MiB | 8,68 MB |
| 100.000 | GeoJSON | 206 ms · 52,7 MiB | 156 ms · 21,9 MiB | 2,48 MB |
| 1.000.000 | GPX | 4,74 s · 929 MiB | 3,44 s · 49 MiB | 86,81 MB |
| 1.000.000 | GeoJSON | 2,83 s · 493 MiB | 1,56 s · 44 MiB | 24,81 MB |

Con un millón de puntos, el incremento de RSS muestreado fue de 905 a 17,5 MiB en GPX y de 169 a 0,13 MiB en GeoJSON. Las diferencias de RSS dependen de la memoria que Node ya había reservado. Los resultados corresponden al equipo de desarrollo.

- **Diario.** Con 10.000 expediciones, la consulta de la primera página pasó de 0,07 a 1,60 ms de mediana al añadir los países registrados. Cuatro miniaturas de rutas de 4.000 puntos emplearon 29,7 ms de mediana. Hacer las 24 por adelantado empleó 195 ms. Se mantuvo la carga bajo demanda.
- **Ficha.** Una ruta de 4.000 puntos se redujo a 780 en 6,34 ms de mediana. Una de 8.000 puntos con 4.000 tramos aislados conservó 4.487 puntos de muestra en 14,54 ms.
- **Imágenes.** Cuatro entradas al límite de tamaño sumaron 5,6 MB de texto en SQLite y tardaron 5,13 ms en leerse. La medición cubre la transferencia de texto. La decodificación y el renderizado tienen costes adicionales. Se mantiene la copia portátil de SQLite.
- **Historial.** Con 365.250 celdas repartidas en diez años, la consulta espacial de 128 claves tuvo medianas de 0,130, 0,131, 0,130 y 0,129 ms para cortes a 1, 12, 60 y 120 meses. Son tiempos de consulta, previos a la composición del mapa.
- Resultados y scripts reproducibles de la sesión en `dist/QA-Fase30` y `dist/benchmark-phase30*.cjs`.

## Pruebas y capturas

- Tipos y lint correctos, 289 pruebas superadas en 21 suites, versiones de Expo correctas y Expo Doctor con 20 de 20 comprobaciones. Las dos pruebas de estrés generales de GPS y territorios se mantienen en sus perfiles opcionales.
- Las pruebas SQLite cubren alta automática con movimiento, cierre por inactividad, pausa, reanudación, pérdida de señal, cruce de medianoche y de país, repetición de ruta, respaldo con fotografías, paginación con nuevas entradas y eliminación de recuerdos sin perder progreso. También cubren los límites temporales compartidos y el XP marginal.
- Android API 36, perfil aislado con datos sintéticos. Capturas del [diario](../dist/QA-Fase30/entrega/16-diario.png), la [ficha](../dist/QA-Fase30/entrega/17-expedicion.png), el [resumen](../dist/QA-Fase30/entrega/18-resumen-expedicion.png), la [edición de notas](../dist/QA-Fase30/fotos-y-notas/46-formulario.png) y la [comparación histórica](../dist/QA-Fase30/entrega/20b-comparacion-historica.png).
- Android mostró el PNG del perfil de pruebas. Cerrar el selector conservó la imagen y borrarla desde la ficha conservó los recuentos del atlas. [Imagen guardada](../dist/QA-Fase30/fotos-y-notas/journey-photo.png) · [Selector](../dist/QA-Fase30/fotos-y-notas/journey-photo-picker.png) · [Imagen eliminada](../dist/QA-Fase30/fotos-y-notas/journey-photo-deleted.png)
- La comprobación de calendario en `Atlantic/Canary` dio días de 23 y 25 horas al cambiar de horario. El final exclusivo de cada día coincidió con el inicio del siguiente.
- Los archivos generados desde el menú nativo se validaron contra el XSD de GPX 1.1 y la estructura GeoJSON. Ambos contienen los 208 puntos originales de la expedición de laboratorio. [Resultado de validación](../dist/QA-Fase30/entrega/route-validation.json)
- Nueve escenarios Android superados tras repetir las pruebas de fotos y notas con el selector de automatización corregido. Incluyen actualización con progreso, historial de solo lectura y atlas sin conexión. [Resultados consolidados](../dist/QA-Fase30/resultados-consolidados.json)
- APK Android local con firma de pruebas y alineación de 16 KiB comprobadas. La exportación de Metro para iOS generó el bundle Hermes. Una compilación iOS firmada requiere las credenciales de Apple.

## Estado por bloque

| Bloque | Estado | Evidencia y alcance pendiente |
| --- | --- | --- |
| 073 | IMPLEMENTADO, PENDIENTE DE VERIFICACIÓN | Lógica y recuperación verificadas con pruebas. Falta la comprobación física en segundo plano. |
| 074 | COMPLETADO Y VERIFICADO | SQLite y Jest cubren duración observada, estadísticas, tramos, límites de atribución y XP. |
| 075 | COMPLETADO Y VERIFICADO | Resumen de una expedición de laboratorio en el emulador y casos de prueba para distancia sin confirmar y hallazgos. |
| 076 | COMPLETADO Y VERIFICADO | Lista Android, SQL paginado y prueba con inserción de un viaje posterior. |
| 077 | COMPLETADO Y VERIFICADO | Ficha y guardado de notas en Android. Eliminación y conservación del atlas en SQLite. |
| 078 | PARCIAL | Formato, restauración, límite concurrente, visualización PNG, cancelación y borrado en Android comprobados. Falta validar selección y orientación de diversos formatos en dispositivos. |
| 079 | COMPLETADO Y VERIFICADO | Comparación de solo lectura y representaciones con distintas fechas. |
| 080 | IMPLEMENTADO, PENDIENTE DE VERIFICACIÓN | GPX, GeoJSON y postal general en Android. Compartición nativa de iOS pendiente. |

## Límites

- La comprobación de batería, reinicio físico, suspensión prolongada, cambios de permisos en marcha e instalación firmada en iPhone requiere dispositivos. El sistema operativo puede suspender el seguimiento tras forzar el cierre.
- La ficha y el resumen dibujan muestras. El archivo compartido conserva la ruta completa, incluidos los puntos aislados y los tramos GPS.
- La calidad solicitada al selector no garantiza el tamaño. Android puede conservar metadatos de la imagen comprimida. El selector de iOS genera JPEG para la salida base64. Se mantiene la copia original de la galería.
- Cuando una expedición antigua carece de fechas o hay una atribución ambigua, su resumen puede mostrar menos hallazgos que el pasaporte o indicar que falta confirmar la distancia nueva.
- El bloque 096 sigue aplazado.
