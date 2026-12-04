# Sistema de diseño de Terra Uncovered

Terra Uncovered presenta el mapa como un atlas de campo. La interfaz usa cuero oscuro para la navegación, pergamino para el contenido y tinta para separar datos, acciones y estados. Las superficies cartográficas distinguen la huella recorrida, el territorio adjudicado y la niebla mediante su estilo propio. [Motor cartográfico](ATLAS-CARTOGRAFICO.md)

## Identidad y recursos

| Uso | Recurso |
| --- | --- |
| Icono Android | `assets/atlas-adaptive.png` sobre carbón, con `atlas-icon.png` para el icono clásico |
| Icono iOS | `assets/atlas-icon-ios.png`, con fondo opaco |
| Icono temático Android | Brújula de `assets/atlas-symbols/compass.png` con margen en el recurso nativo |
| Pantalla de arranque | La misma ilustración adaptativa sobre carbón en el splash nativo y en `Startup` |
| Firma oscura | `BrandSignature` en la bienvenida, con el símbolo dorado y texto crema |
| Firma clara | `BrandSignature onPaper` en el resumen de expedición, con el símbolo rojo y texto tinta |
| Símbolo compacto | `FieldMark` en cabecera, pasaporte y otros espacios pequeños |

El nombre se pinta con texto nativo y crece con el tamaño elegido por el usuario. La brújula y sus variantes proceden de los recursos originales del proyecto. Los iconos de aplicación conservan el identificador de instalación. El fondo del icono iOS está integrado en el PNG. Android aplica la máscara del lanzador. [Guía de iconos adaptativos](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive) · [Guía de iconos iOS](https://developer.apple.com/design/human-interface-guidelines/app-icons/)

## Paleta

Los valores de interfaz están en [theme.ts](../src/components/theme.ts). Los tonos de terreno y etiquetas geográficas pertenecen al estilo de MapLibre.

| Función | Tokens |
| --- | --- |
| Fondo, navegación y elevación | Carbón `#241E18`, cuero `#342B22`, elevado `#40362A` |
| Papel y contenido | Pergamino `#E8D7B3`, panel `#F0E3C9`, tinta `#33291F`, secundaria `#5C4937` |
| Lectura sobre fondo oscuro | Crema `#F1E5CE`, texto secundario `#C9BBA2`, dorado `#BEA36C` |
| Acción principal, pulsación y peligro | Rojo `#913C2D`, rojo pulsado `#762C22`, error `#852A20` |
| Progreso, actividad y pausa | Musgo `#455C43`, oliva claro `#AAB79B`, terracota clara `#CC7561` |
| Atención, información y pendiente | `#6A4A23`, `#365B60`, `#594835` |
| Borde de control, foco y pulsación en papel | `#846B49`, `#765630`, `#E1CBA3` |
| Deshabilitado | Papel `#E0D3BA`, texto `#62513D`, superficie oscura `#443A30` |
| Capas de diálogo | `scrim` para acciones generales y `privacyScrim` para la clave de recuperación |

El significado de una selección o de un error va acompañado de texto, icono o estado accesible. Las barras del gráfico usan marrón y la selección se subraya. Los sellos de país, región, capital y lugar distinguen su forma o su pictograma además de su tinta.

## Tipografía y medidas

| Uso | Tamaño base y altura de línea |
| --- | --- |
| Encabezado de capítulo | 34 / 41 |
| Ficha territorial | 30 / 37 |
| Título y subtítulo | 24 / 30 y 19 / 25 |
| Firma | 22 / 28 |
| Cifra principal | 32 / 38 con números tabulares |
| Cuerpo, etiqueta y texto secundario | 15 / 22, 14 / 19 y 13 / 18 |
| Metadatos | 12 / 17 |

La serif del sistema en Android y Georgia en iOS se usan en títulos y cifras. La fuente de interfaz nativa se mantiene para texto corrido y controles. Los glifos del mapa siguen el contrato cartográfico. Los espaciados de 4, 8, 12, 16, 22 y 30 dp definen la distancia entre elementos. El margen lateral base es 20 dp. Los radios de 4, 6, 8, 10 y 14 dp corresponden a detalles, campos, paneles, sellos y hojas. Las líneas finas separan contenido. Las sombras `float` y `sheet` reservan relieve para elementos flotantes.

Los componentes comunes permiten que los textos crezcan. Las filas apilan el valor secundario cuando disminuye el espacio efectivo. `Ledger` mide el ancho disponible y cambia a una columna en superficies estrechas. `Page` conserva áreas seguras y permite desplazar las pantallas de lectura.

## Catálogo de componentes de producción

| Componente | Ejemplo real | Convención |
| --- | --- | --- |
| `Page` y `FieldHeader` | Diario, Progreso, ajustes y cabecera del mapa | Un encabezado principal por pantalla. Dar un nombre al botón de perfil o de retorno. |
| `Action` | Abrir mapa, guardar marcador y borrar expedición | Acción principal en rojo, secundaria en papel, discreta con borde oscuro, destructiva con texto y borde de peligro. `pending` bloquea nuevas pulsaciones y anuncia espera. |
| `IconButton` y `FieldIcon` | Volver y abrir perfil | El pictograma decorativo queda fuera del lector. El control de 48 dp lleva un nombre accesible. |
| `Panel` | Ajustes y fichas | Usar papel liso en listas. Reservar `textured` para una portada, detalle de expedición o ficha territorial. |
| `EntryRow` y `Ledger` | Índice, pasaporte, diario y estadísticas | Etiqueta y valor conservan su orden. Las filas que navegan exponen el rol de botón. |
| `AtlasStamp` | Pasaporte, ficha y logros | Comunicar el nombre y estado en el texto contiguo. El sello es decorativo para el lector. |
| `AtlasChoices` | Día, semana, mes y año, categoría de marcador, unidades | Botones de radio con estado `checked`, marcas visibles, selección única y área mínima de 48 dp. |
| `AtlasInput` | Cuaderno, marcadores y clave cifrada | Mantener una etiqueta visible en formularios. En búsqueda breve se admite placeholder acompañado de nombre accesible. |
| `AtlasProgress` | Rango, objetivos, logros y descarga de cartografía | Acepta una fracción. Acota valores finitos, mantiene 100 % para un valor completo y comunica carga o ausencia de dato sin anunciar un porcentaje. |
| `AreaChart` | Superficie por fecha | Si hay medición, cada periodo se puede seleccionar y describe su fecha y valor. Un cero medido va sobre el eje. Un valor desconocido queda sin barra. |
| `EmptyState`, `ReadState`, `ErrorBanner` | Pasaporte vacío, lectura de expediciones, permisos | Explicar qué ocurre y ofrecer un siguiente paso cuando existe. |
| Diálogos | Compartir atlas y restaurar copia cifrada | Fondo atenuado, título claro, cancelación y controles que pueden hacer scroll. |

[Comparación visual y capturas reales de los componentes](FASE_26_IDENTIDAD_VISUAL_Y_DISENO.md)

## Movimiento y accesibilidad

La transición de navegación se gestiona en Expo Router. Los cambios del panel de expedición y el énfasis del sello usan duraciones de 210 ms y 330 ms. MapLibre conserva el fundido de huella nueva de 680 ms y el trazo de premio de 1.150 ms para territorio y 2.100 ms para país. Los avisos del mapa permanecen en la propia vista. El valor de reducción de movimiento se comparte mediante un observador del sistema y se combina con el ajuste local. Durante la primera lectura se elige la presentación estática.

La vibración se configura en Preferencias. Su valor inicial es desactivado. En primer plano puede señalar un nuevo logro o 25.000 m² de descubrimiento acumulado en una expedición en primer plano, con al menos 18 segundos entre pulsos. Se suprime en simulación, con la app en segundo plano y cuando el clasificador detecta vehículo, tren o vuelo.

Los pares comprobados de texto normal alcanzan 4,5:1 y los gráficos funcionales comprobados alcanzan 3:1. Usa fondos estables detrás de controles y etiquetas esenciales. Conserva los nombres de accesibilidad y `checked`, `selected`, `disabled` o `busy` al reutilizar un componente. Comprueba el árbol nativo, el texto ampliado y el lector de pantalla en cada plataforma. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Guía de interacción de Apple](https://developer.apple.com/design/tips/)
