# Interfaz de Terra Uncovered

El mapa ocupa la pantalla y el encabezado indica el territorio visible o seleccionado. La barra inferior usa tinta oscura y el pergamino distingue fichas y recuerdos. Los pictogramas de `assets/field-icons/` se dibujaron para la aplicación. La bienvenida combina una carta mundial de Natural Earth con una ilustración original en cuatro pasos y permite abrir el mapa directamente.

| Archivo | Responsabilidad |
| --- | --- |
| `src/components/theme.ts` | Colores, tipografía, tamaños táctiles, espaciado, bordes, sombras y tiempos de transición. |
| `src/components/ui.tsx` y `AtlasFields.tsx` | Cabecera, acciones, paneles, estados vacíos, avisos, campos y selectores. |
| `src/components/Editorial.tsx` | Filas de catálogo, sellos, cifras alineadas y estados de lectura. |
| `src/components/TerritoryRecord.tsx` | Ficha común al mapa y al detalle territorial. Separa presencia, objetivos y superficie. |
| `src/screens/ExploreScreen.tsx` | Panel plegable, estado de expedición, precisión y accesos de mapa. |
| `src/components/AreaChart.tsx` y `src/utils/chartPeriods.ts` | Gráfico accesible con columnas seleccionables y períodos del calendario local. |
| `src/components/RoutePreview.tsx` | Miniatura de puntos registrados con separación entre cortes de GPS. El mapa completo está en la ficha. |
| `src/components/FieldFeedback.tsx` | Preferencia háptica local y pulsos en hitos de descubrimiento o logros. |

Las cuatro pestañas son **Mapa**, **Explorar**, **Pasaporte** y **Progreso**. Ajustes se abre desde la cabecera. La vista a pantalla completa conserva la escala, la atribución y un control para salir. Los elementos del filtro actúan únicamente sobre la presentación.

Los gráficos y las miniaturas consultan datos existentes de SQLite. La localización del diario se obtiene con los mismos polígonos locales de ciudades y países que usa el proyecto. Si el primer punto registrado queda fuera de su cobertura, aparece «Lugar sin identificar». La visualización conserva las fechas, notas y métricas del viaje.

La vibración se activa desde Ajustes y usa la API nativa de Expo Haptics. Las transiciones de pantalla, panel, sellos y niebla respetan el movimiento reducido del sistema y de la app. [Expo Haptics SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/haptics/) · [AccessibilityInfo de React Native](https://reactnative.dev/docs/accessibilityinfo) · [Informe de la fase 17](FASE_17_DISENO_UI_UX.md)
