# Métricas locales de producto y diagnóstico

## Flujo y consentimiento

En un APK con `-Beta` o EAS `preview`, **Diagnóstico de la beta** aparece en la primera pantalla de bienvenida y en **Ajustes → Privacidad y datos**. Se activa al confirmar la opción. El GPS y el diagnóstico tienen consentimientos distintos. Si la persona mira el atlas o usa la app sin aceptar el diagnóstico, no se crea el archivo de métricas. Para leer el informe se pulsa **Ver informe antes de compartir** y se revisa el JSON completo. **Compartir este informe** abre el selector del sistema con una copia del texto revisado. La app carece de destino automático.

**Desactivar y borrar diagnóstico** elimina el estudio y los contadores. El borrado general también borra los contadores y las copias temporales. Las copias ya entregadas a un tercero son responsabilidad del receptor y del canal autorizado. `terra-beta-metrics.db` está en SQLite privado, excluido del archivo de progreso `.terra`. La única fecha exacta que necesita ese almacén es el inicio del consentimiento para calcular intervalos de 24 horas. El JSON carece de fechas exactas, coordenadas, rutas, nombres de territorios, IDs de celdas, fotografías, marcadores, modelo concreto, identificadores y texto de excepciones. El perfil `production` y la simulación de desarrollo no registran eventos de beta.

El informe identifica versión visible y código de compilación. Si cambia la compilación, la escritura deja de añadir eventos al estudio previo. Se conservan sus totales y el informe marca ventanas de retención sin medición. Antes de actualizar, exporta voluntariamente el informe de la compilación anterior si se quiere comparar sus ventanas anteriores. Después se puede borrar y aceptar un nuevo estudio. Mantén un registro del día individual de incorporación cuando se cambia de versión.

## Embudo inicial

| Acontecimiento | Fuente y criterio | Interpretación |
| --- | --- | --- |
| Instalación | Confirmación voluntaria o observación de la sesión. | Una instalación puede quedarse sin abrir. |
| Primera apertura | Observación de prueba. El contador de la app arranca desde el consentimiento y registra el regreso desde segundo plano. | Para una actualización o un consentimiento tardío, es la primera apertura observada. |
| Onboarding | El usuario entra al mapa, incluso si omite la bienvenida. | Señala que salió de la bienvenida, aunque aún no tenga permiso de ubicación. |
| Ubicación durante el uso | La ruta de permisos verifica ubicación precisa disponible al comenzar una acción. | Un permiso previo puede contarse al confirmar su estado. |
| Seguimiento automático | Elección activada en el flujo real. | Se contrasta con estado del permiso, tarea y actividad. |
| Primera ubicación válida | Lote que produce al menos una muestra aceptada en una expedición tras confirmar SQLite. | Una recepción sin aceptación queda en el contador de ubicaciones recibidas. |
| Primera superficie | Una o más celdas nuevas insertadas por el motor. | La cámara y el permiso solos carecen de efecto. |
| Primer desplazamiento | Tramo no nulo que quedó conectado en una huella guardada. | Un punto aislado, ruido o un salto descartado se excluyen. |
| Primer lugar emblemático | Primera visita validada por el motor a un objetivo concreto que no es una ciudad de referencia. Se incluye una capital acreditada. | Una lista o una ficha abierta carece de efecto. |
| Primer desbloqueo | Premio persistido por el motor. | Puede resolverse al procesar evidencia pendiente o descargar un catálogo. |

El ensayo al aire libre determina si la primera huella aparece en cinco minutos o necesita otra oportunidad. La comprensión y el motivo de apertura son observaciones humanas. La app registra categorías de fallo en permisos, GPS apagado, captura, operaciones locales y mapa. Son señales para investigar, no un diagnóstico del fabricante. Registra el tiempo de arranque del teléfono con el protocolo de tiempo y anota el resultado de tarea operativa desde **Ajustes → Exploración → Diagnóstico GPS**. La beta evita añadir temporizadores o sensores para medirlo.

## Retención

El JSON incluye D1, D7, D14 y D30 y los días con movimiento válido. D0 son las primeras 24 h desde el consentimiento, D1 de 24 a 48 h, y así sucesivamente. D30 se cierra al cumplirse 31 días. Una ventana sin concluir o una compilación cambiada se exporta como `null`.

- **Activa** indica al menos una apertura en esa ventana.
- **Pasiva** indica movimiento válido de un lote GPS recibido con la app confirmada en segundo plano y ninguna apertura de la app ese día. Si el estado nativo era indeterminado el movimiento puede contar como válido en la combinada, pero queda fuera de esta pasiva conservadora.
- **Combinada** indica apertura o movimiento confirmado aunque no fuera posible clasificar el estado de pantalla. Se complementa con días de movimiento, testimonios concretos y las condiciones del teléfono.

Un lote se atribuye al intervalo de su última muestra aceptada. Las ubicaciones recibidas se cuentan en el momento de entrega. Una importación anterior o un permiso inerte no son por sí mismos actividad. El móvil carece de forma fiable de detectar que la app sigue instalada si no se recibe respuesta. Instalación, consentimiento GPS, tarea operativa, movimiento y satisfacción son cinco columnas independientes.

## Introducción voluntaria y análisis

1. Asigna un código temporal como `B-001`. Consérvalo separado de contactos. Transcribe únicamente los datos que la persona elija compartir y la compilación. Puede retirarse o borrar sus datos sin compartirlos.
2. Usa una copia privada de [cohorte.csv](../beta/plantillas/cohorte.csv). Para un archivo de informe disponible toma sus indicadores compatibles con los mismos intervalos. Sin informe, una respuesta puede aportar señales declaradas en la encuesta. Usa una columna o nota de origen y agrega ambos orígenes por separado. Deja celdas vacías cuando se desconozca el resultado.
3. Usa `node scripts/evaluar-beta.cjs ruta-privada/cohorte.csv` para mostrar observados, positivos, negativos y faltantes agrupados por compilación, plataforma y origen. Introduce `1` para sí, `0` para no y deja en blanco lo desconocido. Conserva la versión como texto y exporta el CSV con comas o punto y coma. La aplicación no abre ese archivo. El CSV se mantiene fuera de Git y el script no lo escribe.
4. Reporta `n/N` y faltantes. Incluir a quien desinstala con consentimiento de evaluación evita sesgo de supervivencia. Si de 15 personas 10 respondieron y hubo 6 éxitos, reporta 6/10 y cinco ausentes, además del intervalo simple 6/15 a 11/15 si los faltantes hubieran sido todos no o todos sí. Un D30 aún abierto no cuenta en el denominador de D30. [Criterios](PLAN_VALIDACION_30_DIAS.md)

Los campos de activación siguen el embudo de la tabla. `seguimiento_automatico` registra la primera activación voluntaria. Al cierre individual, `seguimiento_autorizado` indica si sigue permitido, `seguimiento_operativo` si la comprobación en Ajustes confirma que la tarea puede registrar y `movimiento_reciente` si hay un desplazamiento guardado durante los últimos siete días. Si el informe agregado no permite confirmar alguno de esos tres estados, déjalo en blanco o usa una observación consentida.

## Código y rendimiento

`src/services/betaMetrics.ts` usa una clave por día y métrica, una lista cerrada de eventos y una ventana de 31 días. Las transacciones GPS conservan el orden anterior. Después de guardar el lote, los contadores permitidos se acumulan en una base lateral y sus errores se aíslan del registro GPS. La app no usa sondeos nuevos ni añade un servicio. Las pruebas de SQLite cubren consentimiento, borrado, casos concurrentes, ventanas incompletas y separación de compilaciones. El coste real en reposo y con el GPS activo se mide en la ronda personal. [Código de persistencia](ARQUITECTURA.md) · [Prueba de energía](PRUEBAS_GPS_DISPOSITIVOS.md)
