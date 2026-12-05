# Beta privada de Terra Uncovered

## Antes de invitar

La primera ronda es personal, de **7 a 14 días**, con el APK independiente en un Android físico. Usa el teléfono como de costumbre. La beta externa de 15 a 30 participantes queda supeditada a que pasen los controles físicos de pérdida de progreso, captura y batería. iPhone se incorpora después de instalar una compilación firmada y repetir la ronda física en ese sistema. [Plan y umbrales](PLAN_VALIDACION_30_DIAS.md) · [Matriz de dispositivos](PRUEBAS_GPS_DISPOSITIVOS.md)

El APK **1.1.0 beta**, código Android **4**, utiliza la misma firma local de pruebas que la fase 31. Incorpora las mejoras del diario, la exportación de recorridos, los mapas sin conexión y las copias con clave recuperable tras pasar a modo manual. La distribución externa requiere una clave autorizada. Un cambio de firma se prepara con una copia cifrada verificada. [APK local](../dist/Terra-Uncovered-Android-1.1.0-beta.apk) · [Instalación y continuidad Android](INSTALAR_ANDROID.md)

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
. .\scripts\windows-env.ps1
.\scripts\build-android.ps1 -Target Apk -Beta -PreviousApk .\dist\Terra-Uncovered-Android-Fase31.apk
```

El destino del script es `dist/Terra-Uncovered-Android-1.1.0-beta.apk`. El icono del teléfono abre la app instalada. Para instalarla desde **Archivos**, puedes autorizar temporalmente la instalación desde esa aplicación. iOS tiene un perfil `ios-device` para distribución Ad Hoc en dispositivos registrados. La firma y la prueba en iPhone están pendientes. [iPhone desde Windows](INSTALAR_IPHONE_WINDOWS.md)

## Ronda personal

1. Guarda una copia cifrada si ya tienes progreso. Instala y comprueba el identificador de versión. Abre una vez en modo avión y después con conexión ordinaria.
2. Desde la bienvenida o **Ajustes → Privacidad y datos**, puedes activar **Diagnóstico de la beta**. Es una elección aparte del GPS. Si quieres que el embudo de bienvenida quede observado en un perfil nuevo, acéptalo antes de salir de esa pantalla. Si tenías datos, mantén tu instalación y anota que es una actualización.
3. Prueba un primer paseo al aire libre. Empieza en primer plano, permite ubicación precisa, bloquea durante un tramo y revisa después. Activa seguimiento automático solo si quieres ensayarlo. La app muestra cuándo el permiso de segundo plano es pertinente y permite continuar si eliges solo el mapa.
4. Incluye paseos repetidos y nuevos, reposo, un trayecto como pasajero, interiores, cortes de señal o red, regreso a la app, pausa y reinicio. Completa al menos una estancia en un lugar público elegible y revisa si la ficha acredita la visita. Comprueba que terreno y expediciones se mantienen al día siguiente. Un desbloqueo se prueba cuando haya una oportunidad razonable.
5. Si falta un recorrido, anota la duración aproximada, la actividad, el estado del teléfono y qué esperaba la persona. Evita adjuntar el trayecto. Repítelo en condiciones comparables para distinguir señal, restricción del fabricante y defecto de la app. Usa diagnósticos compartidos desde **Ver informe antes de compartir**. [Batería y GPS](PLAN_VALIDACION_30_DIAS.md#fiabilidad-y-consumo)
6. Al terminar, revisa integridad, incidencias y consumo. Si hay pérdidas reproducibles, consumo que impide usarla o un problema de privacidad, pospón la entrega externa y reproduce la corrección en el teléfono. [Clasificación y encuesta](ENCUESTAS_USUARIOS.md)

Registra un día por fila durante la ronda personal. Usa zonas aproximadas y deja coordenadas, rutas y claves fuera del registro compartido. Anota el porcentaje de batería antes y después y el tiempo aproximado de uso. La lectura del sistema depende también de las demás aplicaciones y de la señal.

| Día | Modelo y SO | Actividad y minutos | Bloqueo, red y perfil GPS | Batería antes/después | Esperado y observado | Incidencia reproducible |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

Ronda personal y beta externa pendientes de inicio. Reutiliza el plan de 30 días cuando se autorice incorporar participantes. [Estado técnico actual](FASE_32_COMPILACION_Y_PREPARACION_COMERCIAL.md)

## Incorporación de 15 a 30 personas

| Grupo orientativo | Reparto inicial | Condición de entrada |
| --- | ---: | --- |
| Caminantes habituales y exploradores urbanos | 6–10 | Algunos repiten ruta y otros varían el barrio. |
| Personas con pocos viajes y vida rutinaria | 3–6 | Incluye a quienes podrían rechazar ubicación permanente. |
| Viajeros frecuentes o con una escapada durante la prueba | 3–6 | Registra si ya usan otra app sin pedir su historial. |
| Aficionados a mapas o juegos y personas que viajan en vehículo | 3–8 | Al menos algunos venían escépticos y algunos ya usan un competidor. |

Los grupos se pueden solapar, aunque cada persona cuenta una sola vez. Mezcla modelos y versiones de SO en las plataformas verificadas. No reclutes solo amistades. Selecciona también a personas poco interesadas en juegos, a alguien que rechace el segundo plano y a usuarios de Fog of World o Polarsteps. La participación y la retirada son voluntarias. Prepara la lista de contactos únicamente cuando las invitaciones estén autorizadas.

**Texto para una invitación autorizada**

> Estamos probando Terra Uncovered, una app que convierte desplazamientos en un mapa personal. La prueba dura unos 30 días. Puedes usarla durante tus recorridos habituales, decidir qué permisos dar y retirarte cuando quieras. Al inicio y al final te pediremos comentarios breves. Puedes compartir un informe agregado si lo deseas. El informe excluye tus rutas y lugares privados. Antes de empezar recibirás instrucciones de instalación y un medio acordado para informar de problemas.

Cada participante recibe un código de estudio temporal, la versión y una guía de una página. La asignación de códigos y contactos se guarda aparte. El código nunca es el identificador de un dispositivo. La encuesta puede contestarse en un documento local o por el canal que la persona elija y autorice. Una persona puede probar la app, rechazar diagnósticos y dar opinión. [Encuestas y ficha voluntaria](ENCUESTAS_USUARIOS.md)

## Primeros cinco minutos

| Minuto | Tarea observable | Ayuda del facilitador |
| ---: | --- | --- |
| 0–1 | Abrir por el icono y explicar qué cree que hará la app. | Registrar si se abre con facilidad y anotar su explicación antes de mostrar la ficha de producto. |
| 1–2 | Identificar niebla y entrar al mapa. | Dejar que salte la bienvenida. Si quiere participar con métricas, mostrar la opción sin sugerir qué elegir. |
| 2–3 | Elegir iniciar una expedición o explorar el mapa sin permiso. | Registrar el motivo de la elección. La ubicación se pide en la acción contextual. |
| 3–4 | Obtener la primera huella en exterior y volver a verla. | Anotar si hubo señal o quedó pendiente. Evitar simular hallazgos ante la persona. |
| 4–5 | Consultar el territorio actual, un lugar y su condición. | Separar «encontró la ficha» de «pudo acreditar una visita». Preguntar qué cree que seguirá guardándose con la pantalla bloqueada. |

Si el primer recorrido exige más tiempo por señal o por el lugar de la prueba, registra el intervalo y retómalo sin ayuda. No fuerces el permiso permanente. El último paso de bienvenida destaca **Abrir el mapa** y mantiene el seguimiento automático como opción.

## Privacidad, soporte y cierre

La app guarda el progreso localmente y puede pedir teselas o paquetes a sus proveedores. La beta no necesita cuenta dentro de la app. El diagnóstico se activa con consentimiento propio, mantiene contadores locales y permite revisar el JSON, compartirlo o borrarlo. Para un problema de GPS pide el tipo de teléfono, versión, perfil, condición y duración aproximada. Elimina direcciones, coordenadas, planos privados y fotos antes de adjuntar una captura. Evita pedir una copia `.terra`, que contiene historial sensible. [Qué se guarda y cómo se borra](METRICAS_PRODUCTO.md) · [Servicios externos](SEGURIDAD-Y-PRIVACIDAD.md)

Conserva temporalmente los informes voluntarios en un directorio con acceso restringido fuera del repositorio. Usa las plantillas vacías para introducción manual y agrega por compilación. Acuerda el canal y el plazo antes de reclutar. Elimina respuestas individuales y la correspondencia con los códigos en un máximo previsto de 60 días tras el cierre, o antes si la persona retira su participación y todavía es posible identificar su registro. Conserva únicamente el análisis agregado. Documenta cada cambio de versión y los fallos sin exponer claves ni rutas.
