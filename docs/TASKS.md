# Tablero de Tareas y Coordinación Multiagente (TASKS.md)

Fuente operativa compartida para **Codex** (ejecución principal actual) y **Gemini** (revisión, diseño y verificación cruzada). Leer [AGENTS.md](../AGENTS.md) y [ROADMAP_V2.md](ROADMAP_V2.md) antes de iniciar trabajo.

---

## 1. Protocolo de coordinación entre agentes

1. **Propiedad exclusiva por archivo:** Antes de editar archivos en una fase, anotar aquí la rama y los directorios/archivos bloqueados por el agente activo. Dos agentes **no** modifican el mismo archivo simultáneamente.
2. **Regla de avance:** Cada fase espera su prompt explícito. No iniciar código de Fase 36 durante Fase 35.
3. **Verificación obligatoria al cerrar bloque:** `check-release.cjs`, `typecheck`, `lint`, `jest` + actualización de `KNOWN_ISSUES.md` / `DECISIONS.md` si aplica.

Codex implementa la fase 36 en `fase36/gps-y-exploracion-automatica`. Durante esta fase edita captura GPS, persistencia de evidencias, presentación de ubicación, textos GPS, sus pruebas y documentación V2. La carpeta de trabajo de la fase 37 conserva su diseño independiente.

---

## 2. Estado actual — Fase 35 (Cerrada / Lista para Fase 36)

| ID | Tarea | Responsable | Estado | Artefacto / Evidencia |
| --- | --- | --- | --- | --- |
| T35-01 | Sincronización Git con `origin/main` preservando v1.1.1 y datos | Auditor | **Hecho** | Rama `fase35/auditoria-y-replanteamiento` |
| T35-02 | Batería base (`check-release`, `typecheck`, `lint`, `jest`) | Auditor | **Hecho** | 0 errores; 23 suites (299 passed, 2 skipped) |
| T35-03 | Auditoría prioritaria GPS (`ISS-001`..`ISS-008`) y plan Fase 36 | Auditor | **Hecho** | `ARCHITECTURE_V2.md` §2, `KNOWN_ISSUES.md` |
| T35-04 | Especificación Producto V2, Navegación 5 pestañas y Recuerdos | Auditor | **Hecho** | `PRODUCT_V2.md` |
| T35-05 | Sistema de Diseño 2.0 y cálculo de contrastes WCAG | Auditor | **Hecho** | `DESIGN_SYSTEM_V2.md`, `DECISIONS.md` |
| T35-06 | Inventario real A–F, Auditoría UX/UI y Hoja de Ruta 35–50 | Auditor | **Hecho** | `FASE_35_AUDITORIA_Y_REPLANTEAMIENTO.md`, `ROADMAP_V2.md` |
| T35-07 | Criterios de calidad (100 pts) y protocolo físico iPhone | Auditor | **Hecho** | `QUALITY_GATES.md` |
| T35-08 | Gobernanza multiagente (`AGENTS.md`, `GEMINI.md`) | Auditor | **Hecho** | `AGENTS.md`, `GEMINI.md` |

---

## 3. Fase 36 — Implementación local y validación física pendiente

| ID | Entrega | Estado |
| --- | --- | --- |
| T36-01 | Ubicación visual independiente, caché reciente, permisos y cámara | Implementado con pruebas de la lectura; transición nativa pendiente |
| T36-02 | Captura física única, cadencia adaptativa y recuperación | Implementado con pruebas simuladas del controlador |
| T36-03 | Visitas sin viaje, primera huella en reposo y pausa independiente | Migración v15 y regresiones SQLite |
| T36-04 | Diagnóstico GPS y activación desde el mapa | Implementado en español e inglés |
| T36-05 | Verificación de código, casos de GPS y configuración nativa | [Resultados de la fase 36](FASE_36_GPS_Y_EXPLORACION_AUTOMATICA.md#verificación) |
| T36-06 | IPA agrupado, actualización firmada y protocolo iPhone | Pendiente por dispositivo y compilación agrupada |
| T36-07 | Evaluar Swift con evidencia física y comprobar Android | Decisión posterior a T36-06. Prueba Android en dispositivo pendiente. |

La rama de fase 36 queda preparada para integrarse cuando corresponda. La fase 37 conserva el trabajo de diseño en su propia rama y se ejecuta con su instrucción independiente.

---

## 4. Épicas futuras en cola (Fases 37–50)

Ver alcance, dependencias y criterios de aceptación completos en [ROADMAP_V2.md](ROADMAP_V2.md):
- **F37:** Sistema de Diseño 2.0 (`src/design/`, `src/components/v2/`).
- **F38:** Rediseño cartográfico 4 escalas + niebla orgánica (`src/maps/`).
- **F39:** Onboarding breve + novedades al regresar (`unseen_discoveries`).
- **F40:** Navegación 5 pestañas (`MAPA`, `EXPLORAR`, `RECUERDOS`, `PASAPORTE`, `PERFIL`).
- **F41–F42:** Importación histórica (Fotos EXIF, Google Timeline, GPX, GeoJSON).
- **F43:** Recuerdos, cámara, sugerencias fotográficas y álbum de vida.
- **F44–F47:** Pasaporte, Explorar, Historial temporal y Perfil.
- **F48–F50:** Acabado premium, optimización batería/FPS y auditoría comercial final.

## Fase 37 en curso

Codex trabaja en fase37/sistema-de-diseno-y-prototipos sobre tokens, componentes, recursos de marca, estudio aislado, pruebas y documentación.

La biblioteca y el estudio de la fase 37 están en su rama local. La fase 38 se prepara sobre estas piezas y el commit local de GPS de la fase 36. La validación física queda registrada en los protocolos correspondientes.

## Fase 38 integrada

Codex integró las fases 36 y 37 en `fase38/rediseno-cartografico`. La composición del atlas, la niebla y los controles quedan en esta rama. El informe centraliza las evidencias del mapa, el trabajo pendiente en dispositivos y el protocolo de conservación. [Fase 38](FASE_38_REDISENO_CARTOGRAFICO.md)

La fase 39 espera su instrucción independiente. El mapa ofrece un consumidor opcional de hitos visuales.
