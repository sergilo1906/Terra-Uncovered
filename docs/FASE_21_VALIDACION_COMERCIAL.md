# Fase 21 · Validación comercial de Terra Uncovered

**Decisión provisional.** Preparar la prueba personal en Android. La beta externa requiere evidencia física de GPS, batería y persistencia. El lanzamiento y los pagos quedan condicionados a que personas reales encuentren un motivo para volver y a que la economía sea viable. A 30 de noviembre de 2026 todavía no hay una cohorte ni resultados comerciales.

## Estado técnico y alcance

Se ejecutaron `git status`, `git branch --show-current`, `git fetch origin`, `git log --oneline -20` y `git diff --stat HEAD origin/main`. `main` y `origin/main` apuntaban a `1c28ddc70d844629dce33dac5c56a631dbf1edc0`. Había cambios locales preparados, sin preparar y nuevos. Se conservaron en su estado y se guardó una instantánea con índice temporal en `refs/terra-checkpoints/before-phase21` (`6f2057f259c0dcef0aba4ff15780f669e0b73df7`). Bundle local en `%LOCALAPPDATA%\TerraUncoveredToolchain\phase21\before-phase21.bundle`, SHA-256 `D93891721C997C4181B4CFC80FE3AF49039F82462593FAF0E391203B189DE6EA`.

Se revisaron las fases 16.5 a 19 y los puntos de entrada de la app. `docs/FASE_20_AUDITORIA_FINAL.md` no existe en el árbol actual. No hay un veredicto de fase 20 sobre la beta. El APK 1.0.1 de fase 19 pasó en emulador la actualización con 15 tablas, la restauración cifrada, el arranque offline, el atlas regional, GPS con posiciones inyectadas y hasta un millón de celdas. La comparativa física de consumo y la instalación firmada de iPhone quedaron abiertas. [Auditoría correctiva](FASE_16_5_AUDITORIA_CORRECTIVA.md) · [Interfaz](FASE_17_DISENO_UI_UX.md) · [Persistencia](FASE_18_OFFLINE_Y_PERSISTENCIA.md) · [Fase 19](FASE_19_ANDROID_IOS.md)

La revisión de código siguió el flujo de Expo Location y Task Manager hasta la bandeja GPS, las transacciones de SQLite, la clasificación territorial y MapLibre. También revisó la separación entre simulación y progreso, la copia cifrada, el consentimiento y las exportaciones. Los casos de permisos revocados, procesos suspendidos y catálogos faltantes tienen mecanismos de pausa, recuperación o estado pendiente. El uso habitual y las interrupciones del fabricante requieren recorridos físicos. [Protocolo físico](PRUEBAS_GPS_DISPOSITIVOS.md) · [Privacidad](SEGURIDAD-Y-PRIVACIDAD.md)

## Qué vender y a quién

**Posicionamiento principal.** «El mapa de tu vida». Tus desplazamientos revelan un atlas personal al que puedes volver. Une un cambio visible en el mapa con un recuerdo acumulado. **Posicionamiento secundario.** Descubrir lugares reales con objetivos territoriales. La niebla sirve de demostración en segundos. La longevidad del historial es la hipótesis que hay que defender.

| Enfoque | Atractivo probable | Riesgo |
| --- | --- | --- |
| Videojuego de exploración | Hace comprensible la niebla y da una razón para probarla. | Quien espere misiones continuas puede aburrirse al repetir trayectos. |
| Mapa personal de toda la vida | Utilidad cotidiana y recuerdos incluso entre viajes. | El valor acumulado tarda en aparecer y exige captura fiable y copias. |
| Diario automático | Claro después de un viaje importante. | Polarsteps ya ofrece una experiencia más completa de diario y edición de álbumes. |
| Coleccionar países y regiones | Sellos fáciles de enseñar y metas ocasionales. | Una lista de países cuesta menos de usar y muchos viajes dejan de aportar sellos nuevos. |
| Descubrir lugares cercanos | Puede motivar una salida distinta y se prueba cerca de casa. | Depende de la cobertura local y de objetivos alcanzables. |

El público principal son **personas que caminan con frecuencia por su ciudad y hacen escapadas**. Segundos públicos **viajeros que quieren conservar un mapa personal** y **aficionados a la cartografía que disfrutan explorando barrios**. Son hipótesis de captación. La disposición a pagar se pregunta y se contrasta con comportamiento durante la prueba.

| Perfil | Motivación y uso posible | Abandono y captación | Pago por contrastar |
| --- | --- | --- | --- |
| Viajeros frecuentes | Historial y mapa en cada viaje. | Exigen una captura fiable y continuidad entre teléfonos. Comunidades viajeras. | Archivo duradero o exportación. |
| Mochileros | Descubrir rutas con conectividad variable. | Batería, peso de mapas y geografía sin detalle. Grupos de rutas. | Puede ser bajo si ya usan mapas gratuitos. |
| Turistas ocasionales | Recuerdo de una escapada. | Pausas entre viajes. Difícil retención mensual. | Compra puntual asociada al viaje. |
| Conductores profesionales | Cobertura automática de rutas habituales. | Rutas repetidas, batería y poco incentivo después de una semana. Captación difícil. | Bajo si lo buscan como herramienta profesional. |
| Senderistas | Salidas periódicas y recuerdos. | Necesitan navegación, cobertura o relieve especializado. Grupos locales. | Pagarían solo por valor adicional a su app de rutas. |
| Ciclistas | Salir por calles nuevas y medir cobertura. | Wandrer y el ecosistema deportivo ya resuelven ese trabajo. Clubes. | Depende de no duplicar registro. |
| Exploradores urbanos | Desvíos y lugares cercanos, varias veces por semana. | Objetivo invisible o repetición de barrios. Grupos de paseos. | Personalización o recuerdo que quieran conservar. |
| Aficionados a mapas | Atlas, comparación temporal y detalle de calle. | Render lento, geografía mal clasificada. Comunidades cartográficas. | Compra única si el mapa aporta identidad. |
| Aficionados a videojuegos | Entienden la revelación y las recompensas rápido. | Se enfrían si no salen a explorar o esperan una aventura con tareas. | Curiosidad inicial que debe confirmarse. |
| Coleccionistas | Sellos, capitales y fichas. | Cobertura desigual y premios demasiado fáciles. Grupos de viajes. | Complementos si la colección tiene significado. |
| Nómadas digitales | Guardar etapas largas y países. | Mudanzas, cambio de móvil, consumo y portabilidad. Comunidades viajeras. | Archivo y continuidad. |
| Personas centradas en recuerdos | Recuperar expediciones y fotos en momentos puntuales. | Si cuesta reencontrar un paseo concreto, recurren al carrete. Captación por demostración. | Impresión o exportación puntual. |

De entrada hay poca justificación para pagar por captar conductores profesionales, turistas de uso esporádico que solo quieran una lista o jugadores que rara vez salgan a caminar. Las pruebas en vehículo se hacen como pasajero o con el teléfono guardado.

## Mercado observado

La búsqueda del proyecto encontró un antecedente en la fase 17 que indicaba que faltaba un estudio de mercado. Se actualizó el panorama con páginas oficiales, fichas y reseñas públicas. Los precios de escaparate son del **30 de noviembre de 2026** en España salvo moneda o país indicado. Las valoraciones de España proceden del catálogo público de Apple y solo cuentan valoraciones en esa ficha. Precios visibles, opiniones y cifras de valoración no miden ventas, retención ni demanda de Terra Uncovered. [Consulta oficial de Apple por país e identificadores](https://itunes.apple.com/lookup?country=es&id=505367096,1119505618,1170448156,680148327,846983349,6799682213,329541503,947925763)

| Producto | Precio y oferta verificables | Lectura para Terra |
| --- | --- | --- |
| Fog of World | 24,99 € en iOS España. Google Play mostraba 29,99 USD en su ficha en inglés. Mapa de niebla, registro automático, importación GPX/KML, logros y datos en el dispositivo según su web. 4,47/5 en 171 valoraciones iOS ES. | Rival directo con historial, confianza y vía de entrada de rutas existentes. [Tienda ES](https://apps.apple.com/es/app/fog-of-world/id505367096) · [Editor y funciones](https://fogofworld.app/) · [Ollix en Play](https://play.google.com/store/apps/developer?id=Ollix&hl=en) |
| World Uncovered | Descarga gratuita con desbloqueo. Full 3,99 € en iOS ES. Cuatro vistas, importación GPX/KML, puntos y lugares con bonus. 4,80/5 en 5 valoraciones de la gratuita. | Incluso la combinación de niebla, metas y lugares tiene precedentes. Una reseña pública valora la importación y pide apaisado y menos gamificación. [Ficha Full ES](https://apps.apple.com/es/app/world-uncovered-full/id1170448156) · [Reseñas](https://apps.apple.com/us/app/world-uncovered/id1119505618?platform=iphone&see-all=reviews) |
| Polarsteps | Núcleo gratuito. Plus anunciado a 8,99 €/mes o 29,99 €/año, sujeto al mercado. Planificación, viaje automático, álbumes, sincronización y libros. 4,84/5 en 1.750 valoraciones ES. | Mucho más completo para el diario compartido y el recuerdo impreso. Su Plus obliga a justificar el pago con valor creciente. [Ficha](https://apps.apple.com/es/app/polarsteps/id947925763) · [Plus](https://www.polarsteps.com/plus) |
| been | Gratis con compras listadas, entre ellas 2,99 € en «Premium Features» y 22,99 € en la anual. Mapas de países con selección directa, cronología y comparativas. 4,60/5 en 2.485 valoraciones ES. | Para contar países sin GPS ofrece una tarea más rápida y simple. [Ficha y valoraciones](https://apps.apple.com/es/app/been/id680148327) |
| Visited | Gratis con anuncios y compras listadas, entre ellas 19,99 € en Visited Pro y 29,99 € en «Anual». Países, ciudades, listas y mapas personalizados. 4,58/5 en 1.065 valoraciones ES. | Amplia colección sin captura permanente. La visita acreditada y el recorrido pueden aportar otro valor. [Ficha y valoraciones](https://apps.apple.com/es/app/visited-travel-mapa-de-viajes/id846983349) |
| CityStrides | Seguimiento de calles con actividades sincronizadas y LifeMap. El creador documenta 5 USD/mes o 50 USD/año como Supporter. El foro público muestra incidencias de ciudades faltantes o rotas. | Explica un objetivo cercano con rapidez. Útil referente de progreso al repetir ciudad. Sin nota de tienda comparable consultada. [Sitio](https://citystrides.com/) · [Precio y discusión](https://community.citystrides.com/t/missing-broken-cities-tracker/26563/18) |
| Wandrer.earth | Plan gratuito y 40 USD/año en la página de mejora. Calles nuevas para desplazamientos a pie o en bici. Los informes del editor recogen peticiones de actividad no reflejada y mejoras de estabilidad. | Referente fuerte de exploración recurrente y cobertura. Sin nota de tienda comparable consultada. [Planes](https://wandrer.earth/subscriptions/new) · [Comentarios recibidos por el editor](https://news.wandrer.earth/2026/04/11/onward-to-2026.html) |
| Geocaching | Gratis con Premium. iOS ES lista variantes anuales de 29,99–39,99 € y mensuales de 5,99–6,99 €, con coexistencia de modalidades. 4,68/5 en 1.973 valoraciones ES. | Tiene una razón concreta para salir y una red de cachés. Terra compite por tiempo, con una motivación distinta. [Tienda ES](https://apps.apple.com/es/app/geocaching/id329541503) · [Premium](https://www.geocaching.com/sites/education/es/premium-membership-es/) |
| FOG · Mapa de Niebla | Gratis con «FOG Unlimited» listado a 6,99 €. Una valoración en ES a 1/5, insuficiente para juzgar el producto. | Otro ejemplo de niebla local a menor precio. [Ficha](https://apps.apple.com/es/app/fog-mapa-de-niebla/id6799682213) |

Las reseñas públicas son ejemplos autoseleccionados. En **Fog of World** hay usuarios que valoran recuperar recorridos de años y algunos que describen interrupciones de captura, consumo o dificultad para quitar trazados. También se solicita consultar zonas que llevan mucho tiempo sin visitarse. Esto justifica probar recuerdos, autonomía y recuperación con Terra, sin estimar cuántas personas tienen cada problema. [Reseñas de Fog of World](https://apps.apple.com/us/app/fog-of-world/id505367096?platform=iphone&see-all=reviews)

En **Polarsteps** se aprecia seguir un viaje en familia, volver a sus fotos y hacer un libro. Una reseña menciona dificultad al buscar nombres de lugares. En **been** se valora ver países y porcentajes en un vistazo y se discuten categorías territoriales. En **Visited** aparecen comentarios sobre ciudades que no se cargan y sobre qué incluye el pago. **Geocaching** muestra el atractivo de encontrar un objetivo cerca de casa, junto con opiniones sobre dificultad inicial y límites de Premium. Son pistas para probar claridad y expectativas en la beta. [Polarsteps](https://apps.apple.com/us/app/polarsteps/id947925763?see-all=reviews&platform=iphone) · [been](https://apps.apple.com/us/app/been/id680148327?platform=iphone&see-all=reviews) · [Visited](https://apps.apple.com/es/app/visited-travel-mapa-de-viajes/id846983349?platform=ipad&see-all=reviews) · [Geocaching](https://apps.apple.com/us/app/geocaching/id329541503?platform=iphone&see-all=reviews)

**Frente a Fog of World.** Una persona podría probar Terra por el atlas antiguo y los objetivos cerca de casa. Podría conservar Fog of World como archivo de años y usar Terra durante escapadas o para descubrir barrios. Mantener dos capturas consume batería y aumenta fricción. Una persona que ya paga y conserva años de datos tiene pocas razones para cambiar si la captura o la portabilidad de Terra son menos fiables. La app actual exporta rutas GPX/GeoJSON y restaura sus propias copias `.terra`. El flujo de traslado desde Fog of World no está implementado. La prueba debe preguntar qué tarea justificaría abrir Terra cuando Fog of World ya está instalado. [Copia y formatos actuales](FASE_18_OFFLINE_Y_PERSISTENCIA.md) · [Importación en Fog of World](https://fogofworld.app/)

El conjunto prometedor es **atlas de campo + huella real + objetivos locales acreditados + recuerdos**. Una paleta, los sellos o la animación de niebla se pueden copiar. Mantener buenos catálogos y una captura fiable a lo largo de los años es más difícil, aunque todavía falta probar que eso motive el cambio. La privacidad local también está anunciada por Fog of World. Hoy la diferenciación permite una prueba, con evidencia insuficiente para cobrar o pedir que alguien abandone su aplicación anterior.

## Dónde se rompe el ciclo

| Momento | Señal que buscar | Diagnóstico alternativo |
| --- | --- | --- |
| Salir y registrar | Primer paseo crea una huella. | GPS, permiso o ausencia de movimiento. Recuperar sin añadir mecánicas. |
| Ver lo descubierto | La persona encuentra y describe su huella. | Mapa poco legible, zoom incómodo, niebla con escasa diferencia visual. |
| Recibir premio | Recuerda qué hizo y dónde aparecerá después. | Premio fácil, lejano, incomprensible o escaso. |
| Elegir nuevo objetivo | Identifica un desvío que haría de forma natural. | Trayectos repetidos, cobertura local pobre o objetivo demasiado exigente. |
| Conservar y volver | Reabre el diario, el mapa o la vista histórica por un motivo concreto. | Poco valor tras desbloquear, ausencia de recuerdos reconocibles, autonomía baja. |

**Caso hipotético de Cork.** Persona con empleo, las mismas calles laborales, pocos monumentos y uno o dos viajes internacionales al año. No es una persona reclutada.

| Momento | Experiencia plausible | Razón para conservarla |
| --- | --- | --- |
| Día 1 | Comprueba que su paseo abre una huella. El centro familiar empieza a hacerse reconocible. | Novedad y confianza si funcionó con pantalla bloqueada. |
| Semana 1 | La ruta laboral aporta poca superficie nueva. Un paseo distinto puede mostrar un lugar cercano. | Curiosidad local o volver al mapa en un momento tranquilo. |
| Mes 1 | La mayoría de trayectos está cubierta. Los objetivos lejanos pueden parecer trabajo extra. | Comparar su primer mes o reencontrar un paseo. Si solo buscaba pintar el mapa, el interés puede caer. |
| Tres meses | Varias semanas pueden pasar sin nuevas áreas y sin abrir el diario. | Conservar el archivo, si no nota batería extra y confía en que siga registrando. |
| Seis meses | Una escapada vuelve a dar contraste y recuerdos. | Volver a consultar la escapada junto a los días normales. |
| Un año | Uno o dos viajes aportan hitos. La rutina ocupa gran parte del historial. | El archivo podría justificar mantenerla instalada. Hay que observar si lo revisa espontáneamente y por qué. |

Separar actividad nueva, ruta repetida, apertura para recordar y permiso inerte ayudará a entender si el producto merece una inversión. No se añadirán rachas, alertas compulsivas ni premios por manipular el móvil mientras se conduce.

## Recompensas territoriales

El caso de Cataluña sirve para descubrir confusión sobre escala. La variante Aventurero combina lugares elegibles, diversidad territorial y mínimos definidos. Las vías de Explorador y Viajero se prueban a 60 km con referencia y 120 km sin ella en ese caso. Una recompensa revela el área cartográfica. La estadística de terreno recorrido sigue vinculada a las huellas físicas. Para completar un país cuentan las zonas y requisitos que describe su ficha. [Reglas y casos reales del código](FASE_14_MOTOR_DESBLOQUEO.md)

Un contorno amplio en sepia puede resultar satisfactorio y a la vez dar sensación prematura de «ya está hecho». En la beta se enseñará una huella y una recompensa con el mismo estilo y se pedirá explicar qué terreno se recorrió. Se registrará si después del premio la persona abre el pasaporte o vuelve a explorar. Se probarán explicaciones y orden de la información usando capturas y tareas idénticas. Cambiar umbrales exigiría un patrón repetido en más de un territorio y otro experimento. Un país que tarda demasiado, un requisito incomprensible y una app con GPS defectuoso requieren acciones distintas.

## Prioridades durante la validación

| Prioridad | Trabajo y evidencia | Impacto usuario / retención / negocio | Coste y riesgo |
| --- | --- | --- | --- |
| P0 | Reproducir pérdidas de progreso, envío inesperado, fallos de instalación o recorridos perdidos en condiciones compatibles. La prueba física sigue abierta. | Alto / alto / alto. Bloquea la invitación externa. | Medio a alto. Probar en varios modelos reales. |
| P1 | Medir batería incremental, comprensión de permisos, primer recorrido y entendimiento de huella frente a premio. Hay riesgos de uso y evidencia de emulador. | Alto / alto / medio. | Bajo para observar, variable para corregir. |
| P2 | Reordenar acceso a recuerdos y postales generales si se observa valor después de una ruta repetida. | Medio / alto hipotético / medio. | Bajo a medio. Sólo si hay casos reales. |
| P3 | Probar mensajes de estética, sellos y variantes de la landing. | Medio / bajo / incierto. | Bajo. Evitar confundir clics con compra. |
| P4 | Suscripción, anuncios, rankings, amigos, IA, AR, monedas, avatares, misiones complejas y servicios nuevos. | Indeterminado. | Alto en mantenimiento y privacidad. Congelado. |

Se etiqueta cada incidencia con versión, contexto y evidencia. Ante una regresión crítica se suspende la incorporación y se prueba la corrección sobre la misma ruta de laboratorio y un dispositivo compatible. Si hay una nueva compilación, se compara con su propia cohorte. Las reglas territoriales y la arquitectura actual se mantienen.

## Comprobaciones técnicas

| Prueba | Resultado observado |
| --- | --- |
| Proyecto | TypeScript y ESLint correctos. Jest superó 182 pruebas en 18 suites, incluidas las comprobaciones de GPS y desbloqueos con `-Benchmarks`. `expo install --check` confirmó compatibilidad de las dependencias y Expo Doctor pasó 20 de 20 comprobaciones. |
| APK local | [Terra-Uncovered-Android-1.0.2-beta.apk](../dist/Terra-Uncovered-Android-1.0.2-beta.apk) pesa 147.565.562 bytes. Identificador `app.terrauncovered.mobile`, código 3, destino Android API 36 y arquitecturas ARM64 y x86_64. Se verificaron la firma v2, el mismo certificado que en 1.0.1, y las alineaciones ZIP y ELF para páginas de 16 KiB. [Inspección del paquete](../dist/QA-Fase21/apk-package.json) |
| Actualización Android | `adb install -r` actualizó el código 2 al 3 en el AVD, con arranque en modo avión y sin Metro. Coincidieron los hashes de celdas, huellas, expediciones, puntos de ruta, visitas emblemáticas y marcadores. SQLite devolvió `quick_check=ok`. Tras un aviso de espera de System UI se retomó la comprobación y se comparó con la referencia guardada de fase 19. [Registro](../dist/QA-Fase21/android-beta.json) |
| Primer inicio Android | En un perfil de emulador limpio se vio la bienvenida, se activó voluntariamente el diagnóstico y se pudo abrir el mapa con **Omitir introducción** sin permiso preciso. El mapa empezó con cero celdas y el diagnóstico registró una sola salida de la bienvenida. [Registro](../dist/QA-Fase21/primer-inicio.json) · [Bienvenida](../dist/QA-Fase21/bienvenida-1.0.2.png) · [Mapa inicial](../dist/QA-Fase21/mapa-inicial-1.0.2.png) |
| Diagnóstico Android | La prueba de actualización empezó sin base de diagnóstico. Se abrió la vista previa y el panel nativo de compartir, que se cerró sin enviar. En la prueba GPS se concedieron los permisos con ADB y el proveedor nativo del emulador inyectó ubicaciones con pantalla abierta y bloqueada. El registro confirmó seis lotes con movimiento de segundo plano. La revocación dejó cero contadores. El archivo y esos eventos corresponden al laboratorio. [Registro](../dist/QA-Fase21/android-beta.json) |
| iOS en Windows | Expo comprobó la configuración de ubicación y el modo beta. Hermes generó [el bundle de 21.035.748 bytes](../dist/ios-fase21/_expo/static/js/ios/index-323353093b9df2e298fdffe16223c621.hbc). Quedan pendientes el IPA firmado y la instalación y las pruebas nativas en iPhone. |
| Página y análisis | Edge comprobó carga de imágenes, salto a las capturas y ausencia de desbordamiento horizontal a 320, 390 y 1440 píxeles. En Node se ejecutaron los cálculos del modelo y el análisis de cohorte con entradas de prueba, incluidos faltantes y rechazo de duplicados. [Registro de la página](../dist/QA-Fase21/landing-pruebas.json) |

SHA-256 del APK del laboratorio: `655846075EB6D5FCC78D0B3C93183B73EFB52D4A10305695E44ED1089B87BD65`. Huella SHA-256 de su certificado local: `FAC61745DC0903786FB9EDE62A962B399F7348F0BB6F899B8332667591033B9C`.

El trabajo de laboratorio cubre el flujo de permisos, datos y eventos que se pudo reproducir. El consumo incremental, la recepción GPS física con distintas políticas de energía, la continuidad tras varios días y las pruebas nativas iOS quedan pendientes. El diagnóstico trabaja en una base separada y agrupa cada lote confirmado. No se midió su impacto energético en un teléfono. Antes de invitar, completa la [prueba personal](BETA_PRIVADA.md) y registra los resultados en el [protocolo de fiabilidad y consumo](PLAN_VALIDACION_30_DIAS.md#fiabilidad-y-consumo).

## Entregables de esta fase

- [Beta privada e instalación](BETA_PRIVADA.md) · [Plan de 30 días y veredicto posterior](PLAN_VALIDACION_30_DIAS.md).
- [Métricas, privacidad y análisis](METRICAS_PRODUCTO.md) · [Encuestas, entrevistas y clasificación](ENCUESTAS_USUARIOS.md).
- [Preparación de tiendas, marca, guion y contenido](PREPARACION_LANZAMIENTO.md) · [Página local](../beta/site/index.html) · [Modelo económico reproducible](MODELO_ECONOMICO.md).

La preparación comercial puede comprobarse con materiales, código y artefactos locales. La validación queda pendiente de iniciar con una prueba personal y participantes autorizados. El objetivo de 500 € mensuales se mantiene como cálculo de viabilidad. Ninguna de las cinco decisiones posteriores puede defenderse a partir de las compilaciones o las valoraciones de competidores.
