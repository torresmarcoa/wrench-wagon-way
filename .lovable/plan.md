# Rediseño del botón SOS — FAB lateral

## Objetivo
Sacar el SOS del centro de la bottom nav (donde rompe simetría y tapa el sheet) y moverlo a un FAB circular rojo flotante en la esquina inferior derecha, manteniendo urgencia visual sin estorbar.

## Cambios

### 1. `src/components/BottomNav.tsx`
- Reposicionar el botón SOS:
  - De `left-1/2 -translate-x-1/2 bottom-[3.05rem]` → `right-4 bottom-[5.25rem]` (encima del sheet colapsado y de la nav, pegado al borde derecho con safe-area).
  - Mantener tamaño 54px, color `bg-emergency`, ring de fondo y `shadow-emergency`.
  - Añadir `pb-[env(safe-area-inset-bottom)]` al offset para iOS.
  - Conservar `hideSOS` para ocultarlo cuando el sheet esté expandido.
  - Añadir micro-label opcional: pequeño texto "SOS" debajo del icono dentro del círculo (o solo icono, según se prefiera — por defecto solo icono para limpieza).
- Limpiar la nav:
  - Quitar el `grid-cols-3` con huecos artificiales (`ml-8` / `mr-8`).
  - Mantener `grid-cols-3` simétrico real con los 3 items (Inicio, Historial, Perfil) distribuidos uniformemente.
  - Reducir ancho horizontal del pill si queda demasiado largo (ajustar `inset-x-3` si es necesario para que respire).

### 2. Posibles ajustes colaterales
- `ClientHome.tsx`: revisar si los quick-action chips (Check-in, Soporte, Capas, recenter FAB) chocan con el nuevo FAB en la esquina derecha. Si hay solapamiento con el botón de recenter (que ya está a la derecha), reorganizar:
  - Opción A: recenter sube ligeramente y SOS queda debajo.
  - Opción B: SOS arriba a la derecha (encima del recenter), recenter debajo.
  - Decisión: SOS debajo del todo (más cerca del pulgar, más accesible en emergencia), recenter sube ~64px.
- Verificar z-index: SOS por encima de la nav (`z-50`) y del sheet colapsado.

### 3. Accesibilidad
- `aria-label="Emergencia SOS"` se mantiene.
- Tap target mínimo 54px ✓.
- Contraste rojo sobre el mapa: mantener ring blanco/background de 3px para legibilidad sobre cualquier tile.

## Detalles técnicos

```text
Antes:                          Después:
┌─────────────────────┐         ┌─────────────────────┐
│       [SOS]         │         │              [SOS]  │
│  ┌──────────────┐   │         │  ┌──────────────┐   │
│  │ 🏠   ⏱   👤 │   │         │  │ 🏠  ⏱  👤   │   │
│  └──────────────┘   │         │  └──────────────┘   │
└─────────────────────┘         └─────────────────────┘
   nav rota, SOS tapa             nav simétrica,
   contenido del sheet            SOS al alcance
                                  del pulgar derecho
```

## Fuera de alcance
- No tocar lógica de la ruta `/request/new?type=librador&priority=sos`.
- No cambiar paleta ni tokens.
- No rediseñar el sheet ni los quick actions más allá de evitar solapamiento con el FAB.
