## Botón para colapsar el panel de servicios

**Cambio único, solo UI, en `src/components/BottomSheet.tsx`:**

1. Añadir un botón chevron redondo (pequeño, ~28px) posicionado a la derecha del "grabber" en la zona del handle superior del sheet.
2. Comportamiento del botón:
   - Si `snap === "expanded"` o `"medium"` → icono ▼ (`ChevronDown`), al click llama `onSnapChange("collapsed")` (baja el panel totalmente).
   - Si `snap === "collapsed"` → icono ▲ (`ChevronUp`), al click llama `onSnapChange("medium")` (vuelve a mostrarlo).
   - `aria-label` dinámico: "Contraer panel" / "Expandir panel".
3. Marcar el botón con `data-bottom-sheet-drag-ignore` para que el gesto de arrastre no lo intercepte (esta clase ya está soportada en `isInteractiveTarget`).
4. Mantener el handle drag/teclado tal cual — no toco la lógica de gestos, snaps ni el mapa.

**Resultado:** el usuario ve un botón claro junto a la barrita para bajar el panel de un click con mouse (y también sirve para volver a subirlo desde `collapsed`).
