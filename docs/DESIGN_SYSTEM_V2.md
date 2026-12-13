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

Los valores de partida se reutilizan de [tokens.ts](../src/design/tokens.ts). Esta especificación dirige su adopción en los siguientes prompts. Los controles flotantes se dibujan sobre superficie opaca, incluso sobre fotografía o niebla. El terracota identifica la acción principal y la posición GPS, cada uno en su capa. El oro narrativo se reserva para sellos, colecciones y el emblema. Selección usa tinta y marca visible. Advertencia y error poseen sus propias tintas y mensaje.

| Rol | Claro | Oscuro |
| --- | --- | --- |
| Fondo / superficie funcional | `#F8F3E9` / `#FFFDF8` | `#211C17` / `#342B22` |
| Editorial / barra de navegación | `#EDE2CB` / `#FBF7EF` | `#2E261E` / `#26201A` |
| Texto principal / secundario | `#211C17` / `#594A3B` | `#F8F3E9` / `#D8CBB4` |
| Borde de control / separador decorativo | `#8A7254` / `#E2D6BE` | `#A38B70` / `#3B3127` |
| Acción / pulsada / texto de acción | `#963F32` / `#7A3126` / `#F8F3E9` | `#9E4537` / `#8B3A2E` / `#F8F3E9` |
| Selección (fondo / texto) | `#211C17` / `#F8F3E9` | `#EDE2CB` / `#211C17` |
| Sello y detalle editorial | `#785B26` | `#B89A61` |
| Correcto (tinta / fondo) | `#455C43` / `#E6ECE2` | `#9DB091` / `#2A3427` |
| Advertencia (tinta / fondo) | `#704917` / `#F5EBD7` | `#D6AF6E` / `#382D1F` |
| Error (tinta / fondo) | `#85251D` / `#F7E3DF` | `#E58A7E` / `#3D2421` |
| Información (tinta / fondo) | `#2F5054` / `#E4ECEE` | `#8CAAB3` / `#253236` |
| Deshabilitado (tinta / fondo) | `#6C5E4F` / `#E6DEC9` | `#AC9E88` / `#3D3329` |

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

**Componentes para el prompt 05.** Consolidar la barra de cinco destinos con variante normal y dos filas para texto ampliado. Extraer de las primitivas existentes los contratos de acción, control flotante, fila, selección, búsqueda, estado vacío y hoja con foco restaurado. Las superficies específicas son la hoja contextual del mapa, la portada fotográfica con ruta de respaldo, el sello con procedencia y el gráfico con descripción equivalente para lector. Al integrar en React Native, conservar la adaptación a escala de fuente y áreas seguras. Las hojas se abren mediante controles explícitos y no dependen de un gesto de arrastre.

### Capturas y alcance de validación

- Pantallas principales: [Mapa regional](capturas-prototipo-v2/01-mapa-regional.jpg), [Explorar](capturas-prototipo-v2/02-explorar.jpg), [Recuerdos](capturas-prototipo-v2/03-recuerdos.jpg), [Pasaporte](capturas-prototipo-v2/04-pasaporte.jpg), [Perfil](capturas-prototipo-v2/05-perfil.jpg).
- Interacciones y estados: [ficha de lugar](capturas-prototipo-v2/06-ficha-de-lugar.jpg), [sello en oscuro](capturas-prototipo-v2/07-sello-oscuro.jpg), [recuerdos vacíos](capturas-prototipo-v2/08-recuerdos-vacio-oscuro.jpg), [bienvenida](capturas-prototipo-v2/09-bienvenida.jpg), [primera huella](capturas-prototipo-v2/10-primera-huella.jpg), [mapa sin conexión y GPS impreciso](capturas-prototipo-v2/11-mapa-compacto-offline.jpg).
- Adaptabilidad: [Perfil grande en inglés con áreas seguras emuladas](capturas-prototipo-v2/12-perfil-grande-oscuro.jpg), [mundial](capturas-prototipo-v2/13-escala-mundial.jpg), [nacional](capturas-prototipo-v2/14-escala-nacional.jpg), [local](capturas-prototipo-v2/15-escala-local.jpg) y [texto al 200 %](capturas-prototipo-v2/16-texto-ampliado.jpg).

Capturas y pruebas en Chromium a 320, 390 y 430 px en vertical y 844 × 390 px en horizontal. Se verificaron retorno con consulta conservada, foco al cerrar con Escape, superposición de hojas, orden de navegación y áreas seguras mediante insets de navegador. La validación en React Native, lectores nativos, gestos y uso en teléfonos se reserva para los hitos de integración. ISS-025 sigue en el registro del mapa.
