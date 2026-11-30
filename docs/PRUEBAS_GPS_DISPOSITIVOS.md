# Pruebas GPS con teléfonos

Utiliza un Android o un iPhone con una compilación nativa instalada. En Android, la actualización instala el APK firmado con la misma clave que la compilación local anterior. En iPhone, usa una build firmada y autorizada para el dispositivo. Antes de probar, exporta una copia cifrada si el teléfono contiene un progreso que quieres conservar. [Instalación en iOS](IOS.md) · [Copia y restauración](SEGURIDAD-Y-PRIVACIDAD.md)

## Primer recorrido

1. Abre Terra Uncovered. Elige **Autorizar exploración automática** en la bienvenida o activa el interruptor en **Ajustes → Ubicación**. Elige **Equilibrado**.
2. Concede ubicación precisa durante el uso. Lee la explicación antes de conceder el permiso de segundo plano. En iPhone revisa que la ubicación sea precisa y esté en **Siempre**. En Android revisa **Permitir siempre** para el segundo plano cuando aparezca.
3. Abre **Ver diagnóstico GPS**. Espera una posición en exterior. Comprueba la hora de la última muestra, la precisión y el estado de la tarea. El sistema puede tardar en obtener una primera posición.
4. Camina por un recorrido conocido durante 30 minutos, primero con la app abierta, luego con otra app visible y finalmente con la pantalla apagada. Al regresar, anota cuándo llegó la última muestra y revisa el terreno ganado, la expedición y la distancia. Un hueco en el mapa es compatible con una interrupción real del GPS.
5. Repite con modo avión en un sitio con cielo abierto. Comprueba que el diario sigue avanzando si el teléfono entrega posiciones. La cartografía de detalle puede quedar pendiente de conexión.

## Casos de comprobación

| Caso | Qué observar |
| --- | --- |
| Reposo de 30 min, seguido de salida | Se reduce la actividad de procesado y, si hubo muestras suficientes, el siguiente movimiento abre otra expedición |
| Finalizar una expedición automática y seguir caminando | Tras cerrar el diario queda la captura autorizada. El diagnóstico muestra el estado de espera y, al reanudar el movimiento, se guarda otra expedición |
| Viaje como pasajero, con pantalla bloqueada | Al volver a la app aparecen los tramos realmente registrados |
| Túnel o pérdida de señal | La ruta no une con una recta larga los puntos a ambos lados de la interrupción |
| Lugar emblemático verificable | Permanecer en su área el tiempo exigido puede confirmar la visita aunque no se abra la app |
| Permiso aproximado | La interfaz explica el bloqueo y el terreno permanece cubierto |
| Segundo plano denegado | La captura visible sigue disponible con permiso preciso durante el uso |
| Permiso revocado durante el recorrido | Cesa la entrega y el diagnóstico indica permisos o falta de confirmación |
| Pausa voluntaria | El sensor se detiene y reabrir no reanuda hasta pulsar **Reanudar** |
| Ahorro de energía | Compara la hora de última entrega y la cobertura con la prueba Equilibrado |
| Quitar la app de recientes en Android | Anota si el servicio continúa en ese modelo. Comprueba el estado al regresar |
| Forzar detención, cerrar manualmente en iOS o reiniciar | Comprueba que el historial previo permanece y registra cuándo se reanuda tras abrir la app |
| Avisos opcionales | Actívalos desde el diagnóstico, autoriza el permiso y confirma un descubrimiento nuevo. Comprueba el historial y si el sistema presenta el aviso |

En vehículos, las comprobaciones se hacen como pasajero o antes y después del desplazamiento. Registra por separado los resultados de distintos fabricantes y versiones. Repite junto a un recorrido conocido antes de atribuir un corte a la app.

## Consumo y comparación

Elige el mismo teléfono, recorrido y duración para cada ensayo. Prueba reposo y una caminata de una hora con la pantalla apagada en cada perfil. Haz una pasada de referencia con el seguimiento desactivado. Si es posible repite cada condición. Mantén similares el brillo, temperatura, señal, carga inicial y red. Evita comparar mediciones de marcas distintas como si fueran equivalentes.

| Campo | Dato que debes anotar |
| --- | --- |
| Dispositivo y sistema | Modelo, versión, estado de ahorro y restricciones del fabricante |
| Condiciones | Fecha, duración, recorrido, estado de pantalla, cobertura y perfil |
| Batería | Nivel inicial y final con seguimiento y en la referencia |
| Captura | Distancia registrada, última precisión, cantidad de muestras entregadas si la herramienta la muestra y cola pendiente |
| Rendimiento | CPU y memoria de la app si dispones de Android Studio o Xcode Instruments |
| Incidencias | Permisos, intervalos sin muestras, reinicios, errores o reinicios de servicio |

En Android se pueden usar las herramientas de perfilado de Android Studio y `adb shell dumpsys batterystats` en un dispositivo de laboratorio. En iOS, usa Instruments o las métricas de energía disponibles en Xcode. El nivel de batería del emulador no mide el consumo físico de la app. [Herramientas de diagnóstico de Android](https://developer.android.com/topic/performance/power/setup-battery-historian) · [Diagnóstico de energía de Apple](https://developer.apple.com/documentation/xcode/reducing-your-app-s-battery-use)

## Ensayo de batería y uso durante 24 horas

Usa el APK de fase 19 o un IPA `preview` autorizado. Elige un teléfono y registra modelo, versión del sistema, número de compilación y estado de ahorro. Mantén las condiciones de carga, temperatura, brillo, modo de red y aplicaciones de fondo todo lo comparables que puedas. Mantén el teléfono desconectado del cargador durante cada intervalo. Marca los ensayos que hayan tenido condiciones distintas.

1. Usa dos ventanas iguales de reposo con pantalla apagada. En la primera, pausa Terra Uncovered. En la segunda, activa la captura con el mismo perfil que vas a usar habitualmente. Conviene medir varias horas para superar la resolución del porcentaje de batería.
2. Repite un recorrido al aire libre con Equilibrado, Alta precisión y Ahorro. Utiliza la misma duración y, cuando sea posible, el mismo tramo. Haz otra pasada como pasajero en vehículo o tren. Para el caso de pantalla bloqueada, mide un mínimo de 30 minutos de movimiento con el teléfono en el bolsillo.
3. Para el uso de 24 horas, anota un estado inicial de Progreso y Diagnóstico GPS. Lleva el teléfono durante un día habitual. Incluye reposo, caminar, otra app en primer plano, pantalla bloqueada y un tramo con red desactivada en un lugar seguro. Señala la hora de los cambios. Al final, registra el estado final antes de cambiar los permisos o recargar.
4. Separa las pruebas de quitar la app de recientes, cierre forzado y reinicio. En cada caso, comprueba el progreso anterior, si se reciben posiciones durante la interrupción y cuándo se recupera al abrir. Tras un cierre forzado, el sistema puede exigir abrir manualmente la app.
5. Para probar un desbloqueo, recorre a pie una región con catálogo disponible. Cumple la distancia nueva o el tiempo de permanencia que indique su ficha, abre el pasaporte y vuelve a abrir la app. Conserva solo el identificador público de la zona, el método acreditado y la hora aproximada. Las coordenadas y el archivo `.terra` siguen bajo control de la persona.

| Campo de cada ensayo | Registro |
| --- | --- |
| Entorno | Modelo, sistema, perfil, duración, porcentaje inicial y final, red, pantalla y energía |
| Recorrido | Distancia total y nueva, superficie, viajes abiertos y cerrados, visitas y desbloqueos |
| GPS | Última ubicación recibida y procesada, precisión, muestras disponibles en la herramienta, pendientes y tiempo de recuperación |
| Servicio | Notificación de captura, aviso de descubrimiento si está habilitado y estado al volver |
| Recursos | CPU y memoria si el dispositivo permite medir. Usa ventanas equivalentes para comparar y apunta la sobrecarga de medición |

Haz las pruebas de escritorio y físicas por separado. Para compartir incidencias con la beta basta con el modelo, compilación, estado y pasos para reproducir. Revisa las capturas para que oculten posiciones, rutas e información personal.
