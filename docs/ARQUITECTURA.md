# Arquitectura de Terra Uncovered

Terra Uncovered registra los lugares por los que pasas y retira la niebla del atlas. La aplicación funciona sin cuenta. La base de datos está en el teléfono. OpenFreeMap y Mapzen sirven las teselas visibles cuando hay conexión y reciben las solicitudes del mapa. Natural Earth aporta la vista mundial y los datos geográficos locales.

## Cómo está organizado el proyecto

| Ruta | Responsabilidad |
| --- | --- |
| app/ | Navegación de Expo Router. El inicio abre la bienvenida o las cinco pestañas. |
| src/screens/ y src/components/ | Pantallas, formularios, tema y controles compartidos de React Native. |
| src/location/ | Permisos, perfiles de Expo Location y recepción en segundo plano con Expo Task Manager. |
| src/exploration/ | Validación GPS, distancia geodésica, celda H3 e identificación local de países y ciudades. |
| src/database/ | SQLite, migraciones, transacciones, consultas y estadísticas. |
| src/maps/ | Estilos de MapLibre, cámara, partición de la vista y máscaras de niebla. |
| src/services/ | Estado compartido, niveles, logros y exportación de copias. |
| src/i18n/ | Textos y etiquetas de accesibilidad en español e inglés. |
| src/types/ y src/utils/ | Tipos de datos y operaciones de fechas, unidades y coordenadas. |
| assets/ | Texturas, iconos y capas locales. |
| scripts/, plugins/ y tests/ | Herramientas de Windows, auditoría, datos geográficos y pruebas. |
| app.json y eas.json | Configuración nativa reproducible y perfiles de compilación interna. |
| android/, .expo/, dist/ y node_modules/ | Código generado, metadatos locales, compilaciones y dependencias instaladas. |

React Native y TypeScript definen la interfaz y tipos. Expo SDK 58 integra las APIs del dispositivo. MapLibre renderiza el atlas. H3 divide la superficie terrestre y polygon-clipping recorta la niebla. Expo SQLite almacena el progreso. Jest verifica el motor, las consultas y las migraciones.

## De una posición GPS al mapa

1. Al iniciar un viaje se pide ubicación precisa. El modo de segundo plano y el de ahorro también piden permiso permanente.
2. Expo Location entrega posiciones, primero al observador activo o a la tarea de segundo plano. La tarea se registra desde index.js y puede escribir aunque React no esté mostrando la pantalla.
3. El motor rechaza muestras sin precisión, fuera de orden o con velocidades imposibles. Compara la última muestra válida y el último movimiento. Solo conecta segmentos de hasta 150 m con señal continua. Una pausa o un corte registra un nuevo tramo.
4. H3 asigna identificadores de resolución 11 a las celdas. El círculo de 10 km selecciona las celdas que lo tocan. La superficie se obtiene con H3 para cada identificador.
5. Una transacción de SQLite registra celdas, rutas, visitas y acumulados. El mapa solo se actualiza después de confirmar la transacción. Mover la cámara, hacer zoom o guardar un marcador no inicia el descubrimiento.

## Base de datos

| Tabla | Contenido y uso |
| --- | --- |
| cells | Clave H3 única, centro, superficie, primera y última fecha, visitas e índice espacial. |
| trips | Sesión, perfil, pausas, anclaje GPS, datos confirmados, título y notas. |
| route_points | Puntos ordenados por sesión y fecha. El número de tramo indica dónde se corta la línea. |
| statistics | Totales que se actualizan junto a las celdas y viajes. |
| daily_exploration | Totales por día local. Los intervalos que cruzan medianoche se reparten. |
| visited_places | Visitas únicas identificadas mediante polígonos locales. |
| achievements | Identificadores de logros obtenidos y su fecha cuando se conoce. |
| markers | Nombre, categoría y posición de cada marcador. |
| personal_goals | Meta y unidad elegida de cada período. |
| preferences | Idioma, perfil GPS y pantalla inicial. |

Las escrituras son parametrizadas y usan transacciones. SQLite funciona en modo WAL y el código serializa las escrituras de cada base. La simulación de desarrollo dispone de un archivo SQLite distinto. La copia local es una instantánea SQLite coherente e incluye información personal. La aplicación omite valores históricos sin respaldo en las posiciones o las fechas originales.

## Dos cuadrículas diferentes

H3 decide qué territorio está descubierto. Las teselas Web Mercator deciden qué parte de esa información necesita el mapa ahora. La base tiene un índice ordenado por prefijos. Cada prefijo permite consultar una tesela junto con una franja vecina para tratar las celdas que cruzan su borde.

Para dibujar la máscara, se parte del rectángulo de la tesela y se restan los polígonos H3. La máscara se actualiza al entrar en otro conjunto de teselas. La caché reutiliza resultados y se invalidan las teselas cercanas a descubrimientos nuevos. En vistas densas por debajo del zoom 13 se usa una muestra conservadora. Al acercarse se recupera el detalle. El área guardada se calcula con todas las celdas.

La geometría se divide en el antimeridiano. El atlas Web Mercator llega a ±85,051° de latitud. El motor H3 admite coordenadas más cercanas a los polos. La vista mundial incluida tiene el detalle propio de Natural Earth 1:110m.

## Estadísticas y consumo

El total de superficie cuenta cada celda una vez. El nivel suma 1 XP por cada km² único. Con el radio de 10 km, la primera posición puede dar unos 315 XP. Los logros ya obtenidos conservan su fecha. Distancia y tiempo se calculan solo cuando las posiciones sostienen un tramo. Los países usan polígonos Admin 0 de Natural Earth. Las ciudades requieren coincidencia con un área urbana identificable y cercanía a su centro. Su cobertura es parcial. [Licencia de Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)

El GPS solo se activa al localizar el mapa o al iniciar un viaje. El modo activo solicita 8 m y 2 s en Android. Segundo plano solicita 12 m y 4 s. Ahorro solicita 25 m y 10 s con lotes diferidos. iOS aplica el filtro de distancia del sistema. Pausar cancela la captura. La app se mantiene en condiciones de registrar con la pantalla bloqueada solo mientras el sistema entrega ubicaciones. [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/) · [Expo Task Manager SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/task-manager/)

## Posibles mejoras

Medir energía, latencia del GPS y memoria en teléfonos de distintos fabricantes. Ampliar la cobertura de ciudades con fuentes locales verificadas. Evaluar una representación comprimida de grandes áreas exploradas. Añadir importación guiada de copias, con comprobación del esquema y vista previa de los datos.
