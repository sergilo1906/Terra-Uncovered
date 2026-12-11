# Tablero de Tareas y Coordinación Multiagente (TASKS.md)

Fuente operativa compartida para **Codex** (ejecución principal actual) y **Gemini** (revisión, diseño y verificación cruzada). Leer [AGENTS.md](../AGENTS.md) y [ROADMAP_V2.md](ROADMAP_V2.md) antes de iniciar trabajo.

---

## 1. Protocolo de coordinación entre agentes

1. **Propiedad exclusiva por archivo:** Antes de editar archivos en una fase, anotar aquí la rama y los directorios/archivos bloqueados por el agente activo. Dos agentes **no** modifican el mismo archivo simultáneamente.
2. **Regla de avance:** Cada fase espera su prompt explícito. No iniciar código de Fase 36 durante Fase 35.
3. **Verificación obligatoria al cerrar bloque:** `check-release.cjs`, `typecheck`, `lint`, `jest` + actualización de `KNOWN_ISSUES.md` / `DECISIONS.md` si aplica.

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

## 3. Cola preparada — Fase 36 (Pendiente de instrucción de inicio)

*Agente asignado por defecto: **Codex** (implementación) · **Gemini** (revisión cruzada de diseño/verificación cuando esté activo).*

| ID | Tarea de Fase 36 | Archivos previstos | Dependencias | Estado |
| --- | --- | --- | --- | --- |
| T36-01 | Desacoplar `locateForMap` de `recording` y añadir `getImmediateVisualPosition` | `src/location/tracking.ts`, `src/location/fixes.ts` | T35-03 | **Listo para Fase 36** |
| T36-02 | Activar watcher reactivo en primer plano sin duplicar con TaskManager | `src/location/captureService.ts`, `src/location/recordings.ts` | T36-01 | **Listo para Fase 36** |
| T36-03 | Separar caché visual (`<= 250 m`) de cola física (`<= 22 m`) y permitir primer fix estacionario seguro | `src/database/gpsInbox.ts`, `src/database/explorationRepository.ts` | T36-01 | **Listo para Fase 36** |
| T36-04 | Centrado inicial automático y visualización de precisión reducida en mapa | `src/maps/ExplorationMap.tsx`, `src/services/ExplorationProvider.tsx` | T36-01, T36-03 | **Listo para Fase 36** |
| T36-05 | Pruebas automatizadas de regresión GPS (iOS decimal, reposo, > 22 m, offline) | `tests/tracking.test.ts`, `tests/persistence.test.ts` | T36-01..T36-04 | **Listo para Fase 36** |
| T36-06 | Generar IPA en GitHub Actions (`ios-personal.yml`) y ejecutar protocolo iPhone físico | `.github/workflows/ios-personal.yml`, `QUALITY_GATES.md` | T36-05 | **Pendiente dispositivo físico** |
| T36-07 | Decisión basada en evidencia física: ¿cerrar con JS mejorado o activar Fase 36B (Swift)? | `docs/DECISIONS.md` (`ADR-003`) | T36-06 | **Bloqueado por T36-06** |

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
