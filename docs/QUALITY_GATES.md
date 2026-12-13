# Criterios de Calidad y Protocolo de Pruebas en iPhone Real (QUALITY_GATES.md)

## 1. Matriz de calidad de 100 puntos (Terra Uncovered 2.0)

Esta matriz evalúa la madurez comercial de **Terra Uncovered 2.0**. **No se asigna una puntuación numérica actual sin mediciones reales en dispositivo físico.**

| Categoría | Peso | Criterios verificables para obtener la puntuación completa | Línea base histórica (fase 35) |
| --- | ---: | --- | --- |
| **1. GPS y fiabilidad** | **20** | Ubicación inicial visible < 3 s con permiso; centrado automático correcto; seguimiento automático estable en caminata (1 km) y vehículo con pantalla bloqueada; recuperación tras pérdida de señal/avión; separación estricta entre muestra visual (> 22 m) y física (`<= 22 m`); cero falsos recorridos en reposo. | **Parcial / Fallos P1 confirmados (`ISS-002`..`ISS-007`) y pendiente de iPhone físico.** |
| **2. Conservación de datos** | **15** | Cero pérdidas de celdas, rutas, visitas, fotos o logros tras actualizaciones (`app.terrauncovered.mobile`), reinicios, disco lleno o cierre forzado; copias `.terra` AES-256-GCM exportables y restaurables entre dispositivos; migraciones SQLite WAL verificadas. | **Medido en laboratorio (Android/Jest ok en v14); pendiente transferencia iPhone real.** |
| **3. Diseño gráfico** | **15** | Identidad visual cohesiva (atlas clásico + UI móvil limpia); paleta 2.0 con contraste WCAG AA verificado; tipografía editorial/funcional jerarquizada; cero tarjetas administrativas densas o aspectos provisionales; modos claro y oscuro consistentes. | **Pendiente (rediseño especificado para F37–F48).** |
| **4. UX y flujo de uso** | **15** | Primera apertura comprensible en < 20 s; navegación de 5 pestañas intuitiva; novedades al regresar no bloqueantes y sin repeticiones; cero duplicación de pantallas/contadores; acciones clave en <= 2 toques. | **Pendiente (especificado en `PRODUCT_V2.md`, F39–F47).** |
| **5. Mapa y exploración** | **10** | 4 escalas cartográficas claras; niebla orgánica sin hexágonos visibles; distinción nítida entre huella física, premio territorial y niebla; atractivo al 0 %; modo offline Natural Earth y MBTiles funcional; sin inflación matemática. | **Parcial (base MapLibre/H3 sólida; estética en 4 escalas pendiente de F38).** |
| **6. Rendimiento y batería** | **10** | Arranque caliente `< 1,5 s`, frío `~3 s`; respuesta controles `< 100 ms`; mapa `~60 FPS` en referencia; niebla ciudad densa `< 300 ms`; consumo incremental sobre línea base objetivo `< 0,5 %/h` reposo y `< 2 %/h` movimiento. | **Parcial (SQLite Node medido; GPU/FPS/batería/arranque iPhone NO MEDIDOS).** |
| **7. Recuerdos y gamificación** | **10** | Cámara, galería, sugerencias EXIF e importación histórica reversible funcionales sin duplicar fototeca; diario emocional independiente de GPS; 52 logros y 10 rangos comprensibles y diferenciados visualmente en 7 tipos de evento. | **Parcial (52 logros/10 rangos ok; fotos enterradas en `base64` y sin cámara/EXIF).** |
| **8. Accesibilidad y acabado** | **5** | VoiceOver y TalkBack recorren controles clave sin elementos mudos; Dynamic Type / texto al 200 % sin solapes; Safe Areas perfectas en notch/Dynamic Island y horizontal; `prefers-reduced-motion` y háptica refinada. | **Parcial (Android TalkBack/200 % comprobados en F26–27; iPhone pendiente).** |
| **TOTAL** | **100** | *Objetivo mínimo candidato a lanzamiento comercial (Fase 50): **>= 90 / 100** con 0 vetos activos.* | **Sin puntuación global asignada hasta pruebas físicas (F36+).** |

---

## 2. Reglas de veto innegociables

Una puntuación alta en otras categorías **NUNCA** compensa ninguno de los siguientes fallos (cualquiera de ellos bloquea cualquier avance a fase comercial):

1. Pérdida de progreso personal, viajes, fotografías o logros tras una actualización o reinicio.
2. Corrupción de SQLite (`PRAGMA quick_check` != `ok` o violación de claves foráneas).
3. Fallos críticos P0/P1 de GPS (ubicación inicial ausente, rechazo masivo de muestras válidas, imposibilidad de registrar un recorrido autorizado).
4. Exposición indebida de coordenadas privadas, claves de copia o fallos de seguridad relevantes (auditoría bloque 096 en Fase 50).
5. Errores de arranque o cierres inesperados (*crashes*) en frío o al volver de segundo plano.
6. Imposibilidad de actualizar conservando `app.terrauncovered.mobile` y datos previos.

---

## 3. Protocolo sencillo de pruebas en el iPhone real (para el propietario)

El protocolo general sigue pendiente para el iPhone del propietario. La fase 36 añade [11 comprobaciones físicas de GPS y actualización](FASE_36_GPS_Y_EXPLORACION_AUTOMATICA.md#protocolo-en-el-iphone) para el siguiente IPA agrupado mediante GitHub Actions y Sideloadly. El código y las pruebas sintéticas permiten avanzar en diseño independiente. La distribución para uso diario requiere superar las comprobaciones físicas críticas.

### Preparación previa (2 minutos)
1. **Antes de actualizar** la app ya instalada en el iPhone: si hay progreso valioso, exportar una copia `.terra` en **Ajustes -> Copias de seguridad** y anotar la clave aparte.
2. Actualizar mediante **Sideloadly** con la **misma cuenta Apple gratuita** y **sin desinstalar** la app anterior (para probar conservación real de datos).
3. Anotar en una nota del móvil: **Modelo de iPhone**, **versión de iOS**, **versión/build de Terra Uncovered** y **salud de batería (%)**.

### Batería de 16 comprobaciones paso a paso

| # | Prueba | Qué hacer exactamente | Qué observar y qué capturar / anotar |
| --- | --- | --- | --- |
| **1** | **Primera apertura / Actualización** | Abrir la app tras instalar/actualizar. | ¿Abre sin crash? Si es actualización, ¿siguen intactos celdas, viajes y sellos? Anotar segundos hasta ver contenido útil. |
| **2** | **Tiempo de arranque** | Cerrar desde selector de apps y abrir de nuevo (arranque en frío); luego minimizar 5 s y volver (caliente). | Cronometrar mentalmente o con reloj: ¿frío cercano a 3 s? ¿caliente < 1,5 s? |
| **3** | **Ubicación inicial** | Conceder permiso *Al usar* + *Ubicación exacta* al abrir. | ¿El mapa centra automáticamente en tu calle sin pulsar nada? Captura de pantalla inicial. |
| **4** | **Precisión y cambio interior/exterior** | Probar 1 min dentro de casa y luego salir a cielo abierto. | ¿Muestra posición aproximada en interior y mejora al salir (`±5–15 m`)? Anotar radio de precisión mostrado. |
| **5** | **Centrado y gestos del mapa** | Mover el mapa a otra ciudad, hacer zoom y pulsar el botón de centrar. | ¿Vuela suavemente a tu posición sin error «No se pudo obtener ubicación»? |
| **6** | **Permanencia en reposo** | Con exploración automática activa, dejar el iPhone quieto 20 min sobre la mesa. | ¿Crea viajes falsos de 0 m o añade kilómetros fantasma? Debe quedar estable. Captura del panel/diagnóstico. |
| **7** | **Caminata de ~1 km** | Activar exploración automática (*Siempre*), meter iPhone al bolsillo (pantalla bloqueada) y caminar ~1 km por calle conocida. | Al volver y abrir: ¿se dibujó todo el trazado de ~1 km? ¿distancia y nueva superficie coherentes? Captura del mapa resultante. |
| **8** | **Repetición del recorrido** | Volver por exactamente la misma acera/calle de vuelta (~500 m–1 km). | ¿La distancia total sube pero la **superficie nueva** y el **XP** apenas suben en la zona ya revelada? |
| **9** | **Desplazamiento en coche** | Como **pasajero** (nunca conduciendo), recorrer 3–5 km en coche con la pantalla bloqueada. | ¿Registra la ruta continua en carretera sin marcarlo como vuelo ni fragmentar innecesariamente? Captura de ruta. |
| **10** | **Pantalla bloqueada prolongada** | Dejar seguimiento automático habilitado durante 2–3 horas de vida normal (bloqueado/en bolsillo/caminando a ratos). | ¿Sigue entregando muestras cuando te mueves? Anotar última hora de muestra válida en Diagnóstico GPS. |
| **11** | **Pérdida de Internet (Modo avión)** | En exterior con cielo abierto, activar **Modo avión** 10 min mientras caminas 300–500 m; luego quitar Modo avión. | ¿Sigue grabando huella GPS offline aunque falten calles detalladas? ¿Mantiene atlas local sin colgarse? |
| **12** | **Recuperación tras interrupción** | Entrar a un garaje/túnel o desactivar Ubicación 2 min y volver a activarla al salir. | ¿Se reanuda la captura y separa el tramo perdido sin trazar una línea recta falsa atravesando edificios? |
| **13** | **Descubrimientos al regresar** | Tras caminata o paso por un monumento/barrio, abrir la app tras > 2 min fuera. | ¿Aparece el resumen/novedades claramente y sin repetirse si cierras y vuelves a abrir? |
| **14** | **Consumo de batería** | Anotar `%` de batería antes y después de (a) 2 h de reposo y (b) 1 h de caminata con pantalla bloqueada. | Anotar `% inicial -> % final` y si el iPhone se calentó. |
| **15** | **Persistencia** | Cerrar la app por completo (*swipe-kill*), esperar 10 s y reabrir (y tras reiniciar el iPhone una vez). | ¿Conserva 100 % de huellas, viajes, marcadores y preferencias? (Nota: tras *swipe-kill*, iOS exige abrir la app para reactivar captura continua). |
| **16** | **Actualización sin pérdida (Sideloadly)** | Instalar una nueva build semanal encima con Sideloadly (misma cuenta Apple e ID). | ¿Mantiene todo el historial y ajustes tras actualizar? |

### Paquete mínimo de evidencias a guardar por cada pasada física
1. **Capturas:** Mapa tras caminata 1 km, Mapa en reposo/interior, Diagnóstico GPS, Diario/Pasaporte, y cualquier error visual (Safe Areas, cortes de texto). *(Tapar calle exacta de domicilio antes de compartir en público si procede).*
2. **Datos anotados:** Versión/commit, duración, `% batería inicio/fin`, `km reales` vs `km registrados`, número de cortes observados y si ocurrió algún cierre inesperado.

## Aceptación de la biblioteca 2.0

Comprobar contraste 4,5:1 en pares funcionales de texto y 3:1 en límites relevantes, objetivos táctiles de 48 dp, flujos operables, Safe Areas y movimiento reducido. Revisar ambos temas y texto ampliado. Las capturas son evidencia de la plataforma, ventana y estado inspeccionados. Mantener pendiente VoiceOver, TalkBack con lector activo y validación física donde no se hayan ejecutado. [Estudio de la fase 37](FASE_37_DISENO_PROFESIONAL_Y_PROTOTIPOS.md)

## Aceptación cartográfica de la fase 38

Comprobar el orden del estilo con y sin conexión, cuatro escalas renderizadas, máscara opaca, trama de recompensa y antimeridiano. Los resultados de Node y MapLibre GL JS avalan sus respectivos escenarios. Para aprobar la experiencia nativa hace falta repetir gestos, transición del GPS, control en pantalla pequeña, Safe Areas, tema y modo offline en Android y iPhone. Revisar la lectura del mismo historial antes y después de actualizar. [Evidencia y protocolo de 15 pasos](FASE_38_REDISENO_CARTOGRAFICO.md)

## Aceptación de navegación en el hito 08

Comprobar las cinco pestañas en Android y iPhone, con texto ampliado y en las dos orientaciones. Desde Explorar, abrir metas, buscar y volver al mapa. Desde Recuerdos, abrir una expedición, sus notas y sus fotos, y regresar sin perder el filtro. Comprobar el gesto Atrás de iOS, el botón de Android, el retorno a la ficha desde el mapa y los accesos a Perfil y Ajustes. Abrir además `/journal?openTrip=<id>`, `/progress` y `/stats`. Registrar resultados por plataforma.

## Aceptación de la fase 39

Probar el flujo con perfiles limpios y existentes, denegación, precisión reducida, nueva evidencia, cierres durante un aviso, retrasos de escritura y restauración. Mantener separado el progreso de las revisiones. El sistema visual debe respetar texto ampliado y el movimiento reducido. La comprobación de teléfono requiere el protocolo de 16 pasos. [Pruebas y estado](FASE_39_BIENVENIDA_Y_DESCUBRIMIENTOS.md)
