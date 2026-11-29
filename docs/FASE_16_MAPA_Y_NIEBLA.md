# Fase 16 · Mapa y niebla

El atlas combina las huellas físicas del GPS y los premios de las fases 12–15. La huella conserva el pergamino claro incluso dentro de un territorio que se desbloquea después. La recompensa tiñe el mapa de sepia y el gris opaco cubre las calles, edificios y topónimos locales fuera de ambas superficies. Las costas, fronteras generales y nombres mundiales dan contexto. La vista territorial distingue las divisiones administrativas de las zonas del juego mediante trazos diferentes.

## Auditoría inicial

- El proyecto ya utilizaba Expo 58, React Native 0.88.1 y MapLibre React Native 11.5.1 con OpenFreeMap, Natural Earth y el relieve Terrarium. Conservamos estas versiones, las atribuciones y las licencias. El repositorio contiene los informes de las fases 12–15 y las tablas y consultas territoriales que sirven de base a la fase 11.
- La máscara anterior pintaba el exterior y el interior de cada bloque por separado. Se observaron juntas y una opacidad del 65 % en el atlas local. La composición actual sustrae todos los fragmentos físicos visibles a franjas mundiales y deriva las líneas suaves del resultado.
- Las recompensas de país y zona dependían siempre del contorno de vista previa. Ahora el mapa consulta las geometrías detalladas del catálogo cuando el zoom y el tamaño lo permiten. La vista de escala pequeña conserva los contornos generalizados del propio catálogo.
- Se guardó el árbol de trabajo anterior, incluidas las fases previas locales, en `%LOCALAPPDATA%\TerraUncoveredToolchain\geography-phase16\before-phase16.tar.gz`. SHA-256 `8B3E01BADC370B7871522C984C75B3C6279C7F607DDDAC6C714DEF15638AAB33`. El APK anterior queda en `before-phase16.apk` en la misma carpeta.

## Cómo está construido

1. `useFog.ts` consulta las peticiones de cámara mediante índices y páginas de SQLite. Reutiliza hasta 36 regiones con un presupuesto de 60.000 unidades de geometría. Un cambio en la cámara cancela la aplicación de un resultado atrasado. Una lectura nueva cede el hilo entre lotes.
2. `territoryGeometry.ts` une las huellas en una cápsula geodésica de radio configurado de 40 m. Su contorno orgánico queda dentro del radio. Los registros antiguos a resolución H3 11 se fusionan y suavizan como superficies. Las celdas estadísticas y las peticiones GPS conservan sus representaciones existentes.
3. `fog.ts` compone las franjas mundiales sin dibujar el límite de los bloques consultados. `unlockGeometry.ts` recorta los premios a la vista acolchada mediante índices de los catálogos públicos. Una concesión superior abre su propia superficie una vez. Cada objetivo y premio individual conserva su estado y fecha. La tinta de premio se aplica a la intersección con la niebla física.
4. `FogLayers.tsx` aplica la capa opaca, el grano, el sepia y un trazo claro en los límites mediante las propiedades `fill-pattern`, `line-blur` y transiciones nativas. El desvanecimiento físico dibuja solo la diferencia de la última revisión. Un premio individual utiliza un fundido y un trazo dorado, con duración mayor para el país. Los avisos agrupan los premios nuevos cuando llegan juntos. Se respeta la reducción de movimiento del sistema y el interruptor del atlas.
5. `positionOverlay.ts` representa la precisión estimada por el GPS con un círculo geodésico a partir de la lectura. El rumbo se deduce de dos muestras recientes y coherentes, con un desplazamiento superior a sus incertidumbres. La posición pierde el color rojo y se etiqueta como última conocida al caducar. El mapa se mueve de forma independiente de la captura GPS y moverlo manualmente libera la cámara.

La textura original del mapa se genera con `node scripts/build-atlas-finishes.cjs`. Tiene grano procedimental periódico de baja opacidad. El mismo script genera la máscara oceánica a partir del complemento de las siluetas de Natural Earth 1:110m y el indicador de rumbo rojo. La textura del papel de los paneles se conserva. Los rótulos mundiales de continentes y océanos usan imágenes transparentes impresas con Noto Serif, en español e inglés. `scripts/build-atlas-world-labels.ps1` los reproduce a partir de las fuentes Regular e Italic y sus posiciones públicas. La ubicación de estos rótulos funciona sin servicios de glifos. La cartografía incorpora datos de elevación reales mediante el sombreado Terrarium. El atlas básico sin conexión contiene los contornos de Natural Earth. El detalle en línea comprende carreteras, edificios, hidrografía y relieve cuando los proveedores disponen de datos.

## Uso y simulación

- Pulsa **Exploración** para abrir el selector de vista y la leyenda. **Recorrido real** muestra la huella guardada. **Territorios** destaca las divisiones de la escala seleccionada. La selección cambia la presentación.
- Los sellos de lugares emblemáticos aparecen en zonas reveladas o cuando consta una visita. **Incluir pendientes** permite ver los objetivos sobre la niebla. Un sello abre la ficha pública. Una pulsación territorial abre el panel inferior con objetivos, distancia nueva, visitas, método y fecha. **Encuadrar territorio** mueve la cámara a petición. La estimación de área suma cada celda cuyo centro cae dentro del contorno de catálogo. Los bordes simplificados pueden afectar esta estimación.
- La brújula vuelve al norte. El control de ubicación lee el GPS a petición. **Seguir GPS** centra sin cambiar la escala cada vez. **Seguir rumbo** orienta el mapa cuando la señal permite estimarlo.
- En el panel de exploración, **Mapa histórico** permite usar el calendario o los accesos rápidos de hoy, siete días, mes y año. La vista de novedades resta lo visible al inicio de la fecha. Las huellas y los premios emplean sus propias marcas temporales. Consultar un período conserva los registros.
- En un development build, activa la simulación existente desde Ajustes. Los escenarios automáticos incluyen Cork a pie, el corredor hacia Kinsale, Reus, Tarragona y Barcelona, y una ruta densa. Los botones de premios introducen evidencia ficticia para que el motor evalúe Cork, Munster, Irlanda, Cataluña y España en su SQLite de simulación. El selector visual permite saltar a encuadres, simular el atlas sin red y comparar la máscara anterior por bloques. Reiniciar la simulación actúa en esa base.

## Límites del visor

El mapa Web Mercator llega a ±85,051°. Las peticiones y geometrías se cortan en el antimeridiano. A partir de zoom 10,5 se dibujan huellas de escala útil para el ancho de 40 m. En zonas antiguas demasiado fragmentadas se pide acercar la cámara para poder tratar los detalles dentro del límite de geometría. Una costa detallada que supera el presupuesto utiliza la vista previa disponible. El atlas local carece de elevación, calles y nombres de detalle descargados. Los paquetes públicos de Irlanda y España permiten consultar sus fronteras y lugares sin red. La fase emplea relieve sombreado y deja las curvas de nivel para una fuente compatible y autorizada.

Las geometrías descargadas dependen de lo que incluye el catálogo. La estimación de superficie del panel requiere un contorno disponible. Los tramos marítimos pueden quedar en el diario como parte de un viaje. El motor territorial solo acredita las partes asignadas a contornos terrestres. La distancia general de expedición conserva su significado previo, con los tramos válidos del recorrido.

## Rendimiento medido

Banco reproducible de Node 22 y SQLite en Windows. Se usaron las mismas bases sintéticas para ambos compositores y siete repeticiones por encuadre. La mediana incluye la lectura indexada y la geometría. La columna de memoria es RSS del proceso Node al final de cada tamaño. El primer encuadre frío de legado denso puede consumir centenares de milisegundos. El mapa reparte ese trabajo entre lotes y reutiliza las geometrías mientras se desplaza la cámara.

| Celdas | SQLite | Mediana región anterior / continua | Mediana calle anterior / continua | RSS continua |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 442.368 B | 114,9 / 124,2 ms | 166,9 / 151,0 ms | 474 MiB |
| 10.000 | 1.814.528 B | 264,6 / 257,3 ms | 229,9 / 191,0 ms | 566 MiB |
| 100.000 | 15.962.112 B | 951,0 / 874,0 ms | 185,1 / 191,5 ms | 573 MiB |
| 1.000.000 | 158.113.792 B | 1.100,0 / 864,8 ms | 222,0 / 175,8 ms | 574 MiB |

La actualización incremental mide 0,7 ms de mediana y 3,8 ms en el percentil 95 en 240 muestras. El procesamiento geométrico GPS mide 0,3 ms de mediana y 1,3 ms en el percentil 95 en 3.600 muestras. Son tiempos de escritorio para los tramos sintéticos.

| Muestra del catálogo | Cálculo previo | Cálculo optimizado |
| --- | ---: | ---: |
| 50 zonas, encuadre mundial | 445 ms | 297 ms |
| 258 países, encuadre mundial | 12.209 ms | 1.389 ms |
| 258 países, encuadre europeo | 3.376 ms | 583 ms |
| 258 países, máximo RSS observado | 1.091 MiB | 265 MiB |
| 2.876 lugares en catálogo, 24 vistas | 166 ms | 112 ms |

La mejora principal viene de generalizar el contorno a 0,45 píxeles, descartar contornos fuera de la franja y evitar una unión mundial. El banco de lugares devuelve como máximo 23 candidatos por consulta en esas 24 vistas. El banco de 258 países es una prueba extrema de caché fría. Las métricas no representan el consumo de batería ni el tiempo de dibujo en iPhone. Los archivos `fog-blocks.json`, `fog-continuous.json`, `benchmark-catalog.json` y `benchmark-catalog-optimized.json` quedan en la carpeta local de la fase.

Para repetir las mediciones, ejecuta `npm run benchmark -- <carpeta>`. Añade `--reuse --blocks` para volver a usar una muestra con la composición anterior. Define `TERRA_ATLAS_BENCHMARK` con la ruta al informe JSON y ejecuta el caso `measures the reward mask` de `tests/unlockIntegration.test.ts`. El banco de la cola GPS y el banco de progreso territorial de las fases anteriores también se ejecutaron directamente.

## Verificación

- Se ejecutaron TypeScript, ESLint, `git diff --check`, Expo Doctor con 20 comprobaciones y las 17 pruebas de Python. La suite habitual de Jest superó 143 pruebas, con dos bancos opcionales que se ejecutaron y aprobaron por separado. Las pruebas cubren enmascarado, unión entre bloques, ventana histórica, antimeridiano, precisión, premios heredados y conservación de estadísticas.
- En Android 16 se abrieron 14 escenas construidas desde expediciones y evidencias sintéticas en SQLite. Se siguieron el Cork desconocido, Cork City a pie, el corredor hacia Kinsale, Cork, Munster e Irlanda. Se probaron Cataluña desconocida, Reus, el corredor hacia Tarragona, el premio catalán y España. Las pruebas de geometría comprueban que Belfast y Zaragoza quedan fuera de los contornos premiados de Irlanda y Cataluña.
- En el perfil con progreso de la fase 15 se conservaron 2.995 celdas, 324 huellas, 2 premios y 11 expediciones al actualizar y abrir el mapa. En el perfil de escenas se compararon los cuatro recuentos antes y después de abrir el mapa. La prueba de controles ejercitó los modos, la ficha, el regreso desde segundo plano y el cambio de conectividad en el emulador.
- Las primeras capturas descubrieron un recorte del botón de expedición en pantallas bajas. En el formato compacto se anclaron el panel inferior y la atribución a la zona segura y se movieron los marcadores al menú de la vista. Las fronteras regionales también pasaron a tomar los contornos originales del catálogo a escalas más cercanas.
- Una muestra de Android, con gestos, apertura y cierre de ficha en el emulador, registró 33 fotogramas, mediana de 34 ms y percentil 95 de 69 ms. El proceso usaba 244.584 KiB de RSS en esa muestra. El tamaño y la mezcla de operaciones limitan lo que permite concluir esta medición.

Para reproducir las capturas, define `TERRA_ATLAS_VISUAL_FIXTURES` con una carpeta vacía fuera de la aplicación y ejecuta `npm test -- --runInBand tests/unlockIntegration.test.ts`. `scripts/qa/android-atlas.ps1` consume esas bases aisladas en un perfil secundario llamado `TerraPhase16QA`. Las fotografías y los informes se guardan fuera de la base de datos real.

El APK de distribución interna se compiló para `arm64-v8a` y `x86_64` con Gradle. `apksigner` confirmó el certificado del APK anterior. SHA-256 `d1d4377a38bf34dea0c1d4662aa8ae343b72b1ffc0046382fd9389663638150e`. Se generó también el bundle Hermes de iOS con `npx expo export --platform ios`. La distribución física en iPhone queda pendiente de firma y pruebas con un dispositivo. Las mediciones de batería, la latencia de animación con GPS físico y una validación de accesibilidad con lectores de pantalla requieren dispositivos o sesiones dedicadas.

## Fuentes y compatibilidad

- Capas, zoom y propiedades de estilo. [Referencia de MapLibre Style](https://maplibre.org/maplibre-style-spec/layers/)
- Cámara, eventos y anclajes. [MapLibre React Native v11](https://maplibre.org/maplibre-react-native/docs/setup/migrations/v11/) · [Camera](https://maplibre.org/maplibre-react-native/docs/components/camera/)
- Teselas, relieve y cartografía local. [OpenFreeMap y atribuciones](https://openfreemap.org/quick_start/#attribution) · [Terrarium](https://github.com/tilezen/joerd/blob/master/docs/formats.md) · [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)
- Fuente de impresión de los rótulos. [Licencia abierta de Noto Serif](../assets/atlas-world-labels/OFL-Noto-Serif.txt)
