# Fase 39 — Bienvenida y descubrimientos

La rama `fase39/bienvenida-y-descubrimientos` parte del atlas de producción de la fase 38, commit local `50a0825`. Continúa usando la captura central de la fase 36, los componentes de la fase 37 y la navegación actual.

## Cambios frente al flujo anterior

| Antes | Ahora |
| --- | --- |
| Cuatro pantallas introductorias. El paso intermedio solo vivía en memoria. | Dos páginas editoriales, segunda página recuperable y entrada al atlas sin permisos. |
| La última página podía pedir ubicación permanente antes de recorrer el primer lugar. | La primera acción solicita ubicación durante el uso. El permiso de segundo plano se ofrece tras una primera huella o desde Ajustes. |
| El arranque esperaba todas las estadísticas del registro. | Abre cuando SQLite, las preferencias y el estado de bienvenida están disponibles. El GPS y los resúmenes cargan cuando corresponde. |
| La fecha de última apertura se sobrescribía incluso al cerrar el resumen sin leerlo. Los avisos temporales de mapa podían perderse al reiniciar. | El progreso pendiente se conserva hasta que se revisa o descarta expresamente. La apertura se anota por separado. |
| Los avisos visibles dependían de una ventana de tiempo, susceptible a perder observaciones antiguas validadas después. | Los identificadores se generan al confirmar cada registro, sin depender de que su fecha sea posterior a la última apertura. |

## Bienvenida, permisos y posición

`WelcomeScreen.tsx` comparte emblema, tipografía, paleta y movimiento con el sistema editorial. `onboarding.ts` reconoce nueva instalación, paso de ubicación pendiente, usuario existente y copia o versión antigua con datos. Se conserva la preferencia anterior `welcomed`, y `welcomeStage` representa story, location y complete. El cierre en el segundo paso conserva su posición. La configuración nativa permite que los tokens claros y oscuros sigan el tema del sistema. [Colores en Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/system-ui/) La configuración de privacidad, la pausa y los permisos revocados se siguen gestionando mediante el controlador GPS de la fase 36.

La vista de arranque muestra el emblema mientras se abre SQLite. Tras el estado mínimo, `ExplorationProvider` presenta rutas y solicita las estadísticas en paralelo con la recuperación de muestras. El resumen de exploración muestra carga mientras no tenga cifras. El broker de mapa puede mostrar una lectura recordada, volver a buscar y distinguir un permiso aproximado, denegado o revocado. La lectura visual no otorga terreno. La aceptación de captura en primer plano es explícita y utiliza la misma validación física. Una denegación deja abierto el mapa.

## Primera huella, novedades y celebraciones

El primer hito reutiliza el logro **Primeros pasos** (`firstTitle`). Se produce si SQLite acredita la primera superficie y el motor de logros existente guarda la insignia. Al coincidir la fecha de esa evidencia con una revisión visible de MapLibre, la apertura localizada dura algo más. Con movimiento reducido se omite la animación. El usuario puede leer el hito en cualquier momento, consultar logros y decidir si permite explorar en segundo plano. La opción de fondo explica batería, pausa, conservación local y límites del sistema.

El panel de exploración contiene novedades compactas. La vista detallada permite consultar su procedencia y navegar al pasaporte, ficha, territorio, logro o expedición ya existentes. Agrupa hasta doce hechos por revisión. Los demás quedan pendientes. El historial reciente recupera cuarenta referencias y conserva los registros antiguos en sus pantallas originales. Una etiqueta distingue los aún pendientes. El estado sin actividad permite ver el histórico y seguir usando el atlas.

La importancia distingue progreso cotidiano, descubrimiento relevante y un primer hito, país, rango o colección. La superficie y distancia usan unidades locales. El rango utiliza el cálculo existente de XP según superficie. Las colecciones cerradas reutilizan el catálogo del pasaporte. Un catálogo parcial o una colección abierta no concede un final. Los acontecimientos importantes tienen sello, texto y acción, de modo que siguen siendo comprensibles sin sonido, vibración o animación. La confirmación háptica es opcional, se limita al primer plano y usa el tiempo de espera del sistema de respuesta existente. La aplicación conserva los eventos mientras el usuario viaja y evita presentar celebraciones cuando detecta vehículo, ferrocarril o vuelo.

## Persistencia y protección contra duplicados

La migración SQLite 16 añade dos tablas pequeñas. `discovery_presentations` contiene únicamente el tipo, identificador estable, referencia, fecha y estado de presentación. `discovery_review` conserva la última apertura, la última revisión, las métricas de referencia y un identificador de generación. La migración toma como referencia las estadísticas actuales y no crea eventos para todo el historial anterior.

Los disparadores se ejecutan dentro de la transacción que confirma logros, visitas, premios o expediciones. Si se revierte, el aviso también desaparece. Se actualiza el estado de anuncio una vez al reclamar una celebración. El estado de revisión distingue pendiente, revisado y descartado. Cerrar una ficha, reiniciar o cambiar de pestaña no cambia la revisión. Los sucesos con fechas anteriores siguen pendientes si se confirman después de la última revisión. La superficie se calcula desde `statistics.area` y la distancia nueva desde `unlock_distance.millimeters`. Los ajustes de progreso producen como mínimo cero y no se traducen en descubrimientos negativos.

Las copias de esquema 6 a 16 son compatibles con la validación existente. Una restauración confirmada cambia la generación, toma el progreso restaurado como referencia y archiva sus novedades anteriores. Una acción con un identificador de una generación anterior no puede confirmar nuevas novedades. Borrar el progreso elimina sus avisos en la misma transacción; las preferencias y marcadores siguen la política de borrado anterior. No hay un segundo conjunto de estadísticas ni premios. El último resumen sigue siendo local. No se solicitan permisos adicionales de cámara, fototeca o notificaciones.

## Accesibilidad

El título, el cuerpo de bienvenida, la etiqueta «El mapa de tu vida» y el texto de la acción principal tienen relaciones de contraste calculadas de 5,71:1 a 15,27:1 en claro y de 5,65:1 a 15,27:1 en oscuro. Las acciones conservan el mínimo táctil de 48 dp del sistema de diseño. Las franjas del sistema mantienen el fondo oscuro de arranque en ambos temas para conservar la legibilidad de sus iconos tras un cambio de apariencia o de tamaño de letra. El panel tiene encabezado accesible y foco al abrirse. VoiceOver, TalkBack y la respuesta háptica requieren prueba con dispositivo.

## Rendimiento e integración

No se cargan rutas ni geometrías para calcular novedades. La bandeja lee dos acumulados y consulta un índice parcial de pendientes en una instantánea. El historial completo sigue siendo el de SQLite y las fichas del producto. Solo se consulta el catálogo de una colección cuando un evento pertinente la puede completar. El mapa mantiene la caché, H3, radio de 40 m, gestos y seguimiento. El contrato de mapas solo informa de una revisión visual; las cifras y los premios vienen de la base.

## Archivos principales

- `src/screens/WelcomeScreen.tsx`, `src/services/onboarding.ts`, `src/database/preferences.ts`, `app/_layout.tsx` y `src/services/ExplorationProvider.tsx` gestionan arranque y bienvenida.
- `src/database/discoveryPresentationSchema.ts`, `discoveryPresentations.ts`, `src/services/useAtlasBrief.ts`, `discoveryBrief.ts` y `passportCollections.ts` organizan eventos y revisión.
- `src/screens/DiscoveryPanel.tsx`, `ExploreScreen.tsx`, `StatsScreen.tsx`, `src/maps/FogLayers.tsx` y `ExplorationMap.tsx` conectan las vistas existentes.
- `src/components/FieldFeedback.tsx` y `src/i18n/discoveries.ts` contienen la respuesta opcional y textos ES/EN.
- Las pruebas específicas están en `tests/discoveryExperience.test.ts` y en la sección de validación SQLite de `tests/persistence.test.ts`.

## Comprobaciones automatizadas

TypeScript, ESLint y la configuración de distribución se comprobaron en Windows. Jest ejecutó las 26 suites, con 328 pruebas superadas y 2 mediciones opcionales omitidas. Las pruebas nuevas cubren estados de bienvenida, datos existentes, primera evidencia válida, datos históricos, reapertura del lector, demora de un evento, restauración, reversión de transacción, prevención de doble anuncio, unidades y agrupación.

Expo Doctor pasó 19 de 20 comprobaciones. La validación en línea de versiones recomendó actualizar Expo, Expo Dev Client, Expo File System, Expo Router y Expo SQLite dentro de SDK 58. Se conservó el lockfile de la fase 38 para aislar la migración y validar ambos en la misma base nativa. El desfase de recomendaciones queda abierto para la compilación agrupada.

## Comprobaciones nativas y capturas

| Escenario | Resultado observado |
| --- | --- |
| Actualizar Android sobre un perfil de la fase 38 | El APK autónomo de la fase 39 abrió directamente el atlas y conservó la misma superficie del perfil de prueba. |
| Primer inicio y permiso denegado | Un perfil limpio mostró la bienvenida y pidió solo ubicación durante el uso después de explicar su finalidad. Al denegarla, abrió el atlas y el historial vacío. |
| Cierre durante la bienvenida | Volvió al paso de ubicación tras cerrar el proceso en segundo plano desde ADB. |
| Acceso voluntario sin ubicación | «Abrir el atlas sin ubicación» abrió el mapa sin diálogo del sistema y conservó el área a 0 m². |
| Apariencia y texto ampliado | Se inspeccionaron los temas claro y oscuro y se accedió al atlas con el texto al 150 % en un emulador Android. |
| Ubicación aproximada | Con el permiso aproximado de Android se mostró la explicación correspondiente. La posición de prueba dejó el área a 0 m². |
| Primera evidencia precisa | Una posición de prueba inyectada por el emulador en Cork reveló 4.137 m² y mostró Primeros pasos, la visita y los sellos acreditados. Se utilizó un perfil aislado con la app autónoma y los proveedores de mapa reales. |
| Revisar y volver a abrir | La primera huella desapareció del panel al marcarla como revisada y permaneció archivada tras reabrir. Una visita confirmada después apareció como una novedad distinta. |

Capturas del APK nativo en Android API 36, con datos ficticios de prueba separados del historial personal.

- [Bienvenida](capturas-fase39/01-bienvenida.png), [permiso contextual](capturas-fase39/02-ubicacion-contexto.png) y [diálogo de Android](capturas-fase39/03-dialogo-nativo.png).
- [Atlas con permiso denegado](capturas-fase39/04-mapa-sin-permiso.png) e [historial vacío](capturas-fase39/05-historial-vacio.png).
- [Permiso aproximado con superficie a cero](capturas-fase39/09-ubicacion-aproximada.png), [tema oscuro](capturas-fase39/08-bienvenida-oscura.png) y [texto al 150 %](capturas-fase39/10-bienvenida-texto-ampliado.png).
- [Terreno de la primera huella](capturas-fase39/06-primera-huella.png) y [recompensa con las primeras visitas](capturas-fase39/07-primeros-pasos.png).

El APK autónomo x86_64 se compiló en Windows con Gradle y firma de prueba. Android registró **4,443 s** hasta el primer fotograma de la actividad en un arranque frío de ese emulador. Es una sola observación, sin comparación de arranque físico. Las comprobaciones en más tamaños de pantalla, lectores activos, háptica, rendimiento sostenido, energía, GPS en un recorrido real con pantalla bloqueada y actualización firmada en iPhone siguen pendientes. Las pruebas de migración y restauración en Jest cubren la lógica de esos estados. No se generó una IPA.

## Protocolo en iPhone

Pendiente de un dispositivo físico y una compilación agrupada. Usar una copia `.terra`, el mismo equipo de firma y el mismo identificador que la app instalada. Ejecutar el primer inicio en un perfil o dispositivo de prueba separado. La fase conserva `app.terrauncovered.mobile`, `.github/workflows/ios-personal.yml` y `scripts/build-ios-unsigned.sh`. La inspección de la configuración de Expo confirmó el identificador, la apariencia automática, `UIBackgroundModes=location` y las descripciones de ubicación durante el uso y en segundo plano.

| Paso | Operación | Resultado esperado |
| --- | --- | --- |
| 1 | Abrir la aplicación actualizada conservando datos. | Se abre el atlas con el historial anterior. |
| 2 | Comprobar la bienvenida. | Un perfil existente no repite los pasos. |
| 3 | Localizar el teléfono. | La UI distingue posición precisa, aproximada, antigua y ausente. |
| 4 | Caminar por un lugar desconocido. | Solo la evidencia válida abre superficie. |
| 5 | Bloquear la pantalla con permiso de fondo. | Las muestras válidas que entregue el sistema se registran. |
| 6 | Regresar a la app. | El mapa queda utilizable durante la recuperación. |
| 7 | Abrir descubrimientos. | Los hechos coinciden con la ruta y el pasaporte. |
| 8 | Cerrar la app durante una celebración. | Los acontecimientos siguen persistidos. |
| 9 | Reabrir. | El resumen pendiente se mantiene; el efecto anunciado no se vuelve a reclamar. |
| 10 | Ir al historial. | Cada recompensa mantiene una sola referencia. |
| 11 | Repetir exactamente el recorrido. | No se duplica superficie ni distancia única. |
| 12 | Reabrir sin desplazarse. | No se inventan novedades. |
| 13 | Pausar. | El indicador cambia de estado y se detiene la nueva captura. |
| 14 | Revocar ubicación desde Ajustes. | La app explica el permiso y permite consultar el atlas. |
| 15 | Volver a autorizar y reanudar. | Se revalida el GPS y se conserva la navegación. |
| 16 | Verificar copia y progreso acumulado. | Se mantienen fotos, marcas, huella, expediciones y ajustes. |

## Preparación de la fase 40

La interfaz expone un panel y un historial reutilizables con acciones que desembocan en el mapa, pasaporte, logros, expediciones y fichas existentes. Las fases de recuerdos pueden añadir nuevas procedencias al contrato cuando exista un modelo persistente. Las cinco pestañas, cámara, importación fotográfica y álbumes siguen fuera de esta fase.
