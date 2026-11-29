# Guía para entender y modificar Terra Uncovered

Terra Uncovered es una aplicación nativa de exploración para Android e iOS. El mapa comienza cubierto de niebla y las expediciones GPS revelan terreno que se conserva en el teléfono. El diario guarda las rutas, el pasaporte registra los territorios visitados y los desafíos y logros usan estadísticas calculadas en SQLite.

## Por dónde empezar

| Si quieres entender… | Lee estos archivos en orden |
| --- | --- |
| Cómo se abre la aplicación | `index.js`, `app/_layout.tsx`, `app/index.tsx`, `app/(field)/_layout.tsx`. |
| Qué ocurre al iniciar o pausar una expedición | `src/screens/ExploreScreen.tsx`, `src/services/ExplorationProvider.tsx`, `src/location/useExpeditionTracking.ts` y `tracking.ts`. |
| Cómo se procesa una posición | `src/location/recordings.ts`, `src/exploration/engine.ts`, `src/exploration/territory.ts` y `footprint.ts`. |
| Cómo se confirman países y lugares | `src/database/catalogQueue.ts`, `territoryQueue.ts`, `landmarkVisits.ts` y `src/landmarks/visit.ts`. |
| Cómo se mide la distancia nueva y se desbloquean territorios | `src/unlock/distance.ts`, `src/database/unlockDistance.ts`, `src/unlock/rules.ts` y `src/database/unlocks.ts`. |
| Cómo se guarda el progreso y se calculan las estadísticas | `src/database/schema.ts`, `explorationRepository.ts`, `cellVisits.ts`, `daily.ts`, `achievements.ts` y `atlasRepository.ts`. |
| Cómo se abre un hueco en la niebla | `src/maps/useFog.ts`, `src/database/fogCells.ts`, `src/maps/fogTiles.ts`, `territoryGeometry.ts` y `FogLayers.tsx`. |
| Cómo se guarda información personal | `src/database/database.ts`, `src/services/localBackup.ts`, `backupCipher.ts` y `src/database/backupValidation.ts`. |
| Cómo se construye cada pantalla | `app/` para las rutas, `src/screens/` para las pantallas, `src/components/` para los controles y `src/i18n/` para los textos. |

`src/exploration/` y `src/utils/` contienen la lógica de coordenadas, fechas y unidades que puede ejecutarse sin abrir la interfaz. `src/types/exploration.ts` describe los datos que comparten las capas. `assets/` guarda iconos y datos cartográficos distribuidos con la app. `plugins/` configura detalles nativos y `scripts/` incluye herramientas para Windows, generación de datos cartográficos y pruebas. El código nativo generado vive en `android/` o `ios/` tras ejecutar Prebuild. Para que los cambios nativos sobrevivan a la siguiente generación, se hacen en `app.json`, archivos de recursos o plugins.

El proyecto usa Expo SDK 58, React Native 0.88.1 y TypeScript 6. MapLibre React Native 11.5.1 dibuja el atlas. H3 4.5.0 indexa los descubrimientos y `polygon-clipping` calcula las uniones y recortes. Metro y Jest cargan la misma versión JavaScript de H3 para que el motor también pueda ejecutarse en Hermes. Las versiones instalables se fijan en `package-lock.json`.

## Sigue una posición GPS

1. `ExplorationProvider` recibe la orden de iniciar una expedición y explica por qué se pide cada permiso. `useExpeditionTracking` coordina el observador visible y el servicio de fondo. La tarea de segundo plano se registra desde `index.js`, así puede recibir posiciones aunque la pantalla de React esté cerrada.
2. `recordings.ts` filtra las muestras nativas y las entrega a `recordFixes`. El motor comprueba antigüedad, precisión, orden temporal y velocidad compatible con las muestras. `trackingPolicy.ts` define la cadencia según el perfil y el movimiento.
3. La última muestra válida sirve para medir tiempo y distancia. El último punto que abrió terreno sirve de anclaje para la siguiente huella. El motor solo une ambos extremos cuando el intervalo y la distancia permiten sostener el tramo. Tras un túnel se abre una huella en la siguiente posición válida. El tramo sin datos queda cubierto.
4. La huella tiene un radio físico de 40 m. El motor busca las celdas H3 de resolución 13 que quedan completas en ella. Las celdas históricas de resolución 11 siguen contando con su área original. Se comprueba su cobertura antes de sumar superficie de celdas nuevas de resolución 13.
5. Una transacción actualiza la ruta, las huellas, las celdas, las visitas, los totales y los logros correspondientes. Al confirmar la escritura, el mapa actualiza las regiones afectadas. La simulación usa otra base SQLite y solo está disponible en compilaciones de desarrollo.

El perfil de máxima precisión registra con la app visible y ajusta la frecuencia al movimiento. Equilibrado y ahorro requieren ubicación en segundo plano. Android usa un servicio con notificación. iOS requiere ubicación precisa, autorización permanente y el modo nativo de ubicación en segundo plano. Ambos sistemas deciden cuándo entregan posiciones. [Perfiles y límites de seguimiento](OPTIMIZACION.md) · [Configuración de iOS](IOS.md)

## Entiende la niebla y el progreso

La tabla `cells` mide superficie con el área real de cada celda. `territory_strokes` conserva el centro, radio y extremo anterior de las huellas confirmadas. La forma orgánica se calcula al dibujar la geometría. Un cambio de color, difuminado o zoom no altera la superficie guardada.

`useFog` pide las teselas necesarias para la vista. `fogCells.ts` consulta huellas por prefijo espacial y las devuelve por páginas. El cursor usa clave de tesela, fecha e identificador de expedición para distinguir dos filas que coinciden en lugar y hora. `fogTiles.ts` fusiona las huellas y resta la unión de cada rectángulo, creando los huecos de la máscara. `territoryGeometry.ts` ajusta longitudes al cruzar ±180° y evita dibujar bordes artificiales de tesela. `FogLayers.tsx` presenta la niebla y desvanece la parte recién abierta según la preferencia de reducción de movimiento del sistema.

Cuando entran huellas nuevas, la caché reutiliza las regiones que quedan fuera de su alcance. El atlas mantiene la cobertura mientras espera geometría. Si el área visible es demasiado amplia o densa, hay que acercar el mapa para distinguir los huecos. Web Mercator solo muestra hasta ±85,051°; H3 puede seguir contabilizando datos más cerca de los polos. La vista mundial funciona con datos locales. Las teselas de calles y relieve disponibles dependen de la conexión, la caché y la cobertura de los proveedores. [Geometría y casos límite](MOTOR-DE-EXPLORACION.md) · [Estilo y atribuciones del atlas](ATLAS-CARTOGRAFICO.md)

## Entiende los datos y las estadísticas

SQLite usa las unidades base de metros, metros cuadrados y milisegundos. `src/utils/format.ts` prepara los valores para la pantalla. `daily.ts` distribuye el tiempo y la distancia de un tramo que atraviesa la medianoche. La superficie se atribuye al día del primer descubrimiento. Un país, región o ciudad se registra si una ubicación aceptada coincide con los datos geográficos locales. La cobertura de ciudades es parcial.

`src/services/achievements.ts` declara las metas de los logros y los umbrales de los rangos. Cada 1.000 m² únicos aportan 1 XP. El archivo `src/database/achievements.ts` lee los totales confirmados y guarda la fecha del logro una sola vez. Repetir una ruta puede sumar distancia, pero no vuelve a dar XP por la superficie ya contabilizada.

El diario lee `trips` y `route_points`. Las huellas históricas de `territory_strokes` sobreviven al borrado de una expedición. Las tablas `place_visits` y `expedition_archive` conservan observaciones y totales confirmados para el pasaporte y los desafíos. El borrado completo de progreso elimina esos datos. Las importaciones se comprueban en una base temporal antes de sustituir la activa. La simulación, las exportaciones y el progreso real tienen flujos separados. [Tablas y migraciones](ARQUITECTURA.md) · [Copias, permisos y privacidad](SEGURIDAD-Y-PRIVACIDAD.md)

## Cómo hacer cambios

| Cambio | Dónde hacerlo y qué comprobar |
| --- | --- |
| Cambiar un texto o etiqueta accesible | Busca su clave en `src/i18n/` y modifica los dos idiomas. Comprueba que cabe con el tamaño de letra aumentado. |
| Cambiar un color o el espaciado de un botón | Usa `src/components/theme.ts` y los controles de `ui.tsx`. La paleta de MapLibre está en `src/maps/atlasPalette.ts`. Prueba también los estados desactivado y en carga. |
| Ajustar la frecuencia del GPS | Empieza en `src/location/trackingPolicy.ts` y revisa los límites de `src/exploration/config.ts`. Comprueba la continuidad andando y con una interrupción de señal, tanto en Jest como en el emulador. |
| Cambiar el radio de descubrimiento | Modifica `EXPLORATION_RADIUS_METERS` y verifica el cálculo de celdas, los bordes de teselas y la importación de copias. Las huellas guardadas retienen el radio con que se registraron. |
| Añadir un logro | Añade un identificador nuevo y estable en `src/services/achievements.ts` con su métrica, umbral y textos en ambos idiomas. Comprueba que se obtiene al alcanzar el umbral y conserva su fecha después de repetir la prueba. |
| Añadir un campo a SQLite | Añade una migración en `src/database/schema.ts` a partir de la versión 10. Si cambia el formato, revisa la validación de copias. Prueba una base vacía y una base anterior con datos. |
| Cambiar un requisito territorial | Ajusta `tools/geography/config/rules.json`, incrementa `territorialUnlock.version` y revisa `tests/unlockRules.test.ts`. Los premios existentes conservan las reglas con las que se concedieron. |
| Cambiar una regla de visita | Revisa los tiempos en `tools/geography/landmarks/config.json` y los filtros de muestras en `src/landmarks/rules.ts`. Regenera los paquetes si cambias los tiempos o las geometrías. |
| Actualizar una dependencia nativa | Verifica su compatibilidad con el SDK de Expo, fija la versión resuelta en el lockfile, regenera los proyectos nativos afectados y compila para cada plataforma. |

## Ejecutar, probar y mantener

En Windows puedes instalar y arrancar la aplicación desde la terminal de Visual Studio Code. Si tienes las herramientas portables del proyecto, carga primero `scripts/windows-env.ps1`. Para desarrollo Android usa `npm.cmd ci`, `adb devices` y `npm.cmd run android`. Para un APK local, sigue el comando Gradle y las instrucciones de firma de la guía. Para iOS, puedes preparar el bundle JavaScript en Windows. Firmar e instalar una compilación nativa exige EAS y credenciales de Apple, o macOS con Xcode. [Instalación de Windows y Android](GUIA.md) · [Compilación, perfiles y firma de iOS](IOS.md)

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --runInBand
npx.cmd expo install --check
npx.cmd expo-doctor
npm.cmd audit
```

Jest ejecuta el filtrado GPS, las operaciones geométricas, las migraciones, la persistencia SQLite y la validación de copias. `npm.cmd run benchmark` usa bases sintéticas de entre 1.000 y 1.000.000 de celdas para medir consultas y geometría en el ordenador. Los scripts de `scripts/qa/` comprueban comportamientos nativos en un emulador Android separado. Las medidas del ordenador y del emulador tienen que complementarse con un recorrido en un teléfono para evaluar batería, GPS real y fluidez. Las pruebas iOS requieren una compilación nativa instalada. [Metodología, resultados y límites medidos](OPTIMIZACION.md) · [Manual de uso](GUIA.md)
