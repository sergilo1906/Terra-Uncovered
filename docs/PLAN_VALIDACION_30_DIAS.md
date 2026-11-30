# Plan de validación de 30 días

## Calendario y responsables

La validación personal de 7 a 14 días precede a la invitación externa. Este calendario organiza el trabajo de la beta. Cada día de retención se calcula desde la apertura o consentimiento de cada persona según la fuente. Si alguien entra tarde, el cierre de su D30 se mueve con ella. Un calendario de coordinación de 30 días puede requerir unos días adicionales para que finalice la última ventana individual.

| Días | Trabajo | Evidencia que se recoge |
| --- | --- | --- |
| 1–3 | Cerrar compilaciones, rutas de instalación, privacidad, formularios y métricas. Revisar la prueba personal y reservar casos de fallos. | Versiones, huellas APK, dispositivos probados, checklist de riesgos y canal voluntario acordado. |
| 4–7 | Incorporar una cohorte variada y observar primeros cinco minutos. Distribuir variantes de mensaje de forma equilibrada. | Comprensión, primera apertura, permiso, descubrimiento y razones de abandono. |
| 8–14 | Revisar D7 y D14 cuando se cierren las ventanas. Entrevistar también a personas que dejaron de usarla. | Visitas sin abrir la app, interrupciones de GPS, consumo e incidencias reproducibles. |
| 15–21 | Revisar uso tras cubrir el barrio. Presentar ofertas hipotéticas de forma transparente. | Motivo espontáneo de reapertura, recuerdo, valor y precio considerado. |
| 22–30 | Revisar D30 individual cuando corresponda, costes y cambios de versión. | Satisfacción, interés, límites de respuesta y decisión. |

## Indicadores antes de reclutar

| Hipótesis inicial | Medida | Umbral orientativo | Si hay 15 o 30 observados |
| --- | --- | ---: | --- |
| Se entiende el concepto | Explica con sus palabras GPS real, niebla y mapa personal tras ver la demo. | ≥75 % | ≥12 o ≥23 |
| La experiencia se activa | Primera superficie registrada en una oportunidad de paseo compatible. | ≥70 % | ≥11 o ≥21 |
| La captura automática merece confianza | La persona la activa por elección tras entender el permiso. | ≥60 % | ≥9 o ≥18 |
| Vuelve después de la novedad | Retención combinada D7. Publicar también movimiento geográfico y motivo declarado. | ≥40 % | ≥6 o ≥12 |
| Conserva valor al mes | Retención combinada D30 y corroboración de recorridos u otro valor. | ≥25 % | ≥4 o ≥8 |
| Echaría de menos el producto | «Muy decepcionado» y una tarea o recuerdo concreto en respuesta abierta. | ≥30 % como hipótesis de esta ronda | ≥5 o ≥9 |

Se conservan los umbrales propuestos como señales orientativas para una cohorte pequeña. Se añade una hipótesis de pérdida percibida que exige un motivo concreto. Cada porcentaje se entrega con `n/N`, faltantes y plataforma. Con 15 personas una respuesta representa 6,7 puntos. La participación puede favorecer a personas muy motivadas. El D7 y D30 combinado ayudan a cribar, con apoyo de retención geográfica, satisfacción, recomendación voluntaria, recuerdos y uso repetido. [Cómo se cuenta cada ventana](METRICAS_PRODUCTO.md)

El permiso es un indicador de confianza. Una proporción baja motiva investigar el rechazo y la utilidad del modo manual. Alguien que asiste a la beta y comunica «bonita» aporta una opinión. Una reapertura espontánea para recuperar un recorrido o una salida elegida por un objetivo aporta una señal conductual. Un precio aceptado en una encuesta y un pago real se reportan en columnas diferentes.

## Fiabilidad y consumo

Registra modelo genérico, SO, compilación, perfil, duración, batería inicial/final, estado de pantalla, red, modo de energía, muestras recibidas, distancia esperada y registrada e interrupciones. La distancia esperada se obtiene de un tramo público conocido o medición propia que se puede guardar en casa. Para enviar resultados basta duración, metros aproximados y naturaleza del fallo. [Plantilla de batería](../beta/plantillas/bateria.csv)

1. Compara dos bloques equivalentes de reposo y una caminata con la app sin seguimiento como línea base. Incluye cuando sea viable un caso sin la app instalada en un dispositivo de prueba o antes de instalar. Completa un periodo comparable de 24 horas con el teléfono normal y después con la captura. Registra las diferencias de señal, pantalla, temperatura y carga.
2. Repite una caminata con pantalla bloqueada en ahorro, equilibrado y alta precisión. Haz una pasada con otra app activa, un tramo offline, un viaje como pasajero y un intervalo sin señal. Durante la versión diaria normal, confirma al menos una salida sin abrir la app desde que quedó habilitada.
3. Distingue interiores, túnel, permisos revocados, GPS apagado, cierre forzado, reinicio y ahorro agresivo. Comprueba al reabrir qué se registró y qué no. Capta como mínimo movilidad a pie y como pasajero en coche o tren, con el móvil guardado. Dos fallos iguales en un escenario compatible merecen reproducción técnica.
4. Compara descarga de mapas y captura GPS por separado. Observa si un recorrido sigue guardado tras recuperar red o tras reiniciar. En un lugar conocido comprueba la permanencia necesaria, el estado del catálogo y la ficha antes de atribuir un fallo al GPS.
5. En la entrevista pregunta si la batería extra resultó problemática. Un cambio de porcentaje aislado puede ser ruido. Como puerta provisional, exige dos mediciones comparables en equilibrado que descarten un aumento repetido superior a **5 puntos de batería en 24 h** o superior a **3 puntos por hora de paseo bloqueado** frente al control del mismo equipo. Trata esos límites como tolerancia de esta prueba y registra el intervalo y el ruido.

**Puerta técnica de la beta externa.** Cero pérdida o revelación indebida reproducible en restauración, actualización y reinicio. En plataformas que se anuncien, comprobar al menos 10 tramos previstos con condiciones compatibles y que al menos 9 de 10 registren movimiento donde corresponde, con al menos una ronda bloqueada. Los fallos sistemáticos en un modelo, el consumo repetido por encima del umbral o un incidente de privacidad bloquean el reparto. Exterior con ubicación precisa y sistema entregando muestras cuenta como condición compatible. Un sistema que mató la tarea, permiso revocado o un túnel se registran por separado y siguen importando para el producto.

## Experimentos pequeños

Usa las mismas capturas de la app, tamaño y oferta, cambiando solo el encabezado. La prueba externa principal compara A y B con asignación alternada dentro de cada plataforma o segmento. Mide comprensión sin ayuda, solicitud voluntaria de participar e instalación real. C, D y E se reservan para semanas posteriores o pruebas exploratorias de entrevistas, una variante cada vez, para evitar dispersar una cohorte pequeña.

| Variante | Mensaje a comparar con el encabezado de referencia | Señal que respaldaría la hipótesis |
| --- | --- | --- |
| A | «El mapa de tu vida» | Reapertura por recordar o ver un trayecto. |
| B | «Un videojuego de exploración del mundo real» | Comprende la niebla y sale de forma voluntaria a abrir terreno. |
| C | «Colecciona países y regiones que has descubierto» | Consulta el pasaporte o vuelve a un sello concreto. |
| D | «Tu atlas se dibuja mientras te desplazas» | Entiende el segundo plano y elige mantenerlo por su valor. |
| E | «Explora con un atlas de campo» | Identifica el estilo y encuentra valor tras la novedad. |

Para recompensas compara una explicación breve contra la ficha existente. La tarea es explicar terreno recorrido y revelación territorial y localizar un objetivo alcanzable. Anota elección, dificultad y valor posterior. Las reglas permanecen iguales. Para valor del historial observa una búsqueda espontánea de una fecha o un recuerdo sin pedir que cambie su rutina. Para precio usa las tarjetas de hipótesis del [modelo económico](MODELO_ECONOMICO.md). Muestra el tamaño de las muestras y conserva hipótesis como tales incluso si una variante va por delante.

## Veredicto cuando haya resultados

| Decisión | Evidencia que la justifica |
| --- | --- |
| A · Lanzar y monetizar | Puerta técnica aprobada, comprensión y activación suficientes, D7 y D30 con comportamiento corroborado, un motivo claro frente a competidores y disposición a pagar respaldada por una acción transparente. Solo entonces diseñar una prueba de pago con autorización separada y comprobar margen, coste de captación y soporte. |
| B · Segunda beta | Indicios positivos con muchos faltantes, teléfonos poco representados o estimación comercial frágil. Delimitar una hipótesis y un cambio medible. |
| C · Modificar | Falla un paso claro. Si cuesta entender, simplificar bienvenida o mensaje. Si falla captura o batería, corregir eso. Si cae valor tras cubrir el barrio, contrastar historial u objetivos. Si el competidor resuelve mejor la tarea, cambiar público u oferta. Si precio falla con uso alto, rehacer modelo antes de implementar. |
| D · Proyecto personal | La persona lo quiere para su propio historial y sirve como muestra técnica, con poca evidencia de utilidad comercial o de precio. Limitar tiempo y coste. |
| E · Abandonar comercialización | Tras más de una prueba focalizada siguen apareciendo rechazo generalizado, abandono, coste mayor que margen, ausencia de valor recurrente o falta de diferenciación que no se explica por un defecto corregible. |

Conviene repetir una prueba focalizada cuando 15–30 observaciones son ambiguas. Una anécdota, el coste hundido o un elogio a la estética quedan fuera de la decisión por sí solos. Hasta tener datos propios, el valor de 500 € al mes se trata como objetivo de viabilidad. [Puertas e hipótesis principales](FASE_21_VALIDACION_COMERCIAL.md)
