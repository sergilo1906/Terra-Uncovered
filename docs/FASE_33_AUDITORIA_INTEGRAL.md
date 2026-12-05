# Fase 33 — Auditoría integral y salida a beta personal

## Evidencia de partida

- Rama main, referencia inicial `b037cd1e21240f0016e830aa46ab71981d8a1fc7`.
- El plan maestro contiene 100 bloques: 65 pendientes de documentar/verificar, 34 parciales y 1 aplazado (096). Estos estados describen la evidencia registrada, no el porcentaje de funcionalidades implementadas.
- Los informes locales de fases 22–32 no figuran en el árbol remoto inspeccionado. Se deben reconciliar con la copia de trabajo antes de cerrar bloques.
- Hay 18 archivos `*.test.ts` en tests. El informe de fase 21 registra 182 pruebas aprobadas entonces; no es un resultado de la versión actual.
- Configuración remota 1.0.2, Android 3 e iOS 3. La fase 32 incorpora la prevalidación de perfiles. No se ha generado un instalador nuevo en esta revisión.

## Correcciones remotas

- `src/database/unlocks.ts`: `territorialProgress` lee premio, presencia, distancias, visitas y zonas con `readSnapshot` sobre una conexión propia. No se anidan transacciones de escritura ni se alteran requisitos. Existe una prueba de concurrencia/rollback de readSnapshot en persistence.test.ts; ejecutar también unlockIntegration.test.ts y comprobar el comportamiento nativo.
- `src/maps/useFog.ts`: la revisión renderizada se actualiza al reutilizar una vista equivalente o después de componer correctamente su máscara, no antes de una espera cancelable. Verificar cancelaciones, recuperación tras error y animación de revelación. No se cambia el motor de evidencias.
- No se ejecutó Jest ni una compilación nativa desde el conector. No se afirma que estas correcciones hayan pasado pruebas en un dispositivo.

## Matriz de salida

| Prioridad | Bloques | Control obligatorio |
|---|---|---|
| P0 | 38–45, 49–55, 59, 67–70, 73–80, 85–90, 92 | No perder ni duplicar evidencias; comprobar colas, integridad, migraciones, restauración, separación de simulación y progreso real. |
| P0 | 11–18, 82, 98 | Inicio independiente, permisos voluntarios, navegación y actualización sin pérdida. |
| P1 | 21–37, 56–62, 63–72, 81–88 | Flujos completos, estados coherentes, niebla física y territorial, resultados obsoletos y offline. |
| P1 | 91–95, 97 | TypeScript, lint, Jest, compatibilidad Expo, mediciones reproducibles; verificar geometrías, consultas y cachés. |
| P2 | 1–10, 19–20, 99 | Calidad visual, accesibilidad y experiencia; hipótesis de producto pendientes de usuarios reales. |

Comprobar específicamente las máscaras de recompensa con cambios rápidos de cámara, fecha y geometría física; los requisitos de visitas pendientes durante inactividad; edición de objetivos imperiales; muestras con muchos tramos; y compatibilidad de claves/copias. Son verificaciones pendientes, no defectos confirmados en dispositivo.

## Decisión de salida

No marcar los 99 bloques en alcance como verificados sin evidencias. No exigir que todos los detalles estéticos queden perfectos antes de una beta personal. Resolver bloqueadores P0/P1 de conservación de datos, arranque y registro GPS antes de instalar. Mantener el bloque 096 aplazado y las protecciones existentes; no interpretar esta excepción como aprobación para publicación pública.

Después de fase 33, fase 34 = instalación personal en iPhone desde Windows (revisar firma, equipo, costes y permisos con documentación vigente; no iniciar servicios de pago sin autorización). Conservar identificador, continuidad de actualizaciones y copia recuperable. La importación histórica sigue aplazada. Preparar una ronda personal de 7–14 días con registro de incidencias reales; no inventar resultados.

Actualizar cada fila del plan maestro con evidencia exacta y estado real. La beta externa y la publicación no se autorizan por este informe.
