## Plan: Botón flotante para colapsar el panel de servicios

### Objetivo
Agregar un botón visible **fuera del BottomSheet** que permita bajar totalmente el panel y ver únicamente el mapa.

### Ubicación propuesta
Un FAB (Floating Action Button) en la esquina inferior derecha del mapa, justo arriba del FAB de recenter existente. Esto mantiene el patrón de controles flotantes ya establecido en la app y no satura la barra superior.

### Comportamiento
- **Visible** cuando `sheetSnap` es `"medium"` o `"expanded"`.
- **Oculto** (con fade) cuando `sheetSnap` es `"collapsed"`.
- **Click**: ejecuta `setSheetSnap("collapsed")` con transición suave del BottomSheet.
- **Icono**: `ChevronDown` (flecha hacia abajo) para indicar "bajar panel".
- **Estilo**: circular, fondo `surface-float` (glass), borde sutil, con sombra `shadow-float`. Mismo tamaño que el FAB de recenter (h-11 w-11).
- **Label accesible**: "Contraer panel y ver mapa".

### Archivos a modificar
- **`src/pages/ClientHome.tsx`** — agregar el FAB flotante en la sección del mapa, condicional al snap state, y posicionarlo justo encima del FAB de recenter existente con un gap de 12px.

### Fuera de scope
- No se modifica `BottomSheet.tsx` (la lógica de snaps ya funciona).
- No se agrega botón para re-expandir desde collapsed (eso ya lo hace el chevron del handle o el gesto de arrastre).

### Criterio de aceptación
En viewport mobile/tablet portrait, al expandir el panel de servicios, aparece un botón circular en la esquina inferior derecha del mapa. Al clicarlo, el panel baja suavemente a collapsed y el mapa se ve a pantalla completa.