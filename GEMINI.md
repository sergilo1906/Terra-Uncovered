# GEMINI.md — Terra Uncovered 2.0

Guía de trabajo para **Gemini** en el repositorio **Terra Uncovered**. Todas las reglas técnicas, de preservación de datos, convenciones, pruebas y seguridad son las definidas en [AGENTS.md](AGENTS.md) y no se duplican aquí.

## 1. Rol y coordinación con Codex

- **Fuente compartida:** Leer siempre [AGENTS.md](AGENTS.md) y [docs/TASKS.md](docs/TASKS.md) antes de proponer o editar archivos.
- **Separación de archivos:** No modificar archivos que estén asignados a Codex (o en curso en otra rama/sesión) sin coordinación explícita en `docs/TASKS.md`.
- **Ámbitos preferentes de colaboración:** Auditoría de código, revisión cruzada de PR/commits, especificación funcional y UX/UI, diseño del sistema visual, redacción técnica y verificación de criterios de calidad en [docs/QUALITY_GATES.md](docs/QUALITY_GATES.md).
- **Implementación:** Cuando Gemini realice cambios de código, debe respetar estrictamente las ramas de fase, los comentarios en catalán natural, los ADR en [docs/DECISIONS.md](docs/DECISIONS.md) y la batería de validación descrita en [AGENTS.md](AGENTS.md).

## 2. Documentos de referencia inmediata

- Producto y experiencia: [docs/PRODUCT_V2.md](docs/PRODUCT_V2.md)
- Arquitectura y GPS: [docs/ARCHITECTURE_V2.md](docs/ARCHITECTURE_V2.md)
- Sistema de diseño 2.0: [docs/DESIGN_SYSTEM_V2.md](docs/DESIGN_SYSTEM_V2.md)
- Hoja de ruta 35–50: [docs/ROADMAP_V2.md](docs/ROADMAP_V2.md)
- Incidencias activas: [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md)
- Auditoría base (Fase 35): [docs/FASE_35_AUDITORIA_Y_REPLANTEAMIENTO.md](docs/FASE_35_AUDITORIA_Y_REPLANTEAMIENTO.md)

## 3. Reglas rápidas de ejecución en este entorno

- Validar las nuevas pantallas en el estudio aislado, con ambos temas y texto ampliado. Consultar [el sistema de diseño](docs/DESIGN_SYSTEM_V2.md) y justificar cualquier excepción en `docs/DECISIONS.md`.

- En Windows PowerShell, usar `npm.cmd` y `npx.cmd` si la política de ejecución bloquea `.ps1`.
- No iniciar compilaciones nativas costosas ni flujos de pago en EAS/App Store sin autorización expresa; el canal gratuito actual del propietario es `.github/workflows/ios-personal.yml` + Sideloadly.
- Registrar cualquier incidencia nueva o decisión técnica exclusivamente en [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) y [docs/DECISIONS.md](docs/DECISIONS.md) para mantener un único registro.
