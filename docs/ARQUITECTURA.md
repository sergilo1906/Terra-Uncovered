# Arquitectura de Terra Uncovered

Terra Uncovered registra los lugares por los que pasas y retira la niebla del atlas. La aplicación funciona sin cuenta. La base de datos está en el teléfono. OpenFreeMap y Mapzen sirven las teselas visibles cuando hay conexión y reciben las solicitudes del mapa. Natural Earth aporta la vista mundial y los datos geográficos locales.

## Cómo está organizado el proyecto

| Ruta | Responsabilidad |
| --- | --- |
| app/ | Navegación de Expo Router. El inicio abre la bienvenida o las cuatro pestañas. |
| src/screens/ y src/components/ | Pantallas, formularios, tema y controles compartidos de React Native. |
| src/location/ | Permisos, perfiles de Expo Location, ciclo del GPS en una expedición y recepción en segundo plano con Expo Task Manager. |
| src/exploration/ | Validación GPS, distancia geodésica, celda H3 e identificación local de países y ciudades. |
| src/database/ | SQLite, migraciones, transacciones, consultas y estadísticas. |
| src/maps/ | Estilos de MapLibre, cámara, partición de la vista y máscaras de niebla. |
| src/geography/ y tools/geography/ | Consulta GPS local, instalación de paquetes y generador cartográfico en Python. |
| src/landmarks/ y tools/geography/landmarks/ | Fichas públicas, áreas de detección, selección de objetivos y reglas de permanencia GPS. |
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
3. El motor filtra el origen y la edad de las muestras nativas y rechaza coordenadas imprecisas, fuera de orden o físicamente incoherentes. Solo conecta segmentos de hasta 150 m con señal y precisión suficientes. Una pausa o un corte registra un nuevo tramo.
4. Cada observación abre una huella geodésica de 40 m. H3 13 contabiliza las celdas completas dentro de la huella. La superficie histórica H3 11 permanece en la base, y se comprueba su solapamiento antes de sumar área nueva.
5. Una transacción de SQLite registra celdas, rutas, visitas y acumulados. El mapa solo se actualiza después de confirmar la transacción. Mover la cámara, hacer zoom o guardar un marcador no inicia el descubrimiento.

## Base de datos

| Tabla | Contenido y uso |
| --- | --- |
| cells | Clave H3 única, centro, superficie, primera y última fecha, visitas e índice espacial. |
| trips | Sesión, perfil, pausas, anclaje GPS, datos confirmados, título y notas. |
| route_points | Puntos por sesión y fecha, con número de tramo. Los registros nuevos incluyen radio, extremo anterior e índice espacial para reconstruir sus huellas. |
| territory_strokes | Huellas permanentes con índice espacial, leídas por páginas cuando la cámara necesita reconstruir la niebla. |
| statistics | Totales que se actualizan junto a las celdas y viajes. |
| daily_exploration | Totales por día local. Los intervalos que cruzan medianoche se reparten. |
| visited_places | Visitas únicas identificadas mediante polígonos locales. |
| place_visits | Observaciones por territorio, expedición y día para consultar el historial del pasaporte. |
| expedition_archive | Totales de expediciones terminadas necesarios para los logros y los desafíos. |
| achievements | Identificadores de logros obtenidos y su fecha cuando se conoce. |
| markers | Nombre, categoría y posición de cada marcador. |
| personal_goals | Meta y unidad elegida de cada período. |
| preferences | Idioma, perfil GPS y pantalla inicial. |
| geography_pending y geography_visits | Referencias temporales a puntos de ruta y primeras o últimas observaciones territoriales confirmadas. SQLite v8. |
| poi_evidence, poi_candidates, poi_visits y poi_events | Muestras pendientes, permanencia provisional, visitas confirmadas y primer aviso por lugar. SQLite v9. |

Las escrituras son parametrizadas y usan transacciones. SQLite funciona en modo WAL y el código serializa las escrituras de cada base. La simulación de desarrollo dispone de un archivo SQLite distinto. La exportación de una instantánea SQLite con datos personales ofrece cifrado AES-256-GCM por defecto. Los valores históricos sin fecha o posición comprobable se conservan sin asignarles una fecha o lugar supuesto. [Seguridad de las copias](SEGURIDAD-Y-PRIVACIDAD.md)

Los catálogos públicos se instalan en archivos separados. El seguimiento territorial y el detector de visitas consultan los polígonos después de registrar las posiciones de una expedición. [Generador mundial y catálogos locales](FASE_12_GENERADOR_GEOGRAFICO.md) · [Capitales y lugares](FASE_13_CAPITALES_Y_LUGARES.md)

## Huellas geodésicas y máscara

H3 contabiliza superficie. Las huellas guardadas en SQLite definen el terreno visible. Las teselas Web Mercator y su índice de prefijos sirven para consultar la zona que necesita la cámara, con margen para las huellas que atraviesan un borde.

La máscara inversa resta las huellas fusionadas a cada tesela. El renderizador redondea el contorno histórico y apoya el difuminado en la línea del borde geográfico. La intersección con una tesela nunca añade una línea visible. La caché une los descubrimientos nuevos en los bloques afectados. [Motor de exploración](MOTOR-DE-EXPLORACION.md)

La geometría se divide en el antimeridiano. El atlas Web Mercator llega a ±85,051° de latitud. El motor H3 admite coordenadas más cercanas a los polos. La vista mundial incluida tiene el detalle propio de Natural Earth 1:110m.

## Estadísticas y consumo

El total de superficie cuenta cada celda una vez. El nivel suma 1 XP por cada 1.000 m² únicos. Los logros ya obtenidos conservan su fecha. Distancia y tiempo se calculan solo cuando las posiciones sostienen un tramo. Países y regiones usan polígonos Admin 0 y Admin 1 de Natural Earth. Las ciudades requieren coincidencia con un área urbana identificable y cercanía a su centro. Su cobertura es parcial. [Licencia de Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)

SQLite v6 separa `territory_strokes` de `route_points`. Cada huella confirmada se copia en la misma transacción que registra el punto. El gesto de borrar una expedición elimina sus puntos y fotos del diario. Las fechas y el área de exploración sobreviven en celdas y huellas. `place_visits` conserva la primera y última observación confirmada por expedición, día y territorio. `expedition_archive` guarda los totales necesarios para logros y desafíos aunque se elimine una entrada del diario. El borrado completo de datos también elimina estas tablas.

El GPS solo se activa al localizar el mapa o al iniciar una expedición. Máxima precisión ajusta la cadencia en primer plano según el movimiento. Equilibrado y Ahorro usan solicitudes nativas de segundo plano. `useExpeditionTracking.ts` coordina el observador activo con el servicio nativo. Pausar bloquea la captura de inmediato y guarda la pausa en SQLite. El registro con pantalla bloqueada depende de que el sistema entregue ubicaciones. [Perfiles GPS y mediciones](OPTIMIZACION.md) · [Expo Task Manager SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/task-manager/)

## Posibles mejoras

Medir energía, latencia del GPS y memoria en teléfonos de distintos fabricantes. Ampliar la cobertura de ciudades con fuentes locales verificadas. Evaluar una representación comprimida de grandes áreas exploradas.
