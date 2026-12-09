# Sistema de Diseño 2.0 — Terra Uncovered (Fase 37)

## 1. Dirección gráfica e identidad visual

**Concepto:** *Atlas cartográfico clásico unido a una interfaz móvil contemporánea, cálida y serena.*

- **Regla de oro:** El estilo antiguo (papel pergamino, texturas sutiles, serif editorial, sellos de tinta y grabado) se reserva a la **cartografía, ilustraciones, pasaporte, sellos y recuerdos**. Los **controles funcionales** (botones, formularios, selectores, barras de navegación, láminas inferiores, mensajes de estado) deben ser **modernos, limpios, táctiles y sin pesadez administrativa**.
- **Logotipo y firma:** Evolucionar la brújula actual (`compass.png`) hacia un emblema vectorial nítido (estrella cartográfica de 4/8 puntas inscrita en aro fino) emparejado con el wordmark en serif editorial (`Terra Uncovered`), con variantes para fondo oscuro, papel claro y monocromo adaptativo.

---

## 2. Paleta 2.0 evaluada (Contraste WCAG 2.2 verificado)

Se evaluaron matemáticamente los 8 colores base propuestos mediante luminancia relativa WCAG 2.2:

| Token base | Hex | Rol principal | Contraste verificado | Dictamen técnico |
| --- | --- | --- | --- | --- |
| **Carbón** | `#211C17` | Fondo base oscuro, cabecera cartográfica, texto principal sobre papel. | `15,27:1` vs Marfil; `13,15:1` vs Pergamino | **Aprobado (AAA).** Sustituye a `#241E18` con negro más profundo y limpio. |
| **Cuero** | `#342B22` | Superficies elevadas oscuras, portada de pasaporte, tarjetas oscuras. | `10,79:1` vs Pergamino | **Aprobado (AAA).** Se conserva. |
| **Pergamino** | `#EDE2CB` | Superficie editorial cálida (portadas, fichas, atlas). | `13,15:1` vs Carbón | **Aprobado (AAA).** Más luminoso que el antiguo `#E8D7B3`. |
| **Marfil** | `#F8F3E9` | Superficie limpia de tarjetas funcionales y lectura prolongada, texto sobre oscuro. | `15,27:1` vs Carbón; `6,22:1` vs Terracota | **Aprobado (AAA).** Mejora enorme de frescura frente a tarjetas beige pesadas. |
| **Oro antiguo** | `#B89A61` | Acentos nobles, bordes activos sobre oscuro, sellos de logro, brújula. | `6,30:1` vs Carbón; `5,17:1` vs Cuero | **Aprobado (AA).** Prohibido como texto fino sobre Marfil/Pergamino; usar sobre oscuro o como borde/emblema. |
| **Terracota** | `#963F32` | Acción principal (CTA), pin GPS, ruta destacada, peligro controlado. | `6,22:1` vs Marfil; `5,35:1` vs Pergamino | **Aprobado (AA).** Acepta texto Marfil `#F8F3E9` dentro del botón (`6,22:1`). |
| **Oliva** | `#66765C` | Vegetación cartográfica, barras/estados gráficos grandes, fondo de insignia natural. | `4,40:1` vs Marfil; `3,79:1` vs Pergamino | **Restringido (ADR-006):** Falla `4,5:1` para texto pequeño sobre claro. Usar solo en gráficos/mapa (≥ 3:1). Para texto/iconos positivos sobre Marfil/Pergamino usar derivado **`oliveInk` `#455C43` (`6,63:1`)**. |
| **Océano** | `#78939B` | Relleno cartográfico de océanos/agua y texto/iconos informativos sobre Carbón (`5,18:1`). | `5,18:1` vs Carbón; **`2,95:1` vs Marfil** | **Restringido (ADR-006):** Prohibido sobre claro (no alcanza ni `3:1`). Para texto/iconos de agua sobre papel usar derivado **`oceanInk` `#365B60` (`> 6,5:1`)**. |

### Modos claro y oscuro
- **Modo editorial dual coherente:** El **Mapa** y las cabeceras de inmersión (Bienvenida, Pasaporte) utilizan **Carbón `#211C17` / Cuero `#342B22`** para enmarcar la cartografía y las fotografías. Las vistas de lectura/diario/perfil evolucionarán en Fase 37 hacia un equilibrio más luminoso sobre **Marfil `#F8F3E9` y Pergamino `#EDE2CB`** (modo claro limpio) y **Carbón `#211C17` / Cuero `#342B22`** (modo oscuro nativo respetando `Appearance` del sistema iOS/Android).

---

## 3. Tipografía, iconografía, espaciados y texturas

### Tipografía dual (Editorial + Funcional)
- **Editorial (Títulos de capítulo, nombres de lugares/viajes, portada de pasaporte, cifras hero):** Serif clásica (`Georgia` en iOS, `serif` / fuente editorial en Android) con números tabulares (`tabular-nums`) para áreas y distancias, con `letterSpacing` contenido (`-0.4` a `-0.6`).
- **Funcional (Controles, etiquetas, formularios, filtros, notas largas, metadatos):** Tipografía sans-serif nativa del sistema (`SF Pro` en iOS, `Roboto` en Android) para máxima legibilidad y modernidad en controles, evitando la rigidez actual de mezclar serif en cifras pequeñas de tablas.
- **Escalado dinámico:** Respetar `fontScale` hasta `200 %` sin truncar acciones ni solapar valores (`maxFontSizeMultiplier` acotado solo en micro-indicadores de HUD cartográfico como la escala).

### Iconografía
- Sustituir el exceso de iconos cuadrados repetidos en listas administrativas por un **set unificado de trazo fino redondeado (1.75 px)** en controles modernos, reservando los **emblemas cartográficos rellenos/grabados** para sellos de pasaporte, categorías de monumentos y marcadores del mapa.

### Espaciados, bordes, sombras y texturas
- **Escala espacial:** Base `4 dp` (`4, 8, 12, 16, 20, 24, 32`). Margen lateral cómodo (`20 dp`), aire generoso entre bloques (`24 dp`) para eliminar la saturación visual observada en `14-progreso.png` y `21-ajustes.png`.
- **Bordes y radios:** `8 dp` en chips/campos, `14 dp` en tarjetas, `20–24 dp` en láminas inferiores (*bottom sheets*) con tirador (*grabber*) nativo. Evitar bordes duros de 1 px alrededor de cada fila de lista; usar separación limpia por espaciado o divisor `hairline` al 12 % de opacidad.
- **Sombras:** Sutiles y difusas sobre el mapa (estilo iOS/Apple Maps) para que el HUD flote con ligereza sobre la cartografía.
- **Texturas:** Grano de papel (`atlas-print-grain.png`) limitado exclusivamente a la base del mapa, portadas de pasaporte, sellos y postales exportadas — nunca detrás de formularios ni listas largas.

---

## 4. Componentes, estados y movimiento

| Componente | Especificación 2.0 (reemplaza aspecto beta actual) |
| --- | --- |
| **Botones (`Action`)** | Primario pill/redondeado en Terracota `#963F32`, secundario ligero sin borde recargado, fantasma/enlace para acciones terciarias; estado de carga (`ActivityIndicator`) integrado sin cambiar de ancho; área táctil mínima `48 × 48 dp` (`44 × 44 pt` en iOS). |
| **Tarjetas de Recuerdo / Destino** | Protagonismo fotográfico o cartográfico (relación `16:10` o `4:3`), máximo 2–3 datos esenciales visibles (título, lugar, fecha/distancia), evitando rejillas de ceros. |
| **Láminas inferiores (Bottom Sheets)** | Gestos fluidos de arrastre (colapsado / medio / expandido) con esquina redondeada `22 dp`, tirador superior y área segura inferior respetada en iPhone con barra Home. |
| **Filtros y selectores** | Sustituir bloques de botones cuadrados multi-línea (`Day / Week / Month / Year`) por **segmented controls** horizontales limpios o chips desplazables de una sola fila. |
| **Estados (Vacío / Carga / Error)** | Vacíos ilustrados con 1 invitación clara (ej. *«Tu primer recuerdo te espera fuera»*); carga mediante esqueletos suaves en listas y tarjetas; errores con mensaje humano y 1 botón de recuperación directa. |
| **Animaciones y movimiento reducido** | Transiciones fluidas (`200–320 ms`, curvas `cubic-bezier` suaves), apertura de niebla orgánica, énfasis sutil de sello. Con `prefers-reduced-motion` o preferencia local activa, se sustituyen escalados/desplazamientos por cambios inmediatos o fundido mínimo. |
| **Háptica e integración nativa** | En iOS (`UIImpactFeedbackGenerator` / `UINotificationFeedbackGenerator` vía `expo-haptics`), pulsos suaves solo al descubrir un lugar importante, sellar pasaporte o completar captura; nunca en bucle ni mientras se conduce. Integración con barras translúcidas/Safe Areas nativas de iOS y Android Edge-to-Edge. |

---

## 5. Preparación para Fase 37

La Fase 37 ejecutará este sistema construyendo:
1. Nuevo fichero de tokens semánticos `src/design/tokens.ts` (claro/oscuro + contraste verificado en Jest).
2. Librería de componentes UI 2.0 en `src/components/v2/` (sin romper aún las pantallas antiguas hasta Fase 40, permitiendo transición gradual sin regresiones).
3. Galería/playground interno (solo `__DEV__`) o snapshots de componentes para validar claro, oscuro, texto 200 % y accesibilidad VoiceOver/TalkBack antes de rediseñar las pantallas en Fases 38–47.
