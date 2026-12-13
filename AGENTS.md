# Terra Uncovered 2.0

Codex es el único agente implementador. El prompt vigente define el alcance. [TASKS.md](docs/TASKS.md) indica dónde retomar y [ROADMAP_V2.md](docs/ROADMAP_V2.md) ordena los prompts.

## Desarrollo y uso del contexto

- Prioriza calidad comercial, experiencia de usuario, accesibilidad y coherencia visual. Implementa cambios incrementales y reutiliza rutas, pantallas y servicios existentes.
- Lee el estado de Git y solo los archivos y secciones relacionados con la tarea. Consulta informes históricos si aportan evidencia específica. Mantén breves el tablero operativo y la respuesta.
- Conserva las modificaciones ajenas y trabaja en una rama dedicada. Evita operaciones destructivas de Git, incluidas `reset --hard`, `clean -fd` y `push --force`. Publica código, compilaciones o artefactos únicamente por petición explícita.
- Si hay un bloqueo real, registra su causa y qué queda pendiente. Continúa con el trabajo que pueda verificarse de forma independiente. Espera la instrucción del propietario para iniciar el siguiente prompt.

## Código y continuidad de datos

- Usa nombres claros, comentarios nuevos en catalán natural e interfaz ES/EN. Respeta las capas del proyecto y la biblioteca visual. Mantén el estudio de diseño fuera del punto de entrada de producción.
- Conserva todo el progreso y las preferencias. Las migraciones SQLite son incrementales e idempotentes y se prueban sobre datos anteriores. Mantén las copias cifradas `.terra` de esquema v6 en adelante, las exportaciones GPX/GeoJSON, los 52 identificadores de logros y los diez rangos.
- Separa exploración física acreditada, desbloqueos, visitas y recuerdos históricos. Las simulaciones de desarrollo permanecen aisladas del progreso real. Las cifras, las evidencias GPS y las recompensas deben proceder de datos comprobables. Los cambios visuales respetan las métricas y el radio físico establecido.
- Conserva Android e iOS, el identificador `app.terrauncovered.mobile` y la compatibilidad con el equipo de firma existente. Mantén el [procedimiento gratuito de instalación personal](docs/INSTALAR_IPHONE_GRATIS.md), con `.github/workflows/ios-personal.yml` y Sideloadly. Las actualizaciones se prueban sin desinstalar ni borrar datos.
- Mantén el producto local y privado. Introduce dependencias o código nativo solo ante una necesidad concreta y registra la justificación en un ADR. Evita servicios de pago, cuentas obligatorias y seguimiento publicitario.

## Validación

- Usa los scripts de Windows del repositorio y ejecuta pruebas proporcionales al riesgo. Comprueba las rutas existentes cuando cambie la navegación, las migraciones cuando cambien los datos y la configuración de distribución cuando se toque código nativo.
- Ejecuta `node scripts/check-release.cjs`, `npm.cmd run typecheck`, `npm.cmd run lint` y `npm.cmd test -- --runInBand` en los cierres que lo soliciten. Reserva la compilación y validación física completas para los hitos del roadmap, salvo necesidad técnica justificada.
- Distingue implementación, validación automatizada, visual y física. Registra el entorno y los resultados observados. Una comprobación de código o de emulador cubre ese entorno.

## Documentos canónicos

| Documento | Contenido |
| --- | --- |
| [PRODUCT_V2.md](docs/PRODUCT_V2.md) | Visión y comportamiento del producto |
| [ARCHITECTURE_V2.md](docs/ARCHITECTURE_V2.md) | Arquitectura y contratos técnicos |
| [DESIGN_SYSTEM_V2.md](docs/DESIGN_SYSTEM_V2.md) | Identidad, componentes y UX/UI |
| [ROADMAP_V2.md](docs/ROADMAP_V2.md) | Secuencia e hitos |
| [QUALITY_GATES.md](docs/QUALITY_GATES.md) | Pruebas y criterios de aceptación |
| [TASKS.md](docs/TASKS.md) | Estado operativo y próximo prompt |
| [KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | Incidencias abiertas y evidencia |
| [DECISIONS.md](docs/DECISIONS.md) | Decisiones técnicas y de producto |
