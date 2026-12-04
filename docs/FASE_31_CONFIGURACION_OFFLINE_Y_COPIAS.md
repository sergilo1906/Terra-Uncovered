# Fase 31 · Ajustes, atlas sin conexión y copias

## Base e integración

- Base local `fdeaeb2`, guardada en `checkpoint/fase31-antes-de-sincronizar`.
- `ed513f1012143a223d3b7d045700f3c595ca30f4` incorporado en el merge local `60e29b9`. Se integraron sus comprobaciones de cancelación, el rechazo de políticas inválidas y el acceso a la clave en modo manual. Se conservó la documentación local de las fases anteriores.

## Hallazgos y correcciones

| Bloques | Resultado | Archivos |
| --- | --- | --- |
| 081–083 | Se conservan las nueve secciones y sus enlaces directos. El diagnóstico consulta red, permisos y batería solo cuando está abierto y visible. Ante un fallo de lectura presenta el estado como sin confirmar. | `SettingsScreen.tsx`, `TrackingDiagnostics.tsx`, `location/tracking.ts`, `mapPreferences.ts` |
| 084 | Los avisos opcionales verifican la vigencia del consentimiento antes y después de programar un aviso. El diagnóstico los distingue de las indicaciones del sistema de ubicación. | `gpsNotices.ts`, `TrackingDiagnostics.tsx`, `i18n/gps.ts` |
| 085 | Se descartan respuestas de selección de área anteriores y se conserva la región anterior si falla la limpieza posterior a instalar una edición nueva. Cada MBTiles parcial mantiene sus teselas completas entre intentos. | `OfflineMapSettings.tsx`, `regionDownloads.ts`, `offlineRegion.ts`, `useAtlasMode.ts` |
| 086–087 | La cancelación alcanza las consultas previas y las comprobaciones de archivo. El fichero se instala solo después de comprobar tamaño, hash e integridad y volver a comprobar la cancelación. Una pausa mantiene un paquete completo ya recibido. La cancelación explícita descarta el archivo temporal de la tarea y la cola GPS se conserva. | `automaticCatalogs.ts`, `useCatalogDownloads.ts`, `download.ts`, `catalog.ts`, `GeographySettings.tsx` |
| 088 | SQLite devuelve la longitud en bytes de las fotos sin leer sus contenidos. Se mide al abrir, al volver a primer plano, al pedirlo y al limpiar. Los mapas pendientes se muestran aparte. El tamaño de las fotos forma parte de SQLite y se suma una vez. | `storageReport.ts`, `StorageSettings.tsx`, `MapCacheSettings.tsx`, `mapCache.ts` |
| 089–090 | La clave ya guardada se puede consultar al pasar a manual. Las acciones de copias se bloquean mientras se ejecutan. Se añadió confirmación para eliminar una copia de recuperación local. La restauración intenta volver al estado anterior si falla la transferencia SQLite o su verificación. | `backupSchedule.ts`, `BackupSettings.tsx`, `localBackup.ts`, `restore.ts` |

### Mapas y catálogos

El atlas mundial incorporado ofrece la representación básica. El detalle se obtiene de la cartografía en línea o de un MBTiles dentro de su cobertura. La caché ambiental es reutilizable y tiene un límite de 32 MiB. Los catálogos aportan límites territoriales y lugares al GPS, al buscador y al pasaporte.

El servicio solicita una tesela para estimar y reaprovecha esa muestra. Los límites de una descarga regional son zoom 14, 3.000 teselas, 50 MB de transferencia y 2 MB por tesela. Se usa una petición simultánea con el identificador de Terra Uncovered. El tamaño calculado a partir de una muestra es orientativo. [Condiciones de OpenFreeMap](https://openfreemap.org/tos/)

Los 524 archivos SQLite disponibles en `assets` y `catalogs` coincidieron con el tamaño y SHA‑256 de sus manifiestos. Las políticas automáticas son desactivada, Wi‑Fi y Wi‑Fi con permiso para datos móviles. Las solicitudes manuales se comprueban por separado y las reconciliaciones admiten hasta dos descargas por vuelta. Los registros GPS pendientes permanecen disponibles para reprocesar cuando se instala un paquete.

### Contenido y límites de la copia

Un archivo `.terra` v1 contiene una instantánea cifrada de la base personal. Incluye celdas, huellas, ruta y distancia total y nueva, visitas, sellos, premios y logros, expediciones y fotos, notas, marcadores, objetivos, preferencias compatibles y el trabajo GPS pendiente. La captura se restaura en pausa y el consentimiento de avisos del teléfono se solicita de nuevo.

El catálogo público, los mapas instalados, la caché, la simulación y el llavero del dispositivo se guardan por separado. La clave debe conservarse fuera del teléfono. Las copias programadas empiezan con la aplicación activa y se conserva la más reciente válida tras generar su sustituta. Se mantiene una instantánea de recuperación durante la importación y queda disponible si falla la recuperación automática.

## Mediciones locales

Medianas de nueve consultas SQLite en Windows, con fotos sintéticas de 256 KiB de texto base64. El resultado en bytes coincidió en cada caso.

| Fotos | Consulta anterior | Consulta actual |
| ---: | ---: | ---: |
| 10 | 1,642 ms | 0,002 ms |
| 100 | 14,303 ms | 0,009 ms |
| 1.000 | 148,909 ms | 0,040 ms |

Se reutilizó `scripts/benchmark-backup.cjs`, con SQLite y AES-GCM de Node como puente de escritorio y el formato de la aplicación.

| Puntos de ruta | Copia cifrada | Instantánea | Cifrado | Descifrado | Validación | Restauración | RSS del proceso |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10.000 | 7,11 MB | 40 ms | 26 ms | 25 ms | 208 ms | 60 ms | 128 MiB |
| 100.000 | 17,71 MB | 132 ms | 116 ms | 50 ms | 313 ms | 188 ms | 136 MiB |
| 1.000.000 | 123,61 MB | 749 ms | 394 ms | 449 ms | 1.837 ms | 1.337 ms | 151 MiB |

Los tres bancos conservaron sus registros y pasaron la comprobación SQLite. El caso mayor necesitó unos 247 MB simultáneos para la instantánea y su archivo cifrado durante la exportación, antes del margen de 16 MiB. El límite de 1 GiB de contenido SQLite se conserva. El banco mide escritorio y llega a 123,61 MB cifrados.

- [Medición de fotos](../dist/QA-Fase31/medicion-fotos.json) · [Medición de copias](../dist/QA-Fase31/copias-rendimiento.json) · [Verificación de manifiestos](../dist/QA-Fase31/manifiestos.json)

## Pruebas y alcance

- Tipos y lint correctos. Jest completó 296 pruebas de 22 suites, las versiones de Expo son compatibles y Expo Doctor pasó 20 de 20 comprobaciones. Las dos pruebas de estrés generales de las fases anteriores se mantienen optativas.
- Las pruebas incluyen políticas Wi‑Fi y móvil, cancelación antes de consultar la cola y durante la comprobación del catálogo, reanudación, espacio insuficiente, retención de la clave, frecuencia en meses cortos, formato de copia inválido y recuperación de SQLite tras errores de copia o verificación.
- En el emulador se abrieron el menú de ajustes, el diagnóstico GPS, la sección de privacidad y los catálogos. Se comprobó el cambio a español y unidades imperiales. [Menú](../dist/QA-Fase31/ajustes-android/21-ajustes.png) · [Diagnóstico](../dist/QA-Fase31/ajustes-android/24-diagnostico-gps.png) · [Unidades](../dist/QA-Fase31/ajustes-android/45-progreso-castellano.png)
- Android instaló el catálogo de Japón tras la confirmación y el SHA‑256 del archivo instalado coincidió con el manifiesto. [Catálogo instalado](../dist/QA-Fase31/ajustes-verificados/37-catalogo-instalado.png)
- La limpieza de temporales eliminó el archivo de trabajo preparado en el perfil de laboratorio y conservó los recuentos del progreso. [Medición](../dist/QA-Fase31/almacenamiento-y-exportacion/storage-overview.png) · [Limpieza](../dist/QA-Fase31/almacenamiento-y-exportacion/storage-cleaned.png)
- La exportación manual produjo un archivo `.terra` en la carpeta elegida en el selector de Android. Se confirmó que el archivo existía antes de cerrar el aviso de guardado y se verificó que el progreso permanecía intacto. [Exportación manual](../dist/QA-Fase31/almacenamiento-y-exportacion/manual-backup-saved.png) · [Resultados de ajustes consolidados](../dist/QA-Fase31/ajustes-consolidados.json)
- Android API 36 generó una copia programada de 7.439.177 bytes, conservó la misma clave al pasar a manual y restauró el archivo en otro perfil de laboratorio. Se compararon recuentos y huellas SHA‑256 de 19 tablas, con 38.612 celdas, 214 puntos, dos expediciones, una fotografía, notas y diez logros. El GPS quedó pausado. Para comparar la misma instantánea se dejaron estabilizar primero las colas resolubles con los catálogos incorporados. [Resultado](../dist/QA-Fase31/copias-android-verificado/result.json) · [Resumen de importación](../dist/QA-Fase31/copias-android-verificado/resumen-validado.png)
- La descarga regional se interrumpió al cerrar la app con una tesela guardada y se reanudó hasta completar 36 teselas y 6.902.797 bytes. SQLite comprobó el MBTiles y Android lo dibujó en modo avión. Limpiar la caché conservó el archivo. Eliminar la región quitó su archivo y mantuvo los recuentos del atlas. [Resultado](../dist/QA-Fase31/mapas-android/result.json) · [Descarga parcial](../dist/QA-Fase31/mapas-android/03-parcial.png) · [Mapa en modo avión](../dist/QA-Fase31/mapas-android/05-mapa-sin-red.png)
- Se generó un APK independiente y un bundle Hermes para iOS. Quedan pendientes la instalación firmada en iPhone, la transferencia nativa con iPhone, las restricciones de segundo plano en teléfonos físicos y el consumo de batería.
- La revisión criptográfica y de seguridad específica del bloque 096 continúa aplazada.

## Estado por bloque

| Bloque | Estado y evidencia |
| --- | --- |
| 081 | Verificación de las secciones y de los accesos directos en el emulador Android. Navegación con VoiceOver y gestos de iPhone pendientes. |
| 082 | Perfiles, permisos y recuperación cubiertos por pruebas. Diagnóstico comprobado en Android. Entrega de GPS prolongada, ahorro y cierre forzado pendientes en teléfonos. |
| 083 | Persistencia, mapa, unidades y movimiento reducido cubiertos por la suite. Español y unidades imperiales verificados en Android. Háptica pendiente en dispositivos. |
| 084 | Agrupación, supresión de duplicados y consentimiento con pruebas automatizadas. Entrega de avisos y coexistencia con el servicio de ubicación pendientes en dispositivos. |
| 085 | Descarga acotada, cierre, reanudación, lectura en modo avión, limpieza y eliminación verificados en Android. Instalación nativa en iPhone pendiente. |
| 086 | Manifiestos, límites, cancelación, falta de espacio y reanudación probados. Instalación con comprobación SHA‑256 en Android. Cambio de Wi‑Fi a datos móviles durante una transferencia pendiente. |
| 087 | Evidencia y reprocesamiento cubiertos en SQLite. Ruta física con un catálogo de lugares pendiente e instalación posterior pendiente de prueba. |
| 088 | Consultas medidas con datos sintéticos. Caché ambiental limpia y región instalada preservada en Android. Medición del espacio nativo de iOS pendiente. |
| 089 | Exportación manual, copia programada, retención de clave, transferencia Android→Android y recuperación verificados en los entornos indicados. Transferencias con iPhone pendientes. |
| 090 | Separación de progreso, recursos y temporales comprobada con datos sintéticos. Falta validar en dispositivos el borrado de una copia de recuperación excepcional y los permisos revocados en iPhone. |
