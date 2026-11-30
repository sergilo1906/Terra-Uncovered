# Modelo económico de Terra Uncovered

## Conclusión antes de la beta

El objetivo de **500 € mensuales de beneficio operativo** es una pregunta de viabilidad. El precio propuesto, las valoraciones de competidores y la cantidad de código carecen de valor como evidencia de ventas. La primera hipótesis razonable es un desbloqueo permanente con un uso gratuito que conserve el descubrimiento. El pago único de entrada es una alternativa si el extra no justifica una compra. Se aplaza la suscripción hasta que aparezca valor renovado con costes o trabajo recurrentes. [Análisis de mercado](FASE_21_VALIDACION_COMERCIAL.md#mercado-observado)

| Modelo | Valor y posible compra | Coste, escala y riesgo |
| --- | --- | --- |
| A · Pago único por descargar | Precio claro y una app completa. Podría encajar en quien distingue el atlas. | Sube la barrera antes del primer paseo. Las ventas tienen que repetirse cada mes. Soporte de compradores antiguos. |
| B · Gratis con mejora permanente | Permite probar descarga, permiso y primer terreno antes de decidir. | El extra debe aportar valor perceptible. Coste de recibos, restauración de compra, pruebas y soporte. |
| C · Anual | Podría sostener tareas que aporten valor durante cada temporada. | Renovaciones y cancelación importan. Riesgo alto con viajes esporádicos. Se aplaza. |
| D · Mensual | Baja inversión inicial en una necesidad puntual. | Puede parecer innecesaria y cancelar tras la primera escapada. Se aplaza. |
| E · Estilos | Interés para quien ve el mapa como recuerdo. | Desarrollo y QA por estilo, atribuciones y legibilidad. Fácil de copiar. |
| F · Exportación avanzada | Archivo para imprimir o regalar una experiencia concreta. | Verificar privacidad, render y soporte. Uso poco frecuente con coste bajo si es local. |
| G · Mapas físicos personalizados | Regalo con valor emocional. Podría justificar precio por pedido. | Impresión, envío, devolución, privacidad de rutas y costes por zona. Escala operativa más difícil. |
| H · Estadísticas avanzadas | Para exploradores que vuelven a comparar su historial. | Requiere calidad de datos, legibilidad y mantenimiento. Puede reducirse a una tarea que el producto ya cubre. |
| I · Informes de viaje y recuerdos | Resumen al final de un viaje o año. | Valor estacional y esfuerzo de edición, formatos y privacidad. Probar como extra puntual. |
| J · Sincronización adicional | Continuidad entre teléfonos para quien lo necesita. | Servidores, cifrado, recuperación y soporte continuo. Investigar solo si copia local resulta insuficiente en pruebas reales. |

El núcleo gratuito que se evaluaría conserva GPS, niebla, descubrimientos físicos, objetivos, lugares y pasaporte básico. Un catálogo de estilos, postales de resolución alta, estadísticas avanzadas, comparativas o resúmenes se puede presentar como concepto opcional. Ningún precio ni restricción se activa en la app. Las opciones requieren confirmar que sirven a una tarea por la que alguien ha mostrado interés real.

## Prueba transparente de precios

1. Pregunta primero por el último gasto que resolvió la tarea y su importe sin mostrar precios. Después muestra una sola tarjeta con oferta, tipo de cobro y «Concepto en evaluación, sin compra disponible». Registra entendido, razonable, intención, interés y motivo sin datos de contacto.
2. Prueba los precios de pago único **4,99 € · 9,99 € · 14,99 € · 19,99 €** y los anuales **9,99 € · 14,99 € · 19,99 € · 29,99 €** como tarjetas comparables en entrevistas. Con 15–30 personas prioriza dos precios (9,99 y 14,99 de compra única) para una primera comparación y presenta el resto como rangos exploratorios en otra sesión.
3. La tarjeta de compra única ofrece un extra permanente (por ejemplo, estilos y exportaciones avanzadas). La anual describe qué se renovaría cada año y es una hipótesis aparte. Pregunta qué dejaría de usar o comprar si elige Terra.
4. Distingue precio aceptable, intención declarada, solicitud voluntaria de información y compra. En esta fase solo se pueden observar los tres primeros. Si en otra fase se autoriza una prueba de pago, separa renovaciones, devoluciones y coste real de captación.

Las referencias de precio observadas en iOS España van de World Uncovered Full a 3,99 € a Fog of World a 24,99 €. Polarsteps anuncia Plus anual a 29,99 €. Esos productos resuelven tareas distintas y algunos acumulaban años de confianza. [World Uncovered Full](https://apps.apple.com/es/app/world-uncovered-full/id1170448156) · [Fog of World](https://apps.apple.com/es/app/fog-of-world/id505367096) · [Polarsteps Plus](https://www.polarsteps.com/plus)

## Fórmulas y supuestos

Para un precio bruto (P), tasa de devolución (r), impuesto indirecto (t) y comisión (f), el modelo usa `neto = P × (1 − r) / (1 + t) × (1 − f)`. La base de comisión efectiva debe comprobarse con liquidaciones de cada tienda. Se usa 21 % como ejemplo del tipo general del IVA aplicable en el territorio peninsular y balear de referencia. La fiscalidad de Canarias y otros mercados se comprueba por separado. El modelo no incluye IRPF, Impuesto sobre Sociedades ni tratamiento fiscal personal. [AEAT, tipos 2026](https://sede.agenciatributaria.gob.es/static_files/Sede/Tema/IVA/IVA_reperc/Tipos_IVA_2026_26_02_2026.pdf) · [Ámbito territorial de IVA](https://taxation-customs.ec.europa.eu/taxation/vat/vat-directive/how-does-vat-work/territorial-scope_en)

- Para **pago único** resta del neto el coste variable de aquella venta y el CAC. Clientes nuevos por mes (n) producen `beneficio = n × contribución − costes fijos`.
- Para **anual** divide el ingreso neto anual y el coste esperado de reponer bajas entre 12, y resta el coste por activo del mes. El resultado depende del número de abonados activos, no de ventas únicas ni del efectivo recibido en un solo mes.
- Para **mensual** usa el neto mensual y el coste de servicio del mes. La reposición mensual ilustrativa es `1 − (1 − reposición_anual)^(1/12)`. El CAC multiplicado por esa fracción entra como coste medio.
- Para cada objetivo se redondea hacia arriba `(objetivo + fijos) / contribución`. Con contribución no positiva, el objetivo es inviable a ese precio y costes.

| Supuesto de planificación | Pesimista | Central | Optimista |
| --- | ---: | ---: | ---: |
| Comisión | 30 % | 15 % | 15 % |
| Devoluciones | 7 % | 3 % | 1 % |
| Fijos al mes | 140 € | 60 € | 35 € |
| Coste variable por venta permanente | 0,85 € | 0,55 € | 0,30 € |
| Coste de servicio por abonado y mes | 0,38 € | 0,30 € | 0,15 € |
| CAC por nueva persona de pago | 6 € | 2 € | 0,50 € |
| Reposición anual para la simulación | 55 % | 35 % | 20 % |

Son tres escenarios, con tarifas y reposición que aún no se han medido. El central asigna 10 € a infraestructura, 10 € al apoyo operativo base y 40 € a dos horas al mes de mantenimiento a 20 €/h. Eso es una hipótesis de coste pequeño. Sustituye tiempo y servicio por lo que realmente registre el proyecto. El CAC suma el gasto de adquisición atribuible y se divide entre compradores nuevos observados. Una publicación orgánica también ocupa tiempo. Los descuentos de tiendas tienen condiciones y varían por programa y mercado. [Apple, cuotas y comisión](https://developer.apple.com/programs/whats-included) · [Apple Small Business](https://developer.apple.com/app-store/small-business-program/) · [Comisiones de Play](https://support.google.com/googleplay/android-developer/answer/112622)

## Resultados del escenario central

La tabla de pago único usa **compradores nuevos cada mes**. La de suscripción usa **abonados activos** bajo los supuestos anteriores.

| Pago único | Margen unitario aprox. | 100 € | 250 € | 500 € | 1.000 € | 2.000 € | 5.000 € |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4,99 € | 0,85 € | 189 | 365 | 659 | 1.247 | 2.423 | 5.952 |
| 9,99 € | 4,26 € | 38 | 73 | 132 | 249 | 484 | 1.189 |
| 14,99 € | 7,66 € | 21 | 41 | 74 | 139 | 269 | 661 |
| 19,99 € | 11,07 € | 15 | 29 | 51 | 96 | 187 | 458 |

| Suscripción | Margen por activo y mes aprox. | 100 € | 250 € | 500 € | 1.000 € | 2.000 € | 5.000 € |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 9,99 €/año | 0,21 € | 766 | 1.484 | 2.681 | 5.074 | 9.860 | 24.218 |
| 14,99 €/año | 0,49 € | 325 | 629 | 1.137 | 2.151 | 4.180 | 10.267 |
| 19,99 €/año | 0,78 € | 206 | 400 | 721 | 1.365 | 2.652 | 6.515 |
| 29,99 €/año | 1,34 € | 119 | 231 | 417 | 789 | 1.533 | 3.764 |
| 2,99 €/mes | 1,67 € | 96 | 186 | 336 | 636 | 1.236 | 3.036 |
| 3,99 €/mes | 2,35 € | 69 | 133 | 239 | 452 | 878 | 2.155 |

En un mes del ejemplo con 132 compras a 9,99 €, el bruto sería 1.318,68 €. Después de devolución supuesta quedarían 1.279,12 €. El impuesto indirecto ilustrativo sería aproximadamente 222,00 € y la comisión 158,57 €. El neto rondaría 898,55 €. Restar 72,60 € de variable, 264 € de captación y 60 € de fijos deja cerca de 502 € antes de impuestos directos. El cálculo usa cifras sin redondear para determinar el número de compradores.

A 9,99 € el escenario pesimista pierde alrededor de 1,48 € por venta. El central necesita 132 compradores nuevos al mes y el optimista 88. En el anual de 29,99 €, serían 929, 417 o 339 activos respectivamente. Un precio alto no garantiza que sigan llegando compradores. Si el coste real por cliente supera el neto menos servicio y soporte, escalar esa captación empeora el resultado.

```powershell
node .\scripts\modelo-terra.cjs central
node .\scripts\modelo-terra.cjs pesimista
node .\scripts\modelo-terra.cjs optimista
```

La conversión usa compradores divididos por personas elegibles expuestas a una oferta real. Después de medirla, una estimación de instalaciones necesarias puede dividir compradores requeridos entre esa conversión. ARPU es neto por activo del periodo. Churn es bajas observadas divididas por abonados al inicio. LTV se estima con cohortes de renovaciones, costes y reembolsos, cuando ya existan. Para pago permanente se toma neto menos servicio esperado de esa venta. No hay conversión, CAC, ARPU, churn, LTV ni compras observadas de Terra en esta fase.

## Presupuesto, tráfico y soporte

El límite de planificación para validar es **100 €**. Los desembolsos de esta fase son 0 €. La preparación personal Android usa el APK local. La página, la encuesta y las plantillas están en archivos. Soporte inicial por canal autorizado que ya tenga el titular. EAS tiene un plan gratuito con cupos y colas. Apple Developer cuesta 99 USD por año o precio local, y Google Play 25 USD una vez. Mantén ambas decisiones fuera del presupuesto hasta que el titular confirme cuenta existente, precio local, impuestos y autorización. Contratar un dominio, hosting, marketing o sincronización requeriría su propio coste y autorización. [Planes de Expo](https://expo.dev/pricing) · [Inscripción Apple](https://developer.apple.com/help/account/membership/program-enrollment/) · [Registro Play](https://support.google.com/googleplay/android-developer/answer/6112435)

Para dimensionar, supón 150 peticiones de tesela de 70 KiB por activo al mes y que el 5 % descargue 5 MB de catálogos. Supón además tres consultas de soporte por cien activos, diez minutos cada una y 20 €/h. Son cargas de ejemplo, no mediciones ni cuotas concedidas. La prueba de Cork de fase 19 midió 6,9 MB en 36 teselas de una sola región. Otras regiones, vistas y cachés cambian el volumen. [Medición regional](FASE_19_ANDROID_IOS.md#atlas-regional-y-caché-en-android)

| Usuarios activos al mes | Peticiones a mapas | Tráfico de mapas + catálogos aprox. | Horas de soporte | Coste a 20 €/h |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 15.000 | 1,1 GB | 0,5 | 10 € |
| 1.000 | 150.000 | 11 GB | 5 | 100 € |
| 10.000 | 1.500.000 | 110 GB | 50 | 1.000 € |
| 100.000 | 15.000.000 | 1,10 TB | 500 | 10.000 € |
| 1.000.000 | 150.000.000 | 11,00 TB | 5.000 | 100.000 € |

El cálculo es del tráfico que originarían los teléfonos. Los mapas guardados y el historial ocupan espacio del participante. Un canal de APK de 147,6 MB servido directamente mueve otros 14,76 GB por cada cien descargas completas, sin contar reintentos y actualizaciones. El catálogo mundial y las ediciones públicas pueden crecer, con ancho de banda y capacidad del proveedor variables. OpenFreeMap delimita las descargas regionales explícitas y su servicio carece de SLA. GitHub sirve hoy paquetes de catálogo publicados, con límites y dependencia de terceros. Verifica cuotas, disponibilidad y alternativa de teselas antes de una campaña o un salto de volumen. Prueba soporte, actualizaciones y caché en 100 y 1.000 antes de dimensionar más. [Condiciones de OpenFreeMap](https://openfreemap.org/tos/) · [Límites de GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)
