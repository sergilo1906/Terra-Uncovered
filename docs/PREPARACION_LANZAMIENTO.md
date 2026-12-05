# Preparación de lanzamiento y materiales

## Revisión de la beta 1.1.0 · 5 de diciembre de 2026

La compilación de pruebas Android usa el código 4 y mantiene `app.terrauncovered.mobile`. El material gráfico histórico sigue disponible como borrador. La ficha final requiere capturas de la compilación autorizada, firma de distribución, enlaces de soporte y privacidad facilitados por el titular y revisión del bloque 096. [Estado de compilaciones](FASE_32_COMPILACION_Y_PREPARACION_COMERCIAL.md)

- **Play.** Las nuevas cargas móviles exigen API 36 o superior y soporte de páginas de 16 KiB en el supuesto aplicable al proyecto. Prepara Play App Signing, Seguridad de los datos y las declaraciones de ubicación en segundo plano y servicio de primer plano. La prueba cerrada de 12 participantes durante 14 días se aplica a cuentas personales creadas después del 13 de noviembre de 2023. [API objetivo](https://support.google.com/googleplay/android-developer/answer/11926878) · [Páginas de 16 KiB](https://developer.android.com/guide/practices/page-sizes) · [Ubicación](https://support.google.com/googleplay/android-developer/answer/9799150) · [Prueba cerrada](https://support.google.com/googleplay/android-developer/answer/14151465)
- **App Store.** Para cargar compilaciones el requisito vigente es Xcode 26 o posterior con SDK iOS 26 o posterior. Apple ha anunciado el SDK iOS 27 para abril de 2027. Comprueba el requisito efectivo, el equipo y las credenciales en el momento de autorizar la distribución. [Requisitos vigentes](https://developer.apple.com/support/upcoming-requirements/) · [Anuncio del SDK iOS 27](https://developer.apple.com/news/?id=k1mtkt1k)

Materiales locales para validar mensaje y preparar una futura ficha. El avance depende de la prueba personal, una beta autorizada y una decisión basada en la cohorte. La página puede abrirse en el navegador desde el archivo local. Usa CSS y capturas propias de Android con datos sintéticos. El enlace de beta lleva a la guía. Una lista de espera requeriría decidir finalidad, consentimiento, canal y conservación de los contactos. [Página estática](../beta/site/index.html) · [Plan de la beta](BETA_PRIVADA.md)

## Posicionamiento y ASO

«El mapa de tu vida» comunica el resultado principal. «Cada viaje deja una huella» ayuda a explicar el mecanismo, aunque puede sonar a app solo para vacaciones. «El mundo es tu mapa» es fácil de leer y difícil de distinguir en búsqueda. «Descubre el mundo, un lugar a la vez» puede competir por búsquedas amplias de turismo. Se probará comprensión antes de interpretar una intención de instalar.

| Grupo de búsqueda | Intención | Hipótesis de competencia y prueba |
| --- | --- | --- |
| mapa personal / personal world map / GPS travel map | Crear o guardar un mapa propio. | Correspondencia alta. Comparar contra diarios y mapas de países. |
| mapa de niebla / fog of war map / world exploration | Entender el mecanismo o buscar un juego. | Correspondencia alta para la captura y ruido de juegos. Segmentar por la tarea esperada. |
| diario de viajes / travel diary / travel tracker | Registrar o recordar viajes. | Intención clara, competencia fuerte de Polarsteps y diarios. Probar si distinguen el atlas. |
| países visitados / countries visited / travel passport | Coleccionar visitas, a veces manualmente. | Preferencias distintas de permiso. Probar usuarios de been y Visited. |
| explore the world / descubre el mundo | Inspiración y turismo general. | Demasiado amplia como término principal. Usar si la persona describe un uso real. |

La competencia es una lectura de las fichas observadas. Todavía faltan impresiones, volúmenes y conversión de búsqueda por idioma. Revisa resultados de búsqueda locales antes de la ficha definitiva. El nombre es **Terra Uncovered** en ambos idiomas. Evita marcas de competidores en los campos de palabras clave y cualquier sugerencia de afiliación con un videojuego. [Mercado observado](FASE_21_VALIDACION_COMERCIAL.md#mercado-observado) · [Campos de App Store](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)

## Textos de ficha

| Campo | Español | English |
| --- | --- | --- |
| Nombre | Terra Uncovered | Terra Uncovered |
| Google Play breve | Tu atlas personal. Descubre el mundo con cada recorrido. | Your personal atlas. Uncover the world as you move. |
| App Store subtítulo | El mapa de tu vida | A map of your life |
| App Store palabras clave | `atlas,mapa personal,exploración,viajes,diario,países,regiones,recorrido,niebla` | `personal map,world exploration,travel tracker,offline atlas,travel diary,passport,fog` |
| Categoría propuesta | Viajes y guías en Play. Viajes en App Store. | Travel & Local on Play. Travel on the App Store. |

### Descripción para España

Tu mapa empieza cubierto por niebla. Abre Terra Uncovered y sal a caminar o a viajar. Con tu permiso, la ubicación dibuja la huella de los lugares por los que pasas. Vuelve al atlas para recordar un recorrido, ver lo que falta por descubrir o encontrar otro lugar cercano.

Guarda expediciones en tu diario, consulta los lugares visitados en el pasaporte y sigue los objetivos que revelan territorios. La huella que recorres y el área revelada por un objetivo se muestran por separado.

Tus recorridos y descubrimientos quedan en el dispositivo. Puedes pausar el seguimiento, borrar los datos o exportar una copia cifrada. El atlas mundial funciona sin conexión. El detalle depende de conexión o de las regiones guardadas. Si autorizas el seguimiento automático, el teléfono puede registrar con la pantalla bloqueada cuando el sistema permita usar la ubicación.

### English description

Your map starts covered in fog. Open Terra Uncovered and set out for a walk or a trip. With your permission, location draws a trace of where you go. Return to your atlas to remember a journey, see what is left to uncover or find somewhere nearby.

Keep expeditions in your journal, see visits in your passport and complete objectives that reveal territories. The ground you actually walked and the area revealed by an objective remain distinct.

Your journeys and discoveries stay on your device. You can pause tracking, erase the data or export an encrypted backup. The world atlas is available offline. Map detail depends on an internet connection or a saved region. Automatic exploration can keep recording with the screen locked when you allow it and the operating system delivers locations.

## Google Play

- Preparar un AAB firmado con la clave autorizada y Play App Signing. El APK de la prueba personal no requiere Play Console. Google exige actualmente API de destino 36 para nuevas apps y actualizaciones móviles. Comprobar páginas de memoria de 16 KB y las pruebas de la compilación final. La validación ELF de fase 19 por sí sola cubría empaquetado. [Nivel API](https://support.google.com/googleplay/android-developer/answer/11926878) · [Páginas de 16 KB](https://developer.android.com/guide/practices/page-sizes) · [Firma](https://developer.android.com/studio/publish/app-signing)
- Una cuenta personal nueva en la situación descrita por Google requiere prueba cerrada con al menos 12 inscritos continuamente durante 14 días antes de solicitar acceso a producción. La beta por APK es una validación de producto y el trámite de Play se acredita en su canal. La cuenta de desarrollador cuesta 25 USD una vez. [Requisitos de prueba](https://support.google.com/googleplay/android-developer/answer/14151465) · [Registro](https://support.google.com/googleplay/android-developer/answer/6112435)
- Completar Seguridad de los datos, política pública en URL autorizada y declaración de ubicación en segundo plano y servicio de primer plano. La función principal es dibujar la huella de expediciones con el teléfono guardado, tras elección explícita. Preparar vídeo para revisión que enseñe aviso destacado, permiso, inicio, servicio, captura en otro estado y pausa. Los flujos de preparación externa requieren autorización. [Ubicación en segundo plano](https://support.google.com/googleplay/android-developer/answer/9799150) · [Seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469)
- Usa el nombre, las descripciones y la categoría anteriores. Entrega icono PNG 512 × 512 y el gráfico de función 1.024 × 500 con las especificaciones vigentes. Selecciona al menos dos capturas de la compilación más próxima a distribución. Verifica los límites de relaciones de aspecto por dispositivo. Las capturas auditadas se describen abajo. El contacto de soporte y la URL de privacidad los proporciona el titular cuando autorice publicación. [Ficha y campos](https://support.google.com/googleplay/android-developer/answer/9859152) · [Recursos gráficos](https://support.google.com/googleplay/android-developer/answer/9866151)

## App Store

- El equipo debe poder firmar el Bundle ID existente. Desde abril de 2026 Apple exige Xcode 26 o posterior con SDK iOS 26 o posterior para cargas. Confirma la imagen EAS compatible e instala en un iPhone antes de seleccionar capturas. TestFlight puede utilizarse cuando se autorice el acceso a App Store Connect. Ad Hoc permite una ronda interna aparte. [Requisitos vigentes](https://developer.apple.com/news/upcoming-requirements/) · [Distribución Ad Hoc](INSTALAR_IPHONE_WINDOWS.md) · [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)
- Usa el subtítulo y palabras clave localizados y el icono iOS existente. Para App Store genera capturas iPhone en tamaños admitidos tras instalar la IPA. Elige la secuencia mapa, primera huella, lugar, pasaporte e historial. Las capturas Android de esta fase son recursos de diseño y de la landing. [Información de app](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/) · [Tamaños de captura](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- Completa App Privacy, URL de política y soporte, clasificación por edades, revisión de cifrado y declaración comercial si procede por país. Revisa el manifiesto propio y de dependencias en el paquete firmado. La explicación de ubicación durante el uso y **Siempre** debe coincidir con cuándo se solicita y para qué se guarda. En notas de revisión entrega el camino para probar expedición, captura con bloqueo y pausa sin una cuenta de la app. Apple permite ejecución de ubicación en segundo plano para su finalidad aprobada. [App Privacy](https://developer.apple.com/app-store/app-privacy-details/) · [Guías, 2.5.4 y 5.1](https://developer.apple.com/app-store/review/guidelines/) · [Cifrado](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/)

## Recursos gráficos locales

La carpeta `dist/QA-Fase21/tienda` contiene materiales para revisión. Se capturaron el [atlas](../dist/QA-Fase21/tienda/01-atlas-android.png) y el [pasaporte](../dist/QA-Fase21/tienda/02-pasaporte-android.png) en el emulador Android con la versión 1.0.2 y datos de demostración. Ambas imágenes tienen 1.080 × 1.920 píxeles. El [gráfico de Google Play](../dist/QA-Fase21/tienda/grafico-play.jpg) de 1.024 × 500 usa una captura real de Cork con atribución y aviso de demostración. También están el [icono Android](../dist/QA-Fase21/tienda/icono-play.png) de 512 × 512 y el [icono iOS](../dist/QA-Fase21/tienda/icono-app-store.png) de 1.024 × 1.024. Las capturas para la ficha de iPhone se obtendrán del dispositivo con una compilación nativa.

## Borrador de privacidad y soporte

La app registra, cuando se activa una expedición y el sistema concede permiso, ubicaciones precisas, tiempos y huellas necesarios para el mapa y el diario. Progreso, expediciones, fotos opcionales, marcadores, ajustes y copias cifradas se guardan en local. La persona puede pausar, revocar permisos desde el sistema, eliminar datos o exportar. Los mapas y catálogos externos reciben solicitudes de los recursos consultados y metadatos de conexión. Tras usar el selector nativo para compartir una foto, ruta, copia o diagnóstico voluntario, el medio elegido puede tratar ese archivo.

En beta el diagnóstico es local y voluntario. Su informe excluye coordenadas, fechas exactas, lugares, fotos e identificadores. Si se autoriza recibirlo para evaluación, documenta quién lo recibe, el tiempo de conservación y cómo ejercer la retirada. Confirma las declaraciones de las tiendas contra datos de terceros y la conducta de cada compilación antes de presentar la ficha. Para soporte, solicita versión, SO, estado de permisos y pasos generales. El teléfono y los horarios precisos son innecesarios salvo que el participante decida documentarlos en su propio registro. [Inventario y servicios](SEGURIDAD-Y-PRIVACIDAD.md) · [Política de la beta](BETA_PRIVADA.md)

**Riesgos de revisión.** Ubicación en segundo plano sin justificación o diálogo adecuado, política/soporte inaccesible, etiquetas que omitan proveedores, permisos que no permitan usar el atlas al denegar, capturas que prometan grabación continua, marcas ajenas, herramientas de prueba visibles y fallos de mapa al revisar offline. Falta revisión física iOS, verificación de formulario y confirmación de los enlaces del titular. El borrador describe la política prevista y requiere validación antes de subir una ficha.

## Nombre, dominios y marca

Terra designa tierra y Uncovered sugiere revelar. En español se entiende la primera palabra y la segunda puede costar al pronunciar por primera vez. En inglés ambos términos son comunes. La coincidencia semántica con **World Uncovered** es el riesgo más claro de confusión en búsquedas y conversaciones. Prueba que alguien pueda repetir y encontrar el nombre tras oírlo una vez, en español e inglés. El contraste con «Terra» a secas también afecta descubribilidad.

La consulta RDAP a Verisign para `terrauncovered.com` respondió 404. La comprobación DNS no devolvió SOA para `terrauncovered.app` y la consulta RDAP del registro no se pudo resolver desde el entorno. Son resultados puntuales, no reservan nombres ni verifican disponibilidad comercial. Las búsquedas públicas por texto no bastaron para confirmar nombres de usuario en Instagram, TikTok y YouTube. Tampoco resuelven conflictos de marca. Para una decisión jurídica, busca denominaciones exactas y fonéticas en clases 9 y 42 y mercados relevantes, revisa servicios y titulares y comprueba el riesgo con el titular antes de invertir. [RDAP Verisign](https://rdap.verisign.com/com/v1/domain/TERRAUNCOVERED.COM) · [EUIPO, disponibilidad](https://www.euipo.europa.eu/es/help-centre/tm/faq-search-availability) · [OEPM](https://www.oepm.es/en/herramientas/buscador-base-de-datos/buscador-marcas-y-nombres-comerciales) · [WIPO](https://www.wipo.int/en/web/global-brand-database/faqs_branddb)

## Guion de vídeo · 32 segundos

Formato vertical 9:16. El rótulo «Demostración con datos de prueba» permanece visible en segmentos capturados con GPS inyectado o progreso sintético. Todo el material cartográfico procede de la app. Mantén atribuciones visibles o añade créditos al cierre. El tramo físico se graba en un lugar público, con cámara propia y sin reconocer personas o domicilios. Si falta esa toma, muestra la captura de expedición como recreación identificada. La locución acompaña subtítulos.

| Tiempo | Imagen | Locución y subtítulo |
| --- | --- | --- |
| 0–4 s | Mapa de bienvenida cubierto, [mapa inicial](../beta/site/media/mapa-inicial.jpg). | «Tu mapa empieza cubierto de niebla». |
| 4–8 s | Plano de caminar con el móvil guardado o recreación identificada. | «Sal por tu barrio o llévalo de viaje». |
| 8–13 s | Corte a [primera huella](../beta/site/media/primera-huella.jpg) y [Cork](../beta/site/media/atlas-cork.jpg). | «Tus recorridos dejan una huella en el atlas». |
| 13–17 s | Ficha del [lugar](../beta/site/media/mercado.jpg) y visita acreditada visible en la ficha de Munster. | «Encuentra lugares y guarda tus visitas». |
| 17–21 s | [Munster desbloqueada](../beta/site/media/munster.jpg). | «Completa objetivos para revelar territorios». |
| 21–26 s | [Pasaporte](../beta/site/media/pasaporte.jpg). | «Vuelve a tus sellos y recuerdos». |
| 26–32 s | [Postal mundial de demostración](../beta/site/media/postal-mundial.jpg), marca discreta y créditos. | «Terra Uncovered. El mapa de tu vida». |

Las imágenes de aplicación corresponden a capturas QA de fases 17 y 19. Se redujo su tamaño para la web. Conservar señal de demostración, texto legible, un ritmo suave y recursos propios con licencia. La pieza es un guion y recursos listos para edición, con la toma física y el montaje pendientes de grabación autorizada.

## Diez piezas orgánicas propuestas

| Idea | Canal orientativo | Pregunta a comprobar |
| --- | --- | --- |
| El mismo paseo antes y después de abrir la niebla | Reels o Shorts | ¿Se entiende que el terreno cambia al caminar? |
| El primer mapa gris y su primera huella | TikTok | ¿Qué crees que ocurrirá cuando cierres la app? |
| Una vuelta por Cork con la pantalla bloqueada | Shorts | ¿Por qué alguien confiaría en el registro? |
| Cuatro semanas por las mismas calles | Reddit de mapas | ¿Qué serviría para seguir usando el atlas? Solo después de cuatro semanas reales. |
| Un lugar que veía todos los días y nunca había registrado | Comunidad de paseos | ¿Qué hace que una ficha merezca un desvío? |
| Región revelada frente a recorrido real | Reels | ¿Se entiende la diferencia de superficies? |
| Una postal general y la exportación de detalle | Comunidad de viajes | ¿Qué compartiría y qué ocultaría? |
| Mi mapa personal después de una escapada | Short o comunidad local | ¿Qué recuerdo buscarías un mes después? |
| Cómo funciona con el móvil en modo avión | Comunidad de senderismo | ¿Qué detalle necesitas llevar guardado? |
| Cómo se preparó la beta local | Product Hunt o comunidad técnica, cuando se autorice | ¿La prueba comunica una tarea clara y deja preguntas sobre privacidad? |

Publica de forma espaciada solo tras autorización y con las reglas de cada comunidad. La captación se prueba por comprensión, participación e instalación voluntaria. Las reproducciones sirven para evaluar contenido. La viralidad y el volumen de captación quedan abiertos.

## Potencial de compartir sin exponer recorridos

La postal general se centra en el mundo y usa territorios del pasaporte, con cámara fija. La opción de región comparte su contorno. El detalle e imagen de expedición requieren elección expresa, y exportar GPX/GeoJSON exige confirmar que contiene el recorrido. Examina la imagen antes de enviarla. Una huella de detalle puede identificar un domicilio aunque no muestre un marcador. Mantén en la demostración el texto discreto «Terra Uncovered · Postal de demostración», los créditos y el modo mundial por defecto. El código de la app no compone una marca fija sobre la postal. [Pruebas de postales y modos](FASE_17_DISENO_UI_UX.md)

El mapa de países es legible y de bajo detalle. En un país pequeño puede parecer vacío. Una comparación de región da más contraste. Un sello necesita contexto para que alguien externo entienda su significado. El resumen de viaje ofrece la historia más rica y el mayor riesgo de revelar hábitos. La comparación histórica ya se puede presentar mostrando dos estados en la demo. Los resúmenes anuales y montajes de sellos quedan como ideas si los participantes quieren compartirlos. Valora legibilidad en una publicación móvil, elección voluntaria y si alguien pide instalarla después de ver una postal. Mantén coordenadas, ubicación actual, marcadores y fotos fuera de las piezas públicas de prueba.
