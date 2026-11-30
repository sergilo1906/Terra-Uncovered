# Optimización técnica

El radio de descubrimiento es de 40 m y las celdas nuevas se contabilizan únicamente si quedan enteras dentro de la huella. El límite ordinario para unir dos posiciones es de 150 m. El motor admite hasta 350 m con evidencia de desplazamiento terrestre rápido y continuo. Las interrupciones dejan tramos separados.

## Cadencia y perfiles actuales

El perfil define si la captura admite segundo plano. Los niveles de energía Alta, Equilibrada y Ahorro ajustan las peticiones nativas. En reposo acreditado solicitan 12, 16 y 20 s respectivamente, por debajo de los 27 s admitidos entre dos muestras de permanencia. El filtro de distancia permite las muestras en reposo necesarias para acreditar visitas. Los perfiles de segundo plano también solicitan entregas diferidas en reposo. El cambio de configuración adaptativa se aplica mientras la app está visible. Si queda en segundo plano conserva la última configuración nativa acordada. Estas cifras son peticiones al sistema, y el consumo de batería requiere mediciones en un teléfono. [Auditoría y mediciones actuales](FASE_16_5_AUDITORIA_CORRECTIVA.md)

El índice `cells_overview_tile` de SQLite 12 permite mostrar un resumen geográfico sin leer las celdas de todo el historial. Las máscaras detalladas se siguen calculando por teselas visibles, con caché y actualización incremental.

## Perfiles de ubicación de la primera fase de optimización

| Perfil | Distancia e intervalo solicitados | Cobertura |
| --- | --- | --- |
| Máxima precisión | 5 m y 1,5 s. En movimiento rápido solicita 5 m y 1 s. En reposo confirmado solicita 8 m y 3 s. | Funciona mientras la aplicación está abierta. Usa la velocidad y precisión de las posiciones ya recibidas. |
| Equilibrado | 8 m y 2,5 s. | Admite otra aplicación abierta y pantalla bloqueada con permiso de ubicación en segundo plano. |
| Ahorro | 14 m y 3,5 s, con entrega diferida de hasta unos 12 s según el sistema. | Admite segundo plano. Puede dejar huecos en curvas cortas, viajes rápidos o si el sistema interrumpe la entrega de un lote. |
| Pausado | Sin suscripción GPS. | Mantiene la expedición abierta hasta reanudarla o finalizarla. |

Son valores solicitados. Android puede entregar muestras más tarde y iOS se rige por el filtro de distancia y el sistema. Los modos de segundo plano mantienen sus solicitudes nativas y el servicio visible de Android. La app no registra nuevos puntos mientras el sistema la mantiene detenida. El GPS y SQLite funcionan aunque la capa cartográfica esté sin red. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

## Renderizado y almacenamiento

- El cálculo H3 reutiliza hasta 1.024 contornos y aplica la prueba de inclusión con las mismas coordenadas. Los límites regionales se empaquetan en 16 archivos. La consulta carga el paquete pertinente y prepara como máximo cuatro índices de país.
- La niebla consulta las teselas visibles y lee hasta 192 huellas por página SQLite. Las une en bloques de hasta 64 con pausas para que JavaScript atienda la interfaz. La intersección y la unión siguen ejecutándose en JavaScript. MapLibre anima la transición de opacidad y recibe geometría nueva cuando cambia la máscara.
- El diario pagina en SQLite de 24 en 24. El mapa de detalle usa una muestra de puntos y la exportación lee la ruta completa bajo demanda. El panel de exploración lee la expedición activa, los totales y los logros en vez de recuperar la lista histórica.
- La migración v7 sustituye el índice de orden del diario y elimina el índice espacial completo redundante. SQLite puede reutilizar las páginas liberadas en instalaciones actualizadas. El tamaño físico de esas bases puede tardar en disminuir. La migración conserva las celdas, las huellas y las rutas.
- En los ajustes se puede consultar y limpiar la caché ambiental del mapa. El límite de recursos es de 32 MiB. El tamaño mostrado incluye el archivo de SQLite, sus auxiliares y el espacio reutilizable. Sin Internet, la app muestra el atlas local y la máscara del progreso. La cartografía detallada vuelve a solicitarse al recuperar la conexión. [MapLibre OfflineManager](https://maplibre.org/maplibre-react-native/docs/modules/offline-manager/) · [OpenFreeMap](https://openfreemap.org/quick_start/)

## Mediciones reproducibles en Windows

El script `node --expose-gc scripts/benchmark-fog.cjs` crea cuatro bases de prueba con celdas H3 válidas y mide siete ejecuciones por vista con Node 22 y SQLite. La apertura incluye la conexión y la comprobación de migraciones. Las bases se crean completas con cada esquema. La migración de una instalación puede dejar páginas libres reutilizables dentro del archivo. Todas las bases dieron `ok` en `PRAGMA quick_check`.

| Celdas | SQLite antes → después (MiB) | Vista de calle, mediana antes → después (ms) | CPU en vista urbana, mediana antes → después (ms) | RSS del proceso antes → después (MiB) |
| --- | ---: | ---: | ---: | ---: |
| 1.000 | 0,340 → 0,313 | 313,9 → 192,8 | 328 → 265 | 469 → 462 |
| 10.000 | 1,899 → 1,621 | 424,9 → 342,0 | 485 → 453 | 563 → 552 |
| 100.000 | 17,965 → 15,113 | 373,0 → 279,0 | 1.765 → 1.344 | 564 → 569 |
| 1.000.000 | 179,102 → 150,680 | 377,5 → 199,0 | 1.577 → 1.312 | 562 → 566 |

La apertura de la base de un millón de celdas pasó de 9,60 a 2,26 ms. La actualización incremental de la máscara bajó de 6,6 a 4,3 ms en el percentil 95. El procesamiento de 3.600 posiciones sintéticas, equivalentes a tres horas de ruta, pasó de 1,6 a 0,3 ms de mediana y de 9,4 a 1,7 ms en el percentil 95.

La vista urbana densa de un millón de celdas tardó 1.604 ms antes y 1.914 ms después en tiempo transcurrido. Esa vista sigue siendo el cuello de botella para reconstrucciones de territorio histórico H3. El RSS incluye el generador de datos del benchmark y se mantuvo en un rango similar. En la ruta sintética el heap sin recolección forzada varió de 139 a 281 MiB con el código actual. Al ejecutar el motor GPS por separado y forzar la recolección cada 600 posiciones, el heap retenido se mantuvo en 26 MiB en los seis puntos de control. Quedan por medir los fotogramas, la memoria y el impacto sobre la batería en teléfonos físicos.

## Rendimiento visual en el emulador Android

En el mismo emulador x86_64 se abrió cada base sin Internet y se hicieron ocho desplazamientos alternos del mapa. UIAutomator midió desde el lanzamiento hasta detectar el mapa. `dumpsys gfxinfo` registró el tiempo de los fotogramas durante los gestos. Cada fila recoge una ejecución de cada APK.

| Celdas | Lanzamiento y detección, antes → después (ms) | Percentil 95 del fotograma, antes → después (ms) |
| --- | ---: | ---: |
| 1.000 | 8.356 → 9.990 | 53 → 65 |
| 10.000 | 7.647 → 5.831 | 69 → 69 |
| 100.000 | 4.740 → 5.620 | 65 → 81 |
| 1.000.000 | 5.177 → 6.051 | 73 → 61 |

En la repetición con un millón de celdas, la memoria proporcional (PSS) del proceso fue de 179.123 KiB antes y 178.869 KiB después. El percentil 95 del fotograma pasó de 69 a 65 ms y la detección del mapa pasó de 6.789 a 7.968 ms. Las mediciones incluyen el tiempo de sondeo y la carga del emulador. Hubo fotogramas lentos con todas las bases. Los resultados de apertura y fluidez requieren confirmación en un teléfono físico.

En el emulador, **Limpiar caché cartográfica** redujo el espacio de 4,24 a 0,06 MiB. El progreso de la muestra conservó sus 1.000 celdas, su superficie y su expedición.

## Continuidad del GPS en Android

Se usó el proveedor de ubicación del emulador Android con el modo Ahorro y una ruta de prueba. El número de puntos persistidos aumentó con la pantalla apagada (240 → 244), con otra app abierta (244 → 250), con Internet desactivado (250 → 255) y con el modo de bajo consumo de Android activo (255 → 258). Con la ubicación desactivada el recuento se mantuvo en 258. Al recuperarla, se añadieron seis puntos y se abrió otro segmento. Tras forzar el cierre, el recuento permaneció fijo hasta volver a abrir la app. Se verificó manualmente que volvió a registrar datos y que se pudo terminar la expedición. La comprobación inicial por interfaz agotó su espera durante ese último paso.
