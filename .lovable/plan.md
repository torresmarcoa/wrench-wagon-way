# Auditoría de producto LIBRA — UX, arquitectura y roadmap

## 1. Diagnóstico general

LIBRA tiene los bloques correctos (mapa, sheet, geolocalización, flujos cliente/proveedor, auth, realtime), pero todavía se siente **prototipo en lugar de producto**. Tres causas raíz lo explican:

1. **Acoplamiento excesivo en `LiveMap.tsx` (979 líneas)** — mezcla mapa, geolocalización, permisos, watchdog, retries, marker, ripple, debug, accuracy circle, reverse geocode, eventos, estilos. Cualquier bug se siente sistémico.
2. **Estado distribuido y duplicado en `ClientHome.tsx` (484 líneas)** — sheet, request activa, realtime, layout, posición de mapa, todo en un componente. Re-renders propagan a toda la pantalla.
3. **Falta de capa "estado de sesión" del usuario** — no hay máquina de estados única para el viaje (idle → searching → matched → enroute → arrived → in_progress → completed). El sheet, el CTA, el header y el mapa la reinventan cada uno por su lado.

## 2. Hallazgos por área

### 2.1 Map-first
- El mapa **no es la capa primaria percibida**: el sheet ocupa 40% del alto colapsado y un grid de servicios + greeting + CTA compiten con él en altura.
- Sin **bottom-fade/scrim** sobre el mapa, los marcadores chocan contra el sheet sin transición visual.
- No hay un **botón flotante "recenter"** persistente con estado (`following` vs `free`).
- El usuario pierde contexto espacial cuando el sheet se expande porque tapa al user-marker en vez de desplazar la cámara.

### 2.2 Discoverability
- El handle del sheet es un guión de 36px sin affordance de "deslízame". Falta micro-label ("Servicios") o haptic-like pulse al primer load.
- Los **chips de servicio** no comunican que abren un detalle vs. crean una request directa.
- "SOS" no tiene confirmación visual de qué pasa al tocarlo (modal vs. llamada vs. request).
- El **search bar** y el **logo** compiten por el mismo eje vertical.

### 2.3 GPS y permisos
- Hay 5 estados (`prompt | granted | denied | unknown` + `geoError` + `locating` + `watchActive` + `loadState`) que se renderean independientes. El usuario ve banners encadenados en iOS.
- El watchdog de 8s + 3 retries puede mostrar "GPS no disponible" mientras realmente está cargando tiles. La causa raíz se confunde.
- No hay **fallback "ubicación manual en el mapa"** explícito cuando el permiso está denegado.

### 2.4 Bottom sheet
- Tres snap points implícitos pero solo dos visibles → la transición intermedia se siente "atascada".
- No persiste la posición entre navegaciones (volver de `/servicio/:id` la resetea).
- El gesto compite con el scroll interno del panel (no hay `overscroll-behavior: contain` consistente).
- En iOS, el sheet a 40% deja **menos de 60% de mapa** porque la safe-area inferior + bottom-nav consumen ~110 px.

### 2.5 Jerarquía visual
- Greeting + CTA + grid + recientes + sheet dragger = **5 superficies blancas apiladas**. Sin sombras diferenciadas se leen como ruido.
- El primary blue se usa en logo, CTA, marker, accuracy circle, badges y header simultáneamente → se pierde como acento.
- Falta una **escala tipográfica clara** (display / title / body / micro). Hoy todo vive entre `text-sm` y `text-xl`.

### 2.6 Mobile / one-hand
- Acciones primarias (CTA, SOS, perfil) están repartidas en top-right, top-left, mitad y bottom-nav. Pulgar derecho no alcanza la mitad superior.
- Tap targets en el header (28×28) están bajo los 44px de HIG.
- El bottom-nav y el sheet se solapan visualmente en alturas <700 px.

### 2.7 State management
- `ClientHome` hace `loadActive` + `subscribe` + `centerRef` + `sheetState` con `useState` y refs. Un cambio realtime fuerza re-render de mapa, search, sheet y CTA.
- Sin `react-query` o equivalente: cada página vuelve a hacer `select()` propio (perfil, vehículos, historial, request).
- No hay **optimistic updates** ni rollback en `cancelRequest`.

### 2.8 Branding
- Logo PNG transparente quedó bien pero **se usa solo en home**. Auth, Provider, History, splash, 404 todavía no lo muestran.
- `--primary` (azul) no respeta el azul del logo (`#1a3a8a` aproximado vs. el azul brillante actual). Hay dos azules conviviendo.
- Sin **tipografía de marca** (hoy es system Inter por defecto).
- No hay favicon/apple-touch-icon generados desde el logo nuevo.

### 2.9 Performance / estabilidad
- LiveMap reinicia el mapa completo en `attempt++` → flash blanco al reconectar.
- `BottomNav` y `LiveMap` no están memoizados; cada `setState` en home los re-renderiza.
- El reverse-geocode dispara en cada fix significativo sin debounce en algunos paths.
- Routes usan `React.lazy` pero **no hay prefetch** del mapa al pasar por auth → primer Home siente lag.

### 2.10 Trust en emergencia
- No hay **"plan B" visible**: si GPS falla o no hay proveedores, el usuario no ve un teléfono fijo de emergencia.
- No hay **ETA estimada** ni **price-range** antes de confirmar un servicio.
- El estado "buscando proveedor" no comunica progreso (cuántos contactados, tiempo restante).
- Falta confirmación post-acción: cuando se crea la request no hay un screen dedicado, solo cambia el sheet.

## 3. Roadmap por fases

### Fase 1 — Estabilidad y confianza (crítico)
**Objetivo:** que nada parezca roto en una emergencia real.
1. Refactor `LiveMap` en `LiveMap/` + hooks (`useGeolocation`, `useReverseGeocode`, `useMapboxStyle`, `useMapResize`). API pública intacta.
2. Máquina de estados única `useActiveRequest()` con XState-lite (reducer) que el sheet, CTA, header y mapa consumen.
3. Unificar banners GPS en **un solo componente jerárquico** con prioridad: insecure > unsupported > denied > timeout > unavailable. Nunca dos a la vez.
4. Fallback **"colocar pin manual"** cuando el permiso está denegado.
5. Botón **"Llamar a soporte 24/7"** persistente en cualquier estado de error.
6. Memoizar `BottomNav`, `LiveMap`, `MapSearch` y partir `ClientHome` en `<HomeShell>`, `<HomeSheet>`, `<HomeHeader>`.

### Fase 2 — UX map-first
**Objetivo:** que el mapa se sienta el héroe y el sheet su acompañante.
1. Reducir sheet colapsado a **30%** + scrim degradado encima del mapa.
2. **Snap points explícitos**: peek (15%) / mid (45%) / full (90%) con haptic-like spring + indicator de posición.
3. **Recenter FAB** flotante con dos estados (`following`/`free`) y badge de precisión GPS.
4. Cuando se expande el sheet, **desplazar la cámara** (no taparla) para mantener al user-marker visible.
5. **Discoverability**: pulse + micro-label "Desliza para ver servicios" en el primer uso (one-shot).
6. Auto-collapse del sheet al interactuar con el mapa.

### Fase 3 — Polish premium y branding
**Objetivo:** sentirse como Uber/Apple Maps, no como un MVP.
1. Sistema tipográfico (display / title / body / caption / micro) + tokens en `index.css`.
2. Realinear `--primary` con el azul del logo (`hsl(225 65% 32%)`) y derivar `--primary-glow`. Auditar dónde se usa.
3. Splash screen con logo + fade animado (PWA + ruta `/`).
4. Logo en Auth, ProviderDashboard, History header y 404.
5. Favicon + apple-touch-icon + iconos PWA regenerados desde el PNG transparente.
6. Empty states y skeletons consistentes (un solo `<Skeleton>` con tono de marca).
7. Microinteracciones: marker entry, sheet snap spring, CTA press scale, success check.

### Fase 4 — Producción y escala
**Objetivo:** que aguante usuarios reales.
1. **React Query** (o SWR) en perfil, vehículos, historial, request — cache + background refresh + optimistic.
2. **Realtime centralizado** en un `RealtimeProvider` que multiplexa canales (hoy hay riesgo de leak por canal por componente).
3. **Telemetría mínima** (eventos: request_created, gps_denied, sheet_expanded, sos_pressed) para iterar con datos.
4. **Tests E2E adicionales**: cancelación, reconexión realtime, denegación de GPS, timeout de proveedor.
5. **A11y pass**: focus rings, roles ARIA del sheet, contraste AA en banners y CTA.
6. Lighthouse mobile ≥90 (LCP, CLS, TTI). Prefetch del bundle del mapa desde `Auth`.
7. **Política de errores**: Sentry-like con boundary por sección, no global, para que un error en sheet no tumbe el mapa.

## 4. Priorización (ROI / esfuerzo)

| Acción | Impacto | Esfuerzo | Fase |
|---|---|---|---|
| Refactor LiveMap | Alto | Alto | 1 |
| Máquina de estados de request | Alto | Medio | 1 |
| Unificar banners GPS + fallback manual | Alto | Bajo | 1 |
| Snap points + recenter FAB | Alto | Medio | 2 |
| Mover cámara al expandir sheet | Medio | Bajo | 2 |
| Sistema tipográfico + alineación de azul | Medio | Bajo | 3 |
| Splash + logo en todas las pantallas | Medio | Bajo | 3 |
| React Query global | Alto | Medio | 4 |
| Realtime centralizado | Medio | Medio | 4 |
| Telemetría + Lighthouse | Medio | Medio | 4 |

## 5. Detalles técnicos clave (para implementación posterior)

- **Estructura objetivo de `LiveMap/`**: `index.tsx` (orquestador <250 LOC), `MapContainer`, `UserMarker`, `AccuracyCircle`, `GeoErrorBanner`, `IOSRetrySheet`, `RecenterFab` + hooks `useGeolocation`, `useReverseGeocode`, `useMapboxStyle`, `useMapResize`, `useNetworkRecovery`.
- **`useActiveRequest`**: reducer con `status: idle|searching|matched|enroute|arrived|in_progress|completed|cancelled` y selectores `isActive`, `canCancel`, `eta`, `provider`. Suscripción realtime encapsulada.
- **Snap points**: usar `transform: translateY()` con `framer-motion` ya disponible vía shadcn, evitar reflow del mapa en cada frame; `will-change: transform` y `pointer-events` por capa.
- **Token de color**: redefinir `--primary` y derivar gradients en `index.css`. Auditar componentes con `rg "bg-primary|text-primary"` para que no haya quiebres.
- **No tocar**: `src/integrations/supabase/*`, `supabase/config.toml` project-level, RLS actuales (ya endurecidas).

## 6. Qué NO hacer ahora

- No introducir nuevas dependencias pesadas (XState completo, Mapbox-GL upgrades, librerías de sheet) sin justificar.
- No mover rutas ni cambiar el shape de las tablas.
- No re-trabajar Auth ni Admin (están estables y fuera del flujo crítico).
- No agregar dark mode adicional hasta cerrar Fase 3.

---
**Recomendación:** empezar por **Fase 1 completa en una sola iteración** (es la que desbloquea todo lo demás y reduce regresiones futuras). Fase 2 se beneficia del refactor de Fase 1, así que conviene no mezclarlas.
