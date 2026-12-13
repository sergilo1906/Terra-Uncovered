# Registro de Decisiones de Arquitectura y Producto (DECISIONS.md)

Registro único y cronológico de decisiones relevantes para **Terra Uncovered 2.0**. Cada decisión incluye su contexto, resolución, alternativas descartadas y consecuencias.

---

## ADR-001 · Evolución incremental sobre el stack actual (RN + Expo + MapLibre + SQLite + H3)

- **Estado:** Aceptada (Fase 35).
- **Contexto:** La app instalada en iPhone mostró deficiencias graves de UX, acabado visual y GPS inicial, lo que planteó la duda de reconstruir desde cero en Swift nativo.
- **Decisión:** Conservar la base actual (React Native `0.88.1`, Expo SDK `58`, `@maplibre/maplibre-react-native` `11.5.1`, `expo-sqlite`, `h3-js`, TypeScript) y evolucionarla incrementalmente por capas en las Fases 36–50.
- **Alternativas descartadas:** Reescritura nativa pura en Swift/SwiftUI (rompería la paridad Android, multiplicaría el coste de mantenimiento y pondría en riesgo las 299 pruebas existentes, migraciones SQLite v14 y catálogos).
- **Consecuencias:** Toda la inversión en motores H3, catálogos Python/SQLite, copias `.terra` y pruebas Jest se preserva mientras se rediseñan GPS, cartografía y UI.

## ADR-002 · Sincronización con `origin/main` y conservación de `app.terrauncovered.mobile`

- **Estado:** Aceptada y ejecutada (Fase 35).
- **Contexto:** `origin/main` (`1b728b4`, v`1.0.2` build `3`) contenía `.github/workflows/ios-personal.yml` y `scripts/build-ios-unsigned.sh` usados para instalar la app en el iPhone del propietario vía Sideloadly, pero carecía de los avances locales de fases 22–34 (`b693db4`, v`1.1.1` build `5`).
- **Decisión:** Integrar `origin/main` sobre la rama `fase35/auditoria-y-replanteamiento` conservando íntegramente `1.1.1` build `5`, `app.terrauncovered.mobile`, migraciones v14 y el workflow gratuito de GitHub Actions.
- **Alternativas descartadas:** Partir de `origin/main` descartando trabajo local, o cambiar a EAS de pago.
- **Consecuencias:** La siguiente compilación personal en GitHub Actions incorporará todas las correcciones de fases 22–34 además de las mejoras de Fase 36+ sin perder datos al actualizar sobre Sideloadly (manteniendo Bundle ID y cuenta Apple).

## ADR-003 · Captura física única con Expo y lectura visual independiente

- **Estado:** Implementada localmente. Aceptación física pendiente.
- **Contexto:** La lectura para centrar se bloqueaba cuando había seguimiento registrado. El mapa dependía de una expedición para obtener la posición desde SQLite. El consumidor de Expo para iOS ya inicia actualizaciones estándar y cambios significativos con `CLLocationManager`.
- **Decisión:** Mantener `expo-location` y `expo-task-manager`. Cada perfil selecciona un canal físico. El mapa usa la caché del dispositivo, una lectura visual breve y las entregas recientes disponibles. Las visitas y las huellas usan la misma cola durable, con un contexto sin expedición cuando corresponde.
- **Consecuencias:** La compilación agrupada conserva la integración y la firma previstas. El comportamiento al suspender, el tiempo de adquisición y el coste energético se medirán en el iPhone. Un puente Swift se reevalúa si se reproduce una pérdida de entrega y se identifica una capacidad nativa concreta que la resuelva. [Evaluación y protocolo](FASE_36_GPS_Y_EXPLORACION_AUTOMATICA.md)
- **Dependencias:** La comprobación en línea del SDK 58 requirió alinear Expo, React Native, Router, File System, Secure Store y Screens. Se mantuvieron las versiones instaladas de Location, Task Manager y SQLite. Se comprobó la instalación limpia y Expo Doctor dio 20/20.

## ADR-004 · Separación entre niebla visual orgánica y contabilidad matemática H3

- **Estado:** Aceptada (Fase 35).
- **Contexto:** La dirección de producto exige niebla orgánica de bordes suaves sin hexágonos visibles y cartografía atractiva en 4 escalas, sin falsificar kilómetros ni superficie.
- **Decisión:** Mantener `H3` res. 13 (y legado res. 11) exclusivamente como motor matemático de contabilidad de superficie única (`cells`, `statistics.area`, XP). Mantener la geometría visual de niebla basada en trazos geodésicos suavizados (`territory_strokes`, radio 40 m) y capas orgánicas en MapLibre, diferenciando visualmente exploración física, territorio desbloqueado por premio y niebla.
- **Alternativas descartadas:** Pintar hexágonos H3 en el mapa, o inflar el radio/área matemática para mejorar la estética.
- **Consecuencias:** Coherencia total con la matriz de calidad: cero superficie ficticia y estética cartográfica de atlas.

## ADR-005 · Nueva navegación principal de 5 pestañas

- **Estado:** Implementada en el prompt 01. Validación de gestos y disposición nativa pendiente.
- **Contexto:** En la fase 39, el diario estaba dentro de Progreso y los ajustes solo tenían accesos contextuales.
- **Decisión:** Mantener el navegador actual con cinco destinos principales. Recuerdos reutiliza la lista del diario y abre las fichas en el Stack para preservar el editor y el retorno. Perfil reutiliza estadísticas. Explorar aloja el editor de metas existente. La cámara y los álbumes se incorporarán en sus prompts.
- **Alternativas descartadas:** Mantener 4 pestañas con el diario oculto bajo Progreso, o separar Ajustes en una sexta pestaña.
- **Consecuencias:** Se conservan los enlaces anteriores, incluidos los que pasan un viaje o una sección de ajustes. [Contrato de navegación](ARCHITECTURE_V2.md#navegación-principal)

## ADR-006 · Ajuste de contraste de la paleta 2.0 (Oliva y Océano)

- **Estado:** Aceptada para Fase 37.
- **Contexto:** La paleta orientativa 2.0 propone Carbón `#211C17`, Cuero `#342B22`, Pergamino `#EDE2CB`, Marfil `#F8F3E9`, Oro antiguo `#B89A61`, Oliva `#66765C`, Océano `#78939B` y Terracota `#963F32`. Al calcular contraste WCAG 2.2 real, Oliva `#66765C` sobre Marfil `#F8F3E9` obtiene `4,40:1` (y `3,79:1` sobre Pergamino), y Océano `#78939B` sobre Marfil obtiene `2,95:1`.
- **Decisión:** Adoptar los 8 tonos base para identidad, mapas, superficies y acentos gráficos, pero **prohibir** `#66765C` y `#78939B` como texto o iconos pequeños sobre `#EDE2CB`/`#F8F3E9`. Usar tokens derivados de tinta funcional (`oliveInk` `#455C43` -> `6,63:1` sobre Marfil; `oceanInk` `#365B60` -> `> 6,5:1` sobre Marfil) para textos/controles legibles sobre papel, manteniendo `#78939B` sobre fondo oscuro (`5,18:1` sobre `#211C17`) y en rellenos cartográficos de agua.
- **Alternativas descartadas:** Aplicar `#66765C` y `#78939B` directamente en texto sobre pergamino incumpliendo WCAG AA (`4,5:1`).
- **Consecuencias:** Fidelidad estética a la paleta 2.0 con cumplimiento real de accesibilidad.

## ADR-007 · Modelo de procedencia de datos y separación de recuerdos históricos

- **Estado:** Aceptada para Fases 41–43.
- **Contexto:** Terra Uncovered 2.0 incorporará fotos, importación histórica (EXIF, Google Maps Timeline, GPX, GeoJSON, Apple Health, Health Connect) y recuerdos editoriales sin expedición GPS.
- **Decisión:** Introducir un atributo/tabla de procedencia que distinga cinco tipos de evidencia: `physical_gps` (exploración física registrada en vivo), `imported_track` (ruta histórica GPX/Timeline/Health importada), `imported_photo_point` (punto puntual de foto EXIF), `editorial_memory` (recuerdo/nota/foto manual sin ruta) y `territorial_award` (recompensa del mapa). Toda importación será local, incremental, cancelable, deduplicada por clave de origen/hash y **reversible** (deshacer lote importado). Una foto aislada nunca acredita un recorrido completo ni desbloquea un país entero; los puntos históricos sin traza no inflan kilómetros físicos en vivo.
- **Alternativas descartadas:** Mezclar fotos importadas con `route_points` de GPS real o desbloquear países completos a partir de una sola coordenada EXIF.
- **Consecuencias:** Integridad matemática absoluta, estadísticas fiables y capacidad de deshacer cualquier importación errónea.

## ADR-008 · Sistema de novedades al regresar sin bloqueo de pantalla

- **Estado:** Aceptada para Fase 39.
- **Contexto:** Actualmente `useAtlasBrief.ts` depende de intervalos de 90 s desde `AppState` background y muestra una tarjeta de texto plano sobre el mapa; si el usuario abre desde cero o tras un cambio rápido, o si hay pendientes, la experiencia es fría.
- **Decisión:** Sustituir el aviso actual por un **ledger persistente de novedades no vistas** en SQLite (superficie, distancia nueva, ciudades, monumentos, territorios, sellos, logros, expediciones automáticas, fotos sugeridas pendientes) mostrado como **panel compacto, visual y descartable** sobre el mapa (o pill colapsable si no hay novedades) que **nunca bloquea** el acceso al mapa y marca explícitamente cada ítem como `seen_at` tras mostrarlo o descartarlo, evitando repeticiones al reabrir.
- **Alternativas descartadas:** Modal obligatorio a pantalla completa al abrir la app.
- **Consecuencias:** Satisfacción inmediata al volver de caminar/viajar sin fricción para consultar el mapa.

## ADR-009 · Primera apertura y recompensa inicial honesta

- **Estado:** Aceptada para Fase 39.
- **Contexto:** La bienvenida actual tiene 4 pantallas informativas antes de pedir ubicación y permite entrar al mapa en `[0, 16]` sin posición real.
- **Decisión:** Rediseñar el onboarding en un flujo fluido: (1) Bienvenida visual breve, (2) Solicitud contextual de ubicación en uso, (3) Localización inmediata en el mapa sobre la posición real del usuario, (4) Primera revelación física real de su círculo de 40 m (si obtiene fix válido), (5) Recompensa inicial diferenciada (**Sello de Bienvenida / Cartógrafo Inicial** claramente etiquetado como hito de bienvenida, sin conceder kilómetros ni m² ficticios), (6) Activación voluntaria de exploración automática (con explicación previa de permiso *Siempre*), (7) Acceso directo al mapa. La importación histórica se ofrece después de forma no bloqueante.
- **Alternativas descartadas:** Regalar 1 km² o células falsas al registrarse, u obligar a importar Google Timeline antes de ver el mapa.
- **Consecuencias:** Primeros 30 segundos memorables y respeto total a la verdad geográfica.

## ADR-010 · Localización y memoria fotográfica incremental (PhotoKit / MediaLibrary)

- **Estado:** Aceptada para Fases 41 y 43.
- **Contexto:** `app.json` tiene `cameraPermission: false` y `JourneyPhotos.tsx` almacena hasta 4 fotos `base64` dentro de SQLite (`trip_photos`). Guardar miles de fotos o descargar toda la fototeca de iCloud en SQLite saturaría RAM, copias `.terra` y almacenamiento.
- **Decisión:** Conservar `trip_photos` existente para compatibilidad hacia atrás, pero evolucionar en Fase 41/43 hacia almacenamiento de archivos locales optimizados (miniaturas + copias comprimidas en directorio privado excluido de iCloud backup, indexados en SQLite por hash SHA-256 y metadatos EXIF/fecha/coordenadas), con permisos granulares (incluido acceso limitado de iOS), escaneo incremental cancelable por lotes y descarga bajo demanda solo de miniaturas/activos seleccionados por el usuario.
- **Alternativas descartadas:** Guardar originales RAW/HEIC o miles de base64 dentro de SQLite.
- **Consecuencias:** Escalabilidad a miles de recuerdos fotográficos manteniendo ágiles las consultas y las copias `.terra`.

## ADR-011 · Conservación de los 52 logros y 10 rangos con diferenciación emocional

- **Estado:** Aceptada para Fase 44.
- **Contexto:** Los 52 IDs de logros y los 10 umbrales de XP (`1 XP / 1.000 m²`) están validados e integrados con SQLite (`achievements`). Sin embargo, la presentación actual mezcla todo en sellos parecidos y algunos hitos de celdas (`scoutTitle`, `thousandCells`) resultan crípticos.
- **Decisión:** Conservar íntegramente los 52 IDs, los 10 rangos, las fórmulas y todos los premios ya obtenidos; mejorar su presentación visual diferenciando 7 tipos de evento (primer descubrimiento, visita, logro, desbloqueo territorial, colección completada, cambio de rango, recuerdo histórico) y añadiendo traducciones comprensibles de unidades técnicas sin alterar requisitos.
- **Alternativas descartadas:** Cambiar umbrales de XP o eliminar logros ya conseguidos.
- **Consecuencias:** Cero pérdida de progresión y mayor impacto visual/emocional.

## ADR-012 · Flujo de compilación iOS gratuito mediante GitHub Actions + Sideloadly

- **Estado:** Aceptada (Fase 35).
- **Contexto:** El propietario instala y prueba la app en su iPhone sin membresía de Apple de pago.
- **Decisión:** Mantener `.github/workflows/ios-personal.yml` (`scripts/build-ios-unsigned.sh`) como canal oficial de compilación iOS sin firma para firma personal semanal en Windows con Sideloadly, asegurando que cada cambio de lockfile o plugin nativo sea compatible con dicho workflow y que `eas.json` / `check-release.cjs` sigan intactos para una futura distribución comercial en Fase 50.
- **Alternativas descartadas:** Exigir Mac local o cuenta Apple Developer de pago antes de la Fase 50.
- **Consecuencias:** Iteración continua en iPhone real a coste cero durante las Fases 36–49.

## ADR-013 · Atlas editorial premium y estudio independiente

La fase 37 selecciona cartografía de atlas, serif editorial y controles nativos, con una barra integrada como solución inicial. El estudio se ejecuta desde `studio/` con datos de muestra. La navegación del producto se integra en la fase 40. [Comparativa y componentes](FASE_37_DISENO_PROFESIONAL_Y_PROTOTIPOS.md)

## ADR-014 · Un atlas compartido y oclusión visual por capas

Se conserva MapLibre Native con un estilo vectorial común y variantes de fuentes para red, mundo local y paquetes regionales. Un solo sombreado 2D por encima del velo y por debajo de océanos y referencias aporta contexto con elevación real. La máscara opaca y su borde difuminado utilizan las geometrías de exploración existentes. La trama de premio se dibuja fuera de terreno físico. La tipografía del mapa usa los glifos de OpenFreeMap para evitar otro servicio remoto. Se evita duplicar motores, incorporar shaders, descargar elevación o almacenar máscaras ráster. Registros, firma y radio físico mantienen sus contratos. [Decisión y validación](FASE_38_REDISENO_CARTOGRAFICO.md)

## ADR-015 · Presentación confirmada en SQLite

La v16 guarda referencias de novedades dentro de la transacción que confirma su hecho. Se separan apertura, reclamo de animación y revisión. Una sola fila de referencia compara superficie y distancia única sin duplicar métricas. La importación cambia la generación de los avisos y la UI no puede confirmar una revisión de una base anterior. [Fase 39](FASE_39_BIENVENIDA_Y_DESCUBRIMIENTOS.md)

## ADR-016 · Atlas editorial como dirección definitiva

**Aceptada en el prompt 03.** Se adopta el Atlas editorial contemporáneo con orientación discreta de la alternativa topográfica y narrativa fotográfica de la alternativa de diario. Comparte las primitivas, la cartografía y las procedencias existentes. Las especificaciones, compensaciones y el tablero se mantienen en el [sistema de diseño](DESIGN_SYSTEM_V2.md#dirección-artística). El estudio queda fuera del punto de entrada móvil.
