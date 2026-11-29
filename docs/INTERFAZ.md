# Interfaz de Terra Uncovered

El mapa conserva el atlas cartográfico. Sobre él aparece un marco de cuero oscuro con controles dorados, y el diario usa hojas de papel envejecido. Los diecisiete pictogramas de `assets/field-icons/` se dibujaron para la aplicación. La bienvenida utiliza la fotografía de paisaje del proyecto y presenta la exploración y los permisos antes de abrir el mapa.

| Archivo | Responsabilidad |
| --- | --- |
| `src/components/theme.ts` | Colores, tipografía, tamaños táctiles, espaciado, bordes, sombras y tiempos de transición. |
| `src/components/ui.tsx` y `AtlasFields.tsx` | Cabecera, acciones, paneles, estados vacíos, avisos, campos y selectores. |
| `src/screens/ExploreScreen.tsx` | Panel plegable, estado de expedición, precisión y accesos de mapa. |
| `src/components/AreaChart.tsx` y `src/utils/chartPeriods.ts` | Gráfico accesible con columnas seleccionables y períodos del calendario local. |
| `src/components/RoutePreview.tsx` | Miniatura de puntos registrados con separación entre cortes de GPS. El mapa completo está en la ficha. |
| `src/components/FieldFeedback.tsx` | Preferencia háptica local y pulsos en hitos de descubrimiento o logros. |

Las cuatro pestañas son **Mapa**, **Diario**, **Estadísticas** y **Logros**. El perfil local y los ajustes se abren desde la cabecera. El mapa a pantalla completa conserva la escala, la atribución y un único control para salir.

Los gráficos y las miniaturas consultan datos existentes de SQLite. La localización del diario se obtiene con los mismos polígonos locales de ciudades y países que usa el proyecto. Si el primer punto registrado queda fuera de su cobertura, aparece «Lugar sin identificar». La visualización conserva las fechas, notas y métricas del viaje.

La vibración está desactivada al instalar. Se activa desde el perfil y usa la API nativa de Expo Haptics. Las transiciones de pantalla, panel, sellos y niebla respetan el ajuste de movimiento reducido. [Expo Haptics SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/haptics/) · [AccessibilityInfo de React Native](https://reactnative.dev/docs/accessibilityinfo)
