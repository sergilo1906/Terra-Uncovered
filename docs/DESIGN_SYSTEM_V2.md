# Sistema de diseño · Terra Uncovered 2.0

## Dirección artística

**Atlas editorial contemporáneo.** Aproximadamente 80 % interfaz móvil contemporánea y 20 % personalidad cartográfica clásica. La proporción orienta la atención: navegación, formularios y acciones usan un lenguaje funcional, mientras el mapa, las cabeceras editoriales y el pasaporte dan carácter. La firma reconocible nace de tres elementos: costa y relieve de tinta, estrella cartográfica y una jerarquía editorial que deja respirar el contenido.

Las referencias se traducen en atributos: claridad de interacción (Apple Maps), misterio de lo desconocido (RDR2), secuencia de viajes (Polarsteps), primacía de la foto (Apple Photos) y composición de atlas impresos. La gráfica, los recursos y las composiciones de estudio son propios.

| Alternativa | Originalidad e identidad | Legibilidad y accesibilidad | Coherencia | Rendimiento y viabilidad |
| --- | --- | --- | --- | --- |
| **A · Atlas editorial contemporáneo** | Huella, relieve y tipografía editorial forman una firma reconocible. | Tipos y superficies funcionales separados de la imagen. Permite conservar nombres y contrastes con texto ampliado. | Puede cambiar de ritmo entre mapa, fotografía y consultas sin cambiar el lenguaje de control. | Cartografía vectorial existente, fuentes de sistema y paneles opacos. React Native y MapLibre cubren las piezas. |
| **B · Exploración topográfica minimalista** | Relieve sobrio y orientación precisa. Por sí sola recuerda a una herramienta de senderismo. | Baja densidad y contraste alto en controles. La orientación sigue necesitando etiquetas. | Resulta natural en mapa y Explorar, con poca expresión para relatos y colecciones. | Es la variante más ligera. Puede partir del relieve existente sin efectos adicionales. |
| **C · Diario geográfico premium** | Secuencia de imágenes, lugar y tiempo como hilo emocional. La identidad depende de la disponibilidad de imágenes. | Metadatos fuera de la imagen y buen orden de lectura. El recorte necesita alternativa textual. | Excelente para Recuerdos. La portada fotográfica competiría con la cartografía en la pantalla principal. | Miniaturas locales y carga por visibilidad. Menos imágenes simultáneas limita el coste de memoria. |

**Elección.** A como marco común. De B se adoptan orientación discreta, jerarquía de escala y controles con un único propósito. De C se adoptan imagen de portada, orden cronológico y contexto geográfico en Recuerdos. Se conserva el emblema de estrella, la doble familia tipográfica, la paleta cartográfica y la separación de procedencias de las fases 37–39. Las comparaciones son cualitativas.

[Tablero navegable](../studio/art/direction.html) · [Auditoría de partida](UX_AUDIT_V2.md)

## Color

Los [valores semánticos](../src/design/values.ts) definen los dos temas. [tokens.ts](../src/design/tokens.ts) adapta fuentes y trazos a React Native. El CSS del estudio se genera desde los mismos valores. Los controles flotantes se dibujan sobre superficie opaca, incluso sobre fotografía o niebla. El terracota identifica la acción principal y la posición GPS, cada uno en su capa. El oro narrativo se reserva para sellos, colecciones y el emblema. Selección usa tinta y marca visible. Advertencia y error poseen sus propias tintas y mensaje.

| Uso | Tokens que se aplican juntos |
| --- | --- |
| Fondo, lectura y superficies editoriales | `bgPrimary`, `surfaceElevated`, `surfaceEditorial`, `textPrimary` y `textSecondary` |
| Contornos y acciones | `controlBorder` para un límite funcional, `divider` para separar. `actionPrimary`, `actionPrimaryPressed` y `actionPrimaryText` para la acción principal |
| Selección, sello y deshabilitado | `selection` con `selectionText`, `accentEditorial` para sello, `disabledBg` con `textDisabled` |
| Estados | Parejas `success/successBg`, `warning/warningBg`, `error/errorBg` e `info/infoBg` |
| Navegación y modal | `tabBarBg`, `tabBarBorder` y `scrim` |

Foco visible en tinta de alto contraste con halo cuando coincida con el borde. Contraste objetivo WCAG 2.2 AA: 4,5:1 en texto normal y 3:1 para texto grande, iconos esenciales, foco y límites de controles necesarios. Se mantiene la restricción del ADR-006 sobre oliva y agua claros. Validar color calculado sobre las superficies reales, además de probar foco, selección, presión y deshabilitado. Los estados de carga conservan el tamaño del control. Error, selección y procedencia usan texto, forma o icono junto al color.

### Cartografía y procedencia

Un lienzo común `mapPaletteV2` para claro y oscuro, con marco adaptable. Océano `#78939B`, vegetación `#66765C`, vía principal crema `#EAD1A3` y borde `#745338`, tinta `#2D241C` con halo `#F4ECDC`. Niebla gris cálida `#837B70`, conservación de costas y oclusión de detalles. Desconocido por velo, huella física por apertura, desbloqueo por trama diagonal sobre `#CBB896`, recuerdo histórico por pictograma `#547078` y procedencia en la ficha. Posición precisa `#963F32` con anillo claro, aproximada o recordada con centro hueco y estado textual. Los colores y transiciones respetan la geometría, el radio, las métricas y las atribuciones.

| Escala | Zoom | Jerarquía |
| --- | --- | --- |
| Mundial | 0–3,5 | Siluetas, costas, océanos y países principales |
| Nacional | 3,5–7 | Fronteras, regiones, capitales y relieve general |
| Regional | 7–12,5 | Localidades por rango, vías, ríos y recorridos resumidos |
| Local | 12,5+ | Calles, edificios, senderos y posición |

Mantener los glifos cartográficos existentes y la serif editorial del atlas local. Aprovechar el orden de capas de MapLibre, con actualizaciones acotadas a la geometría que cambia. Las muestras ilustradas del tablero son recursos estáticos del estudio.

## Tipografía, composición y superficies

| Nivel | Tamaño / línea | Familia y peso |
| --- | --- | --- |
| Portada / capítulo / lugar | 34/40 · 28/34 · 22/28 sp | Georgia iOS o serif del sistema Android, 600 |
| Sección / control | 18/24 · 16/22 sp | Sans del sistema, 700 / 600 |
| Cuerpo / secundario / etiqueta | 15/22 · 13/19 · 12/16 sp | Sans del sistema, 400 / 400 / 700 |
| Cifra destacada / mapa | 30/36 · 13/17 sp | Serif 600, cifras tabulares cuando se admitan. Glifos del estilo para rótulos dinámicos |

Los títulos y etiquetas permiten varias líneas en ES/EN. A 200 % el contenido se reorganiza, las acciones pasan a columna y las etiquetas principales conservan su significado. El incremento de la escala cartográfica se evalúa aparte con nombre accesible. Área táctil interactiva mínima de 48 × 48 dp en Android y 44 × 44 pt en iOS. Respetar Safe Areas, teclado, orden y foco del lector, y controles utilizables con una mano.

- **Ritmo.** Módulo de 4 dp, secuencia 4/8/12/16/20/24/32. Margen lateral de 20 dp, 16 dp en 320 dp. Separar grupos con 24–32 dp y filas relacionadas con 8–12 dp. Lectura de hasta 680 dp y composición amplia de hasta 920 dp. Filtros y métricas secundarias aparecen al pedir detalle.
- **Iconos.** Cuadrícula de 24 unidades, trazo de 1,75 y extremos redondeados. Selección con fondo o peso y etiqueta accesible. Mantener brújula, marcador GPS, cámara, ruta y sello en la misma familia. Estrella y grabado se reservan para marca y colecciones.
- **Superficies.** Radios 8 dp en campos, 12 dp en grupos con fondo, 16 dp en imagen de portada, 22 dp en hoja inferior y cápsula en acción prioritaria. Filas planas con divisores finos opcionales. Elevar solo lo flotante con el token de sombra liviana existente. Scrim semitransparente para modal, panel y controles opacos. El grano local queda en ilustración, atlas y sellos, fuera de fondos de lectura.
- **Primitivas.** Reutilizar `src/components/v2/Primitives.tsx` y `Surfaces.tsx` para acciones, campos, filas, selección, estado, paneles, sellos y recuerdos. Una acción primaria por vista o estado. Volver conserva origen, búsqueda, filtro y edición. Carga breve con indicador nativo o esqueleto estático, vacío con una salida y error con una recuperación pertinente.

## Movimiento y respuesta

Presión **120 ms**, cambio breve **160 ms**, transición común **220 ms**, panel **280 ms**, huella **680 ms** y sello **hasta 1.100 ms**. Curva normal `(0.2, 0, 0, 1)` y de entrada `(0.16, 1, 0.3, 1)`. Usar opacidad y traslado corto con animación nativa cuando se pueda. Huella tras confirmación, únicamente en el tramo nuevo. Sello entra suavemente una vez tras un hito confirmado y deja el contenido disponible. Háptica opcional para descubrimiento o hito importante con interacción segura, sin pulsos por cada lectura ni durante conducción. Priorizar la preferencia del sistema y la local. Reducir a estado inmediato o fundido de hasta 120 ms, sin escalado, traslado ni repetición.

## Personalidad y prioridad por pantalla

| Pantalla | Composición y acción prioritaria | Respuesta a la auditoría |
| --- | --- | --- |
| **Mapa** | Lienzo continuo, localizar visible, orientación y escala discretas, detalle en hoja. Un estado contextual para denegado, aproximado, sin señal o pausado. Novedades en una línea expandible con acción de revisión visible. | UX-01–03, UX-10–11. A 320 dp, mapa, navegación y atribución siguen accesibles. Huella y mapa descargado tienen estados distintos. |
| **Explorar** | Abrir con búsqueda. Alternar lugares cercanos y sugerencias verificables con mapas o imágenes útiles. La ficha muestra lugar, procedencia y «Localizar». | UX-05. Cobertura como detalle, retorno conserva la consulta. |
| **Recuerdos** | Cronología. Foto de portada 16:10 o vista estática de ruta si no hay imagen. Título, lugar y fecha fuera de la foto. Abrir la expedición es la acción principal. | UX-04. El desplazamiento vertical cruza la vista de ruta, que se activa con «Abrir mapa». |
| **Pasaporte** | Último sello y colección visible al abrir. Sello en tinta, forma y etiqueta según procedencia. Estado bloqueado neutro con requisitos comprensibles. | UX-06, UX-12. Recuentos y filtros en detalle, sin duplicar métricas con Perfil. |
| **Perfil** | Una lectura clara de rango, superficie y distancia. Ajustes visible, desglose por periodo y logros después. | UX-07–09. Diferenciar distancia total, nueva, huella física y área desbloqueada. Agrupar ajustes por intención. |
| **Bienvenida** | Emblema, una lámina de atlas y una acción para empezar. Contexto de ubicación antes del diálogo y acceso al mapa sin permiso. | UX-01–02. Texto ampliado mantiene accesibles ambas decisiones. |

UX-00 / ISS-025 es una incidencia de comportamiento. La verificación de identidad estable de capas GPS queda en la planificación del mapa y el hito 08. Las hojas comparten título, cierre visible, foco, retorno y acción principal. Si hay contenido largo, la decisión principal queda disponible desde la primera vista.

## Evidencia del estudio

La lámina se abre directamente en un navegador desde `studio/art/direction.html` y mantiene el estudio Expo de fase 37 separado de la app. Usa la costa ficticia, los iconos y el emblema que ya existían. [Fotografía de muestra](../studio/art/memory-coast.jpg) generada con ImageGen a partir de este encargo: fotografía editorial de una costa atlántica ficticia con sendero, acantilados, cielo nuboso y luz natural discreta, sin texto ni marcas. La imagen solo se usa como recurso ilustrativo del estudio. Las medidas y recompensas del producto conservan su procedencia y validación.

**Comprobaciones del tablero.** Chrome abrió los recursos locales y se comprobó navegación por anclas, foco de teclado, cambio de tema y selector de estados. A 320 px con tamaño raíz al 200 %, el documento no tuvo desbordamiento horizontal. Los 42 pares cromáticos calculados superaron sus umbrales, con mínimos de 4,67:1 para texto y 3,54:1 para bordes de control. [Comparativa clara](capturas-direccion-v2/01-comparativa-clara.jpg) · [Muestras en oscuro](capturas-direccion-v2/02-sistema-oscuro.jpg) · [Comparativa a 320 px](capturas-direccion-v2/03-comparativa-320.jpg).

La validación continúa en los prototipos del prompt 04, la biblioteca del 05 y el hito nativo 08 según [QUALITY_GATES.md](QUALITY_GATES.md). Prioridades de validación: cinco pestañas, 320 dp y texto al 200 %, ambos temas, controles superpuestos al mapa, VoiceOver/TalkBack y movimiento reducido.

## Prototipo móvil de alta fidelidad

[Abrir el prototipo](../studio/art/prototype.html) desde el navegador, sin instalar dependencias. Se reutilizan la paleta, los recursos y el acceso del estudio gráfico. **Escenarios** permite alternar ES/EN, claro/oscuro, movimiento reducido, datos vacíos, conexión, estados GPS y los recorridos de primera apertura, regreso y recompensa. Las interacciones son locales a la sesión. La cartografía por escala es ilustrativa. Cámara, permisos, importación y GPS representan flujos sin invocar APIs del dispositivo. La selección de un lugar conserva la consulta y vuelve a su ficha.

| Pantalla | Contrato de composición e interacción |
| --- | --- |
| Mapa | Cabecera compacta con nombre y superficie, controles de orientación y ubicación en la misma columna, escala y atribución junto a la hoja. La línea de novedades abre detalle al tocar. Cerrar conserva la novedad y revisar la retira del mapa. Un solo estado GPS con su acción en hoja, separado de la disponibilidad de cartografía. La capa de huella, la trama y el marcador histórico usan signos propios. |
| Explorar | Búsqueda en primer lugar. Una recomendación editorial con foto y el resto como filas. En la ficha se ve primero el lugar y la acción para localizarlo. Los datos de procedencia se despliegan al pedirlos. |
| Recuerdos | Selección de fechas, lugares, álbumes y mapa. La cronología usa portada fotográfica y una fila de ruta para la expedición sin foto. La ficha desplaza como contenido normal y abre el mapa explícitamente. Cámara en cabecera, importación como acción secundaria. |
| Pasaporte | Portada de un sello con procedencia y fecha, seguida de una colección con avance legible. Visita, desbloqueo, histórico y pendiente tienen silueta, contorno y etiqueta. La celebración abre Pasaporte cuando el usuario decide. |
| Perfil | Rango e identidad en un bloque. Superficie primero, distancia y territorios después. Un filtro temporal cambia el gráfico. Logros, estadísticas y ajustes se consultan en detalle. |

La barra de cinco destinos del prototipo usa una fila normal y dos filas con texto ampliado. El patrón se aplica también en [la navegación nativa](#navegación-de-producción). Las hojas se abren mediante controles explícitos. Las variantes de foto, mapa, sello y gráfica conservan su propio ritmo y descripción accesible.

### Capturas y alcance de validación

- Pantallas principales: [Mapa regional](capturas-prototipo-v2/01-mapa-regional.jpg), [Explorar](capturas-prototipo-v2/02-explorar.jpg), [Recuerdos](capturas-prototipo-v2/03-recuerdos.jpg), [Pasaporte](capturas-prototipo-v2/04-pasaporte.jpg), [Perfil](capturas-prototipo-v2/05-perfil.jpg).
- Interacciones y estados: [ficha de lugar](capturas-prototipo-v2/06-ficha-de-lugar.jpg), [sello en oscuro](capturas-prototipo-v2/07-sello-oscuro.jpg), [recuerdos vacíos](capturas-prototipo-v2/08-recuerdos-vacio-oscuro.jpg), [bienvenida](capturas-prototipo-v2/09-bienvenida.jpg), [primera huella](capturas-prototipo-v2/10-primera-huella.jpg), [mapa sin conexión y GPS impreciso](capturas-prototipo-v2/11-mapa-compacto-offline.jpg).
- Adaptabilidad: [Perfil grande en inglés con áreas seguras emuladas](capturas-prototipo-v2/12-perfil-grande-oscuro.jpg), [mundial](capturas-prototipo-v2/13-escala-mundial.jpg), [nacional](capturas-prototipo-v2/14-escala-nacional.jpg), [local](capturas-prototipo-v2/15-escala-local.jpg) y [texto al 200 %](capturas-prototipo-v2/16-texto-ampliado.jpg).

Capturas y pruebas en Chromium a 320, 390 y 430 px en vertical y 844 × 390 px en horizontal. Se verificaron retorno con consulta conservada, foco al cerrar con Escape, superposición de hojas, orden de navegación y áreas seguras mediante insets de navegador. La validación en React Native, lectores nativos, gestos y uso en teléfonos se reserva para los hitos de integración. ISS-025 sigue en el registro del mapa.

## Contrato de la biblioteca

**Fuente y generación.** Utilizar `src/design/tokens.ts` y `useDesignTheme()` en React Native. Las definiciones independientes de la plataforma están en `values.ts`. Tras editar un token, ejecutar `node --experimental-strip-types scripts/sync-design-studio.cjs` desde la raíz. `--check` comprueba la sincronización. Los ajustes de composición pertenecen a la pantalla. La paleta cartográfica y las reglas de procedencia siguen siendo independientes de los controles.

| API | Regla de utilización |
| --- | --- |
| `Type`, `SectionHeader`, `Card`, `Divider` | Usar variantes tipográficas y tonos semánticos. Reservar `editorial` para piezas con intención narrativa. Usar filas planas para consultas y ajuste. |
| `Button`, `IconButton` | Elegir `primary`, `secondary` o `quiet`. Usar `pending` para bloquear una acción en curso y `disabled` cuando no esté disponible. Los botones de icono requieren etiqueta traducida. `floating` añade elevación sobre el mapa. |
| `Choices`, `Field`, `Toggle`, `Checkbox` | Las selecciones son controladas. Usar `radio` para un grupo radial y `tabs` únicamente si cambia un panel de contenido. Usar `search` en la variante de búsqueda de `Field`, con etiqueta visible y error en línea. El interruptor se activa desde toda la fila. |
| `ListItem`, `Badge`, `TrackingIndicator` | Fila para abrir un detalle. Indicador para mostrar un estado mediante etiqueta e icono. La causa y su recuperación pertenecen a la pantalla o hoja. |
| `Overlay`, `StateBlock`, `Skeleton`, `Toast` | `sheet` abre desde abajo. El cierre queda junto al título, fuera del desplazamiento. `StateBlock` admite vacío, carga, error, permiso y sin conexión. El esqueleto es estático y decorativo. Un aviso se cierra con su propio control. |
| `MemoryCard`, `DiscoveryCard`, `PassportStamp`, `AchievementCard` | La tarjeta de recuerdo abre una ficha desde toda su superficie. `variant="route"` presenta una vista previa de ruta. Fichas y sellos reciben procedencia y estado explícitos. |
| `Metric`, `Progress` | Las métricas reciben el valor ya formateado. Progreso recibe una proporción. El 100 % requiere haberla completado y un dato no finito carece de valor accesible. |

El [catálogo nativo existente](../studio/Gallery.tsx) recibe los estados de ambos temas, controles y superficies compuestas. En el estudio se abre desde el menú del encabezado, en **Componentes**. [Abrir el estudio nativo](FASE_37_DISENO_PROFESIONAL_Y_PROTOTIPOS.md#estudio-navegable). El [prototipo web](../studio/art/prototype.html) reutiliza los tokens de esa biblioteca mediante CSS y representa las interacciones con controles HTML. Durante la transición, `src/components/theme.ts` conserva la API de los consumidores anteriores y delega el cálculo de progreso. La biblioteca visual recibe propiedades, textos y callbacks. Los datos geográficos y el seguimiento corresponden a sus capas de producto.

**Evidencia.** Se repitieron los recorridos del prototipo y se inspeccionaron las cinco pantallas. Chromium cubrió variantes de 320–430 px, horizontal, ambos temas, ambos idiomas, texto al 200 %, teclado, insets emulados y movimiento reducido. Se generaron los bundles del catálogo para Android e iOS con Metro. En un emulador Android aislado se abrió el catálogo en Expo Go 58, se observaron los estados deshabilitado y ocupado y se abrió y cerró una lámina. Al revisar a 320 dp y texto al 200 %, se compactó la cabecera del catálogo para que la marca y el menú conservaran espacio. La ejecución en iPhone y las comprobaciones con lectores nativos quedan pendientes.

- [Mapa](capturas-sistema-v2/01-mapa-regional.jpg), [Explorar](capturas-sistema-v2/02-explorar.jpg), [Recuerdos](capturas-sistema-v2/03-recuerdos.jpg), [Pasaporte](capturas-sistema-v2/04-pasaporte.jpg), [Perfil](capturas-sistema-v2/05-perfil.jpg).
- [Sello en oscuro](capturas-sistema-v2/07-sello-oscuro.jpg), [vacío en oscuro](capturas-sistema-v2/08-recuerdos-vacio-oscuro.jpg), [preferencias](capturas-sistema-v2/09-controles-estudio.jpg) y [texto ampliado](capturas-sistema-v2/16-texto-ampliado.jpg).
- Catálogo en Android: [paleta y tipografía](capturas-sistema-v2/21-catalogo-android-claro.png), [variantes de controles](capturas-sistema-v2/22-controles-android-claro.png), [lámina](capturas-sistema-v2/23-panel-android.png) y [oscuro en inglés con texto al 200 %](capturas-sistema-v2/24-catalogo-android-oscuro-200.png).

## Navegación de producción

La barra usa cinco destinos con nombre visible, selección y respuesta visual al tocar. Reserva los insets inferiores y laterales, conserva las áreas táctiles y pasa a dos filas con texto ampliado. Se oculta al abrir el teclado y en el modo inmersivo del mapa. Las transiciones de pestaña usan el tiempo breve del sistema de diseño y respetan la preferencia de movimiento reducido.

Mapa conserva la cabecera superpuesta. Explorar integra el buscador y permite desplazarlo junto al contenido en ventanas cortas o con texto grande. Recuerdos da acceso al mapa histórico en cabecera, Pasaporte conserva la portada de la colección y Perfil coloca el rango junto a Ajustes. Los secundarios comparten un retorno visible, título y área segura. Las hojas se cierran junto al título, al tocar fuera o con Atrás cuando el sistema lo ofrece. Los recorridos del diario se muestran como vistas previas durante el desplazamiento y admiten interacción explícita o acceso al punto inicial en el mapa.

Cada control conserva la acción que ya existía. La fototeca histórica, los álbumes y la cámara de Recuerdos siguen su propia planificación. [Contrato de rutas](ARCHITECTURE_V2.md#navegación-principal)

### Evidencias de producción

Se utilizó un AVD Android API 36 con progreso simulado de una fase anterior y el contenedor nativo de fase 39. Se sustituyó su bundle de producción y se comprobó la firma de laboratorio y el hash instalado. Tras actualizar, la superficie de prueba seguía visible. Se comprobó el historial con Atrás, la conservación de la escala de 20 m tras recorrer las pestañas, la ocultación de la barra al escribir, la recuperación de la consulta y el retorno desde el mapa a la expedición en lectura.

- Pestañas [Mapa](capturas-navegacion-v2/01-mapa-claro.png), [Explorar](capturas-navegacion-v2/02-explorar-claro.png), [Recuerdos](capturas-navegacion-v2/03-recuerdos-claro.png), [Pasaporte](capturas-navegacion-v2/04-pasaporte-claro.png) y [Perfil](capturas-navegacion-v2/05-perfil-claro.png).
- Recorridos [búsqueda con teclado](capturas-navegacion-v2/06-buscador-teclado.png), [ficha geográfica](capturas-navegacion-v2/07-ficha-lugar.png), [mapa desde el lugar](capturas-navegacion-v2/08-mapa-desde-lugar.png), [inicio del viaje en el mapa](capturas-navegacion-v2/09-mapa-desde-viaje.png) y [expedición recuperada](capturas-navegacion-v2/10-viaje-recuperado.png).
- Presentación [mapa a pantalla completa](capturas-navegacion-v2/11-mapa-inmersivo.png) y [detalle de logro](capturas-navegacion-v2/12-logro-detalle.png).
- Tema oscuro, 320 dp y texto al 200 %: [mapa en español](capturas-navegacion-v2/13-mapa-oscuro-200.png) y [buscador en español](capturas-navegacion-v2/14-explorar-oscuro-200.png). Los cinco nombres siguen visibles. El HUD y el panel de expedición aún reducen el espacio cartográfico en este caso.
- [Encuadre desde un sello de Pasaporte](capturas-navegacion-v2/15-mapa-desde-pasaporte.png). Se volvió a la ficha de Irlanda desde el mapa. [Desplazamiento del diario](capturas-navegacion-v2/16-diario-desplazamiento.png) tras iniciar el gesto sobre la vista previa cartográfica.

Las pruebas de GPS y persistencia de Jest se ejecutaron con la suite completa. El uso de GPS en segundo plano, el gesto de iOS, los lectores nativos y la validación física siguen pendientes.

## Integración visual de producción

Las cinco pestañas conservan las rutas del prompt 06. El panel del mapa muestra estado y superficie junto a la acción principal. La precisión, última lectura y acciones secundarias quedan en la hoja. Los controles cartográficos que dependen de la tinta del atlas conservan su propio contraste y las atribuciones se mantienen visibles.

Explorar muestra primero la búsqueda y los lugares. Los objetivos y catálogos aparecen donde aportan contexto. Recuerdos da prioridad a una foto guardada en la primera expedición de la página y usa la ruta como alternativa. La ficha sitúa las fotos antes del mapa y mantiene notas, exportación y confirmaciones. Pasaporte muestra el sello fechado más reciente con el orden predeterminado. Los filtros y recuentos se despliegan a demanda. Perfil destaca superficie física, distancia registrada, rango y evolución. Los registros detallados conservan la distancia nueva y la distinción entre visitas y desbloqueos. Ajustes agrupa sus entradas por intención.

Para migrar una pantalla con `Page`, activa `editorial` y usa `Type`, `Card`, `Button` y sus superficies. `EntryRow`, `SectionHeading`, `ReadState` y `EmptyState` aplican los tokens V2 dentro de ese cuerpo. `Panel` conserva la tinta sobre papel en fichas y formularios todavía heredados. `Button` admite el estado accesible `expanded`. `MemoryCard` recibe una foto real o un nodo `preview` y mantiene una acción única. Los avisos de GPS se presentan en Mapa, la búsqueda contextual y Ajustes de exploración.

Los prototipos muestran composiciones futuras de cámara, álbumes, importación histórica y descubrimiento de lugares con fotografía. Producción utiliza el registro disponible, el selector de fotos de la expedición y el catálogo local.

### Capturas comparables

El [prompt 06](#evidencias-de-producción) conserva la referencia anterior. La integración se capturó en Android con el APK de pruebas, el bundle Hermes actualizado y los datos aislados de Cork. El perfil conservó 18.765 m², tres sellos y la fotografía de la expedición después de instalar encima. El idioma fue inglés. Las capturas oscuras corresponden a 320 dp y texto al 200 %.

| Pantalla | Claro | Oscuro y texto ampliado |
| --- | --- | --- |
| Mapa | [Mapa](capturas-integracion-v2/01-mapa-claro.png) | [Mapa compacto](capturas-integracion-v2/07-mapa-oscuro-200.png) |
| Explorar | [Explorar](capturas-integracion-v2/02-explorar-claro.png) | [Búsqueda y ubicación](capturas-integracion-v2/08-explorar-oscuro-200.png) |
| Recuerdos | [Foto guardada](capturas-integracion-v2/03-recuerdos-claro.png) | [Viaje con título ampliado](capturas-integracion-v2/09-recuerdos-oscuro-200.png) |
| Pasaporte | [Primer sello y archivo](capturas-integracion-v2/04-pasaporte-claro.png) | [Resumen y acceso a colecciones](capturas-integracion-v2/10-pasaporte-oscuro-200.png) |
| Perfil | [Métricas y rango](capturas-integracion-v2/05-perfil-claro.png) | [Métricas ampliadas](capturas-integracion-v2/11-perfil-oscuro-200.png) |

También se abrió y comprobó el retorno desde [Ajustes](capturas-integracion-v2/06-ajustes-claro.png). En tamaño compacto el pie del mapa aún pierde espacio con un mensaje GPS largo. Se conserva para el control integral del prompt 08. La validación en iPhone, con lectores de pantalla, con GPS físico y la pasada completa en español siguen pendientes.
