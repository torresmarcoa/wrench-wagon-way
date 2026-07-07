## Diagnóstico

El cambio previo solo tocó tokens de color. Como muchos componentes usan `bg-gradient-primary`, `shadow-card`, `rounded-full`, `bg-primary-soft`, etc., el resultado apenas se nota. Para lograr el salto visual de las referencias hay que reforzar los tokens **y** ajustar clases de estilo en unos pocos primitivos compartidos que se propagan a toda la app.

Sigo la regla: cero cambios de lógica, rutas, hooks, formularios, handlers o estructura de componentes. Solo `className`, tokens CSS y estilos.

## Referencia visual (imágenes adjuntas)

- Header azul eléctrico saturado, texto blanco, borde inferior redondeado suave.
- Cards blancas grandes con `rounded-3xl`, sombra suave y bordes casi invisibles.
- Chips pill (Eficiente, Profesional, Amable) con fondo gris muy claro y texto oscuro.
- CTA principal **verde brillante** grande (`SOLICITAR GRÚA`).
- Precio destacado con banda azul con degradado + texto blanco grande.
- Avatares circulares con anillo blanco + sombra.
- Iconos dentro de círculos suaves de color de marca.

## Cambios

### 1. `src/index.css` — tokens más marcados
- Subir saturación del `--primary` (azul eléctrico tipo `#1D5DFF`) y del `--primary-glow`.
- `--success` verde más vibrante (tipo `#22C55E`) para CTAs positivos.
- `--radius` de `1.25rem` → `1.5rem` (cards más redondeadas, look iOS).
- `--gradient-primary` y `--gradient-hero` más luminosos (azul → azul claro).
- `--shadow-card` y `--shadow-float` más suaves y difusas (menos gris, más celeste).
- Fondo base ligeramente más frío (`--background`).
- Añadir utilidad `.card-modern` (bg blanco, `rounded-3xl`, `shadow-card`, borde muy sutil) reutilizable sin renombrar nada.

### 2. `src/components/AppHeader.tsx` — solo `className`
- Cambiar el header de `bg-background/80` a `bg-gradient-primary text-primary-foreground` para adoptar el header azul de las referencias.
- Ajustar contraste de iconos/botones internos (texto blanco, ghost sobre azul).
- Mantener estructura, links, handlers y `SOS`/`Bell` exactamente igual.

### 3. `src/components/InfoPage.tsx` — solo `className`
- Header: `rounded-b-3xl`, padding vertical mayor, tipografía `text-[26px]` para h1.
- Cards internas: sustituir combinación `rounded-2xl … border-border/40` por `rounded-3xl shadow-card border-border/30` para look más premium.

### 4. `src/components/BottomNav.tsx` — solo `className`
- Barra flotante con sombra más marcada, indicador activo con pill azul suave detrás del icono (visual, no funcional).
- Iconos activos en `text-primary` fuerte, inactivos `text-muted-foreground`.

### 5. Botones (`src/components/ui/button.tsx` — solo variantes CSS)
- Ajustar la variante `default`: `rounded-full`, `h-12`, `font-semibold`, sombra `shadow-float`.
- Añadir/afinar variante `success` (verde brillante) usada por CTAs tipo "SOLICITAR". Si no existe, se añade sin cambiar consumidores; los que ya usan `variant="default"` seguirán siendo azules.
- Sin tocar comportamiento, `onClick`, ni props.

### 6. Inputs/Select (`src/components/ui/input.tsx`, `select.tsx`) — solo `className` base
- Alturas `h-12`, `rounded-2xl`, borde `border-border/60`, fondo `bg-card`, foco con anillo azul.

### 7. Badges/Chips (`src/components/ui/badge.tsx`) — solo variantes
- Pill grande, `rounded-full`, tipografía uppercase suave, variantes `soft-primary`, `soft-success`, `soft-warning` con fondos `*-soft`.

## Fuera de alcance

- No se toca `ClientHome.tsx`, wizards, mapa, ni ninguna página individual.
- No se cambia lógica, estado, hooks, rutas, permisos, validaciones, endpoints ni nombres.
- No se crean componentes nuevos (solo se ajustan estilos/variantes en los primitivos ya existentes).
- No se toca el tema oscuro más allá de mantener consistencia de tokens.

## Detalles técnicos

- Todos los cambios son en `className` (Tailwind) o variables CSS/`cva` variants.
- Los componentes que ya consumen semánticos (`bg-primary`, `text-success`, `shadow-card`, `rounded-2xl`) se benefician automáticamente al reforzar los tokens.
- Al terminar, verifico build + tipos y reviso `ClientHome`, `InfoPage` (ej. `ServiceCosts`) y `AppHeader` en preview para confirmar que la estética coincide con las referencias sin regresiones.
