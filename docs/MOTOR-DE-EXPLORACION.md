# Motor de exploración

Terra Uncovered retira la niebla al recibir una posición GPS válida durante un viaje. Cada observación abre un radio geodésico de 40 metros, independiente del zoom y de la latitud. Un movimiento de cámara, una consulta puntual de ubicación y un marcador se limitan a cambiar lo que el usuario ve en pantalla.

## Responsabilidades

| Módulo | Responsabilidad |
| --- | --- |
| `location/fixes.ts` y `exploration/engine.ts` | Filtrar posiciones del sistema y decidir si se acepta una observación aislada o un tramo continuo. |
| `database/explorationRepository.ts` y `database/fogCells.ts` | Confirmar el viaje, las huellas y los totales en SQLite. Leer las huellas que intersectan el área visible. |
| `exploration/territory.ts` y `maps/territoryGeometry.ts` | Construir en coordenadas geográficas el terreno descubierto y fusionarlo por teselas. |
| `maps/useFog.ts`, `maps/fogTiles.ts` y `maps/FogLayers.tsx` | Recortar la máscara inversa, reutilizar la caché de la vista, difuminar el borde y fundir solo la diferencia nueva. |

## GPS y persistencia

El motor admite hasta 22 m de incertidumbre. Las muestras nativas deben ser recientes y se excluyen las que el sistema identifica como simuladas. Para la recepción diferida de segundo plano se admite una ventana mayor. Se ignoran marcas de tiempo repetidas y desordenadas y saltos incompatibles con el tiempo y la incertidumbre. El margen de movimiento reduce aperturas debidas al ruido cuando el dispositivo está quieto. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/)

Se conectan tramos de hasta 150 m si la señal es continua y las posiciones implicadas tienen como máximo 16 m de incertidumbre. Los cortes largos y los saltos entre observaciones creíbles empiezan otro tramo. Funciona con intervalos habituales a pie, en bicicleta y en coche. En un túnel, la primera posición recuperada abre su propia huella. Los tramos que cruzan grandes distancias quedan separados en el diario y en el mapa.

La migración a SQLite v5 añade radio, origen e índice espacial a los puntos de ruta. Mantiene las sesiones y celdas históricas de resolución 11. Para puntos nuevos la resolución 13 estima de forma conservadora la superficie. Solo se cuentan celdas completas dentro de los discos y se excluyen las que se solapan con celdas históricas. La superficie contabilizada puede ser menor que la huella visual por el margen sin celdas completas en su contorno. Repetir un recorrido idéntico mantiene el mismo total. El difuminado y las transiciones pertenecen al renderizador. [Tabla de áreas de H3](https://h3geo.org/docs/core-library/restable/)

## Máscara

Las huellas se fusionan como polígonos geográficos. La máscara inversa cubre el terreno restante con un relleno opaco sobre las capas de detalle. Un contorno gris parduzco con `line-blur` suaviza el lado visible de la frontera. MapLibre React Native 11.5.1 admite esta propiedad de las capas de línea en Android e iOS. Se eliminan las aristas creadas por los recortes entre teselas. El contorno de cada huella se retrae ligeramente para dibujar la irregularidad dentro del radio físico. El fundido de 680 ms usa solo la superficie que acaba de pasar de cubierta a visible y respeta el ajuste de movimiento reducido. [Especificación de `line-blur`](https://maplibre.org/maplibre-style-spec/layers/#line-blur) · [Capas de MapLibre React Native](https://maplibre.org/maplibre-react-native/docs/components/layer/)

Las huellas se leen a partir del zoom 10,5. El atlas mundial conserva las referencias generales. Los bloques históricos excepcionalmente fragmentados pueden permanecer cubiertos en la vista lejana hasta que el zoom permita consultarlos con menos geometría. La caché actualiza los bloques próximos al último GPS y la cartografía base permanece montada. El mapa corta la geometría en el antimeridiano y la proyección Web Mercator llega a ±85,051°. La adquisición de GPS y SQLite funcionan con la cartografía desconectada cuando el sistema entrega ubicaciones.

## Simulador de desarrollo

En una development build, abre **Ajustes**, activa **Simulación de desarrollo**, elige la ruta y toca **Reproducir ruta** en **Explorar**. Hay ocho recorridos ficticios. Urbana y montaña simulan caminatas. Rural simula bicicleta. Autopista simula circulación en coche. Los otros cuatro comprueban un cambio de país, el corte de señal, la repetición de un recorrido y los tramos de un viaje largo. El reloj de las muestras se separa del ritmo de reproducción para ensayar pausas y viajes largos en segundos.

La simulación usa `terra-uncovered-simulation.db`. Para repetir desde cero, usa **Borrar progreso simulado** mientras la simulación esté activada. La compilación de producción omite esta interfaz.

## Verificación del 27 de noviembre de 2026

Pasaron 60 pruebas automatizadas, TypeScript, ESLint y la comprobación de dependencias de Expo. Las pruebas cubren los ocho escenarios, geometría en el antimeridiano y cerca de los polos, ventanas de GPS, corte de señal, repetición, cambio de país, migración y reapertura de SQLite. Android compiló los APK de desarrollo y de producción. Expo exportó los bundles Hermes de Android e iOS.

En el emulador Android 16 se actualizó una instalación con 654,27 km². La cifra se mantuvo tras instalar, cerrar la app, reiniciar Android y perder Internet. En la base de simulación, el mapa vacío mantuvo 0 m² al mover la cámara. La ruta urbana abrió 15.294 m². Reproducirla de nuevo mantuvo esa cifra y el atlas la recuperó al cerrar y volver a abrir. Tras reintentar la cartografía se observaron las calles reales solo dentro del contorno difuminado. El escenario del túnel dejó la niebla intacta entre la ruta urbana y la posición recuperada. Las capturas se guardaron en `dist/capturas-exploracion/`. La comprobación nativa de iOS y las pruebas de campo con teléfonos físicos quedan pendientes.

## Rendimiento medido en Windows

`npm run benchmark` usa bases SQLite temporales. Ejecuta cada vista siete veces con 240 observaciones de ruta y un historial H3 fragmentado de distinto tamaño. Las cifras incluyen lectura, cálculo de la máscara y serialización. La vista mundial omite las consultas de detalle. La memoria corresponde al proceso de Node.

| Celdas históricas | Regional en zoom 12, mediana / p95 | Calle en zoom 15, mediana / p95 | GeoJSON regional | Base SQLite |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 95,5 / 227,5 ms | 142,5 / 200,2 ms | 98.630 bytes | 303.104 bytes |
| 10.000 | 218,3 / 259,8 ms | 191,1 / 214,8 ms | 137.407 bytes | 1.937.408 bytes |
| 100.000 | 917,6 / 927,4 ms | 208,1 / 260,7 ms | 190.044 bytes | 18.784.256 bytes |

La prueba de actualización incremental de una tesela aplicó 240 observaciones y obtuvo 3,7 ms en p95. Esta medición se ejecuta en Node y mide geometría. La tasa de fotogramas, la precisión del GPS y la batería en teléfonos físicos requieren pruebas de dispositivo.
