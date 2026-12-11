# Fase 37 · Diseño profesional y prototipos

La dirección elegida es **Atlas editorial premium**. «El mapa de tu vida» se expresa con cartografía ilustrada, un pasaporte editorial y controles de lectura rápida. La barra inferior integrada es el punto de partida. En el estudio se puede comparar con una barra flotante.

| Propuesta | Personalidad y mapa | Lectura, accesibilidad y evolución |
| --- | --- | --- |
| Atlas clásico refinado | Sepia, grabados y serif dominante. | Apariencia reconocible a primer vistazo. Exige controlar textura, jerarquía y contraste en ambos sistemas. |
| Exploración contemporánea | Superficies funcionales, tonos más fríos y menor peso editorial. | Escala con facilidad y facilita la lectura densa. La relación con el atlas personal se percibe menos. |
| Atlas editorial premium | Tierra apagada, océano gris verdoso, tinta y marfil, con serif en títulos y láminas. | Conserva personalidad con controles compartidos y texto nativo escalable. La cartografía y la UI pueden evolucionar de forma independiente. |

[Comparativa renderizada y prueba de tamaño](capturas-fase37/direcciones.png) · [Especificación oficial](DESIGN_SYSTEM_V2.md)

Las referencias se usaron para estudiar jerarquía, descubrimiento y composición. Las artes del estudio son originales. El dibujo de costa es ficticio, incluidos sus topónimos y relieve. La iconografía reutiliza los pictogramas propios de Terra y añade glifos originales de trazo a 24 unidades. [Rockstar](https://www.rockstargames.com/reddeadredemption2/) · [Apple Maps](https://www.apple.com/maps/) · [Polarsteps](https://www.polarsteps.com/travel-tracker) · [Fog of World](https://fogofworld.app/) · [Colecciones de Fotos](https://support.apple.com/guide/iphone/browse-your-photo-collections-iph4f36c4148/ios) · [Atlas de David Rumsey](https://www.davidrumsey.com/view/atlases)

## Estudio navegable

Desde la raíz en PowerShell, ejecuta `node node_modules/expo/bin/cli start studio --go` y abre **Terra · Estudio** en Expo Go compatible con SDK 58. En un emulador Android puede usarse `--localhost --port 8097` con `adb reverse tcp:8097 tcp:8097`. El icono de ajustes del encabezado abre el menú del estudio.

- **Cinco pestañas.** Mapa, Explorar, Recuerdos, Pasaporte y Perfil. Hay variantes de barra integrada y flotante.
- **Mapa.** Siete escenarios, zoom ilustrativo, ubicación y precisión de ejemplo, capas, acceso a búsqueda, detalles y novedades.
- **Primera apertura.** Presentación, permiso contextual, espera, primera huella agrupada con primer hallazgo y activación voluntaria. Los estados de permiso pueden probarse desde el flujo.
- **Novedades.** Aviso breve para huella o lugar, tarjeta para sello, territorio, rango o colección, y estado al día.
- **Explorar y Recuerdos.** Búsqueda, lugares, favoritos, catálogo, cronología y variantes. Cámara, notas y selección de importación se simulan en memoria. Tras confirmar se puede deshacer esa selección.
- **Pasaporte y Perfil.** Estados de sello por texto, icono y contorno, progreso de colección, rango y datos esenciales. Ajustes organizados por categorías.
- **Galería.** Colores, tipografía, escala espacial, iconos, formularios, selección, paneles, avisos y estados. Incluye modos claro y oscuro, controles de texto al 100, 150 y 200 % y reducción de movimiento.

El estudio tiene su propio punto de entrada, queda fuera de las rutas y de los módulos del producto y se excluye del archivo de EAS. Sus acciones operan sobre datos ficticios en memoria. Los componentes reutilizables están en `src/components/v2`. El único puente compartido con la interfaz anterior es la lectura del ajuste de reducción de movimiento del sistema.

## Identidad y traspaso

El emblema Horitzó i Rosa dels Vents, la variante monocroma, la firma clara y oscura y los glifos funcionales están en `assets/brand`. El original vectorial del emblema permite exportar a 1.024 px. En la lámina y la galería se revisan las miniaturas a 24, 48 y 120 px. La asignación a iconos de tienda y pantalla de arranque corresponde a una fase de distribución posterior.

Los contratos para el mapa real están en [Sistema de diseño · Cartografía](DESIGN_SYSTEM_V2.md#cartografía-para-la-fase-38). Las comprobaciones de VoiceOver, TalkBack con lector activo, latencia, memoria móvil y diseño en iPhone físico quedan en el protocolo de calidad.

## Verificación

TypeScript, ESLint y la configuración de distribución pasaron. Jest ejecutó 24 suites con 308 pruebas superadas y dos bancos optativos omitidos. Los pares funcionales de texto y los límites seleccionados se verificaron por contraste automatizado.

Se ejecutó React Native en el AVD Android API 36 con Expo Go 58.0.6. Se recorrieron las cinco pestañas, la primera apertura hasta la primera huella y la galería clara y oscura con texto de muestra al 200 %. La captura de texto ampliado motivó adaptar el nivel del título editorial al ancho útil. El menú flotante de Expo se ocultó mediante el parámetro de lanzamiento de desarrollo. [Capturas reales](capturas-fase37/) · [Galería oscura ampliada](capturas-fase37/09-galeria-oscura-200.png)
