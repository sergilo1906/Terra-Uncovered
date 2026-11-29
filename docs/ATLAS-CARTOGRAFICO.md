# Atlas cartográfico

Terra Uncovered usa una paleta de pergamino, tinta sepia, agua gris azulada y rojo de ubicación. La cartografía real se dibuja con MapLibre y la superficie registrada sigue saliendo de las celdas H3 almacenadas en SQLite.

| Escala | Referencias que aparecen |
| --- | --- |
| Mundial | Silueta de Natural Earth, continentes, océanos y países según el zoom. |
| Regional | Relieve sombreado, núcleos principales, ríos, lagos y vías importantes. Las cumbres etiquetadas y sus cotas proceden de OpenMapTiles. |
| Local | Calles rotuladas, puentes, senderos a trazos, vegetación, edificios, ferrocarril y una selección de puntos de interés. |

La versión en línea usa teselas de OpenFreeMap y el esquema OpenMapTiles. Los datos de detalle y las etiquetas locales quedan bajo la máscara de niebla. Las referencias mundiales quedan por encima. La escala lejana conserva la representación conservadora del territorio registrado. Los proveedores mantienen sus créditos enlazados desde el mapa. [OpenFreeMap](https://openfreemap.org/quick_start/#attribution) · [Esquema OpenMapTiles](https://openmaptiles.org/docs/schema/) · [OpenStreetMap](https://www.openstreetmap.org/copyright)

El sombreado se calcula en MapLibre con alturas del DEM Terrarium de Mapzen. La intensidad cambia con el zoom. Cuando faltan esos datos el fondo conserva la tinta y el papel. El atlas sin red usa los polígonos locales de Natural Earth. El detalle regional depende de la red y los rótulos offline de los glifos que ya estén en caché. [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) · [Atribuciones de elevación](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) · [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)

Las ciudades, países y calles usan Noto Serif. Lagos y ríos usan Noto Sans Italic. El proveedor de glifos entrega rangos PBF de estas familias, bajo la SIL Open Font License 1.1. La app consulta ese servicio para obtener formas de letras y mantiene las preferencias de cámara en el dispositivo. [Noto Serif y licencia](https://github.com/google/fonts/blob/main/ofl/notoserif/OFL.txt) · [Noto Sans y licencia](https://github.com/google/fonts/blob/main/ofl/notosans/OFL.txt) · [Servicio de glifos](https://mapmap.ai/docs/maps#fonts-and-sprites)

## Recursos originales

La textura de los paneles en [atlas-engraving-paper.jpg](../assets/atlas-engraving-paper.jpg) se creó con ImageGen integrado. El mapa usa [atlas-print-grain.png](../assets/atlas-print-grain.png), un grano de 256 × 256 px generado con bordes periódicos por `scripts/build-atlas-finishes.cjs`. Los siete símbolos de [atlas-symbols](../assets/atlas-symbols/) se dibujaron con geometría original para la brújula, ubicación, centrado, cumbres, marcadores, favoritos e interés. El mismo script genera la flecha de rumbo a partir de un dibujo original.

> Use case: historical-scene. Asset type: original raster material for an interactive nineteenth-century style world atlas. Primary request: create a seamless square scan of warm pale sepia paper, with very fine irregular cellulose fibers, subtle dispersed age mottling and a quiet matte printed feel. Composition: completely flat overhead, even light and edge-to-edge paper, visually continuous along opposite edges, no large-scale gradients, edge darkening, or dominant repeating features. Palette: pale warm beige close to #E5D3B0 and #F0E1C4, extremely low contrast suitable under text and delicate engraved lines. Avoid: ink marks, drawn geography, symbols, stamps, type, logos, watermarks, folds, edges, high-contrast stains, shadows, borders, or any existing game imagery. Square 1:1.

## Cámara

Al terminar un gesto o una acción de cámara, la app guarda centro, zoom y orientación como una preferencia local. La vista se recupera al reiniciar y al cambiar de estilo. El zoom agrupa pulsaciones consecutivas durante la transición. El centrado y el regreso al norte respetan el ajuste de movimiento reducido, al igual que el fundido de la niebla. La cámara del modo de simulación queda fuera de la preferencia real.

## Verificación local del 27 de noviembre de 2026

Las capturas de `dist/capturas-atlas/` proceden del emulador Android 16 (API 36) con aceleración gráfica. Usan teselas reales y posiciones GPS inyectadas en el emulador. Se comprobó la vista mundial a 2.000 km, el relieve y las cotas de la Sierra de Guadarrama a 500 m y el detalle de las calles de Madrid a 100 m. Otra captura muestra cómo el límite de las celdas guardadas corta la cartografía en la niebla.

La actualización sobre la instalación existente conservó los 654,27 km² del conjunto de prueba. Se comprobaron el centrado, el desplazamiento, el pellizco, la rotación, el regreso al norte y la pantalla completa. La cámara recuperó la escala mundial y una vista girada de 306° tras cerrar y volver a abrir. Al cortar la red apareció el atlas local en la misma posición, y el detalle regresó al restablecer la conexión. Inspeccionar el mapa y centrar la ubicación fuera de un viaje mantuvo la superficie descubierta. En el emulador se guardó un favorito, se abrió al tocar su símbolo en el mapa y se borró al terminar la prueba.

Jest ejecutó 46 pruebas. Se validaron los estilos español, inglés y local de MapLibre, la continuidad de la máscara en teselas densas, el antimeridiano y la serialización de la cámara. Pasaron TypeScript, ESLint, `expo install --check` y `assembleRelease` de Android. Expo exportó bytecode Hermes para Android e iOS. La validación nativa de iOS y la prueba en un teléfono físico quedan pendientes.

El benchmark local ejecutó siete veces cada vista sobre bases SQLite de 1.000, 10.000 y 100.000 celdas. Estas medianas incluyen consultas y geometría de la máscara en Node sobre Windows. La vista regional del benchmark se mide a zoom 11. La memoria corresponde al proceso de Node. En el emulador, al abrir una vista regional con muchos descubrimientos, la máscara conservó temporalmente el recorte anterior hasta completar la consulta nueva. La fluidez de renderizado en teléfonos requiere una medición nativa.

| Celdas | Mundial | Regional | Calle | SQLite | Memoria de proceso |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1.000 | 5,1 ms | 4,5 ms | 25,7 ms | 241.664 bytes | 125 MiB |
| 10.000 | 10,5 ms | 19,4 ms | 44,4 ms | 1.613.824 bytes | 125 MiB |
| 100.000 | 104,2 ms | 136,9 ms | 46,7 ms | 15.761.408 bytes | 126 MiB |
