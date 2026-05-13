# Plan: estabilizar, refactorizar y pulir la app

Trabajo en 4 fases secuenciales. Cada fase es independiente y se puede pausar al final.

---

## Fase 1 — Bugs críticos (rápido, alto impacto)

**1.1 SOS roto**
- En `BottomNav.tsx`, el SOS navega a `/request/new?type=librador` pero ese tipo no existe en `SERVICES`.
- Cambiar a un tipo válido de emergencia (definir `emergency` en `lib/services` o usar un type existente como `mecanico`/`grua` con flag `?priority=sos`).
- `NewRequest.tsx` lee el query param y prefilla el tipo + marca prioridad alta.

**1.2 Solapamiento sheet ↔ SOS ↔ BottomNav**
- Cuando el bottom sheet se expande (82 % vh), el SOS flotante (`bottom-[3.25rem] z-50`) tapa el contenido del panel.
- Solución: ocultar SOS cuando `sheetExpanded === true` (pasarlo como prop o usar contexto), o moverlo dentro del sheet como CTA secundario.
- Recenter button: añadir offset que considere también la altura de `BottomNav` (~64 px) cuando el sheet está colapsado.

**1.3 Realtime channel name colisionable**
- `ClientHome.tsx` usa `supabase.channel("client-active")` (nombre fijo).
- Cambiar a `supabase.channel(\`client-active:${user.id}\`)` para evitar conflictos al cambiar de cuenta.

**1.4 Retry de tiles destruye estado del mapa**
- En `LiveMap.tsx`, cada `attempt++` hace `mapRef.current.remove()` y reconstruye → pierde marcadores y user location.
- Cambiar estrategia: en vez de `remove()`, llamar `map.setStyle(getPreferredStyle())` o `map.triggerRepaint()`. Solo recrear si `setStyle` falla 2 veces.
- Mantener `userMarkerRef` y `markerRefs` entre reintentos.

**1.5 `loadActive()` sin manejo de errores**
- Capturar error, log con `console.error`, mostrar toast si falla.
- Añadir estado `loadingActive` para evitar flash del banner "En curso".

---

## Fase 2 — Refactor de LiveMap (953 → ~250 líneas + módulos)

Partir `src/components/LiveMap.tsx` en:

```text
src/components/LiveMap/
  index.tsx              ← API pública + composición (~200 líneas)
  MapContainer.tsx       ← lifecycle de mapboxgl (init, resize, theme)
  UserMarker.tsx         ← marker DOM + accuracy circle
  IOSRetrySheet.tsx      ← modal de checklist iOS
  GeoErrorBanner.tsx     ← banner de error + botón reintentar
  DebugPanel.tsx         ← panel de debug (lazy)

src/hooks/
  use-geolocation.tsx    ← Permissions API + watchPosition + retry + iOS detection
  use-reverse-geocode.tsx ← Mapbox geocoding inverso con dedupe
```

- Mantener la API pública idéntica (`<LiveMap {...props} />`) para no romper `ClientHome` ni otras páginas.
- Mover constantes (`LOCATION_OPTIONS`, helpers `isIOS`, `getGeoErrorInfo`) a `lib/geolocation.ts`.
- Tests manuales: verificar GPS, retry iOS, manual click, recenter, tema dark/light.

---

## Fase 3 — UX polish

**3.1 Quitar perfil duplicado**
- `MapSearch` muestra ícono User al lado del search; `BottomNav` también tiene tab Perfil.
- En mobile/tablet portrait: quitar el `ProfileIcon` del MapSearch (mantener solo en desktop side-panel donde no hay BottomNav).

**3.2 CTA dinámico cuando hay request activa**
- Si `activeRequest` existe, transformar el botón negro "Solicitar asistencia" en "Ver solicitud activa" → navega a `/request/:id`.
- Eliminar el banner amarillo redundante (o mantener solo como mini-pill de estado encima del CTA).

**3.3 Sheet colapsado más útil**
- Aumentar `collapsedRatio` mobile a `0.4` (de `0.32`) para que CTA + 4 servicios destacados quepan sin expandir.
- Mostrar grid completo solo al expandir.

**3.4 Skeleton del saludo**
- Mientras `profile === null`, mostrar skeleton en vez de "Bienvenido".

**3.5 Loading state al solicitar asistencia**
- Disable botón + spinner durante la navegación.

**3.6 Copy del aviso de GPS**
- Cuando hay `searchMarker` pero no GPS confirmado: el warning desaparece. Cambiar a un pill discreto: "Usando ubicación seleccionada (sin GPS)".

---

## Fase 4 — Performance + accesibilidad

**4.1 Lazy routes**
- En `App.tsx`, convertir todas las páginas excepto `Index`/`Auth` a `React.lazy()` + `<Suspense fallback={<PageSkeleton />}>`.

**4.2 Error boundary global**
- Crear `<ErrorBoundary>` en `src/components/ErrorBoundary.tsx`, envolver `<Routes>`. Fallback amigable con botón "Recargar".

**4.3 Memoización**
- `ClientHome` re-renderiza en cada tick de `watchPosition`. Memoizar `servicesGrid` y `panelContent` con `useMemo` dependiendo solo de lo que cambia.
- O extraer `<ServicesGrid>` y `<PanelContent>` como componentes con `React.memo`.

**4.4 Teclado en sheet handle**
- Añadir `onKeyDown` (Enter/Space) al handle del sheet.

**4.5 `prefers-reduced-motion`**
- Respetar en: ripple del user marker (parar animación), transiciones del sheet (instantáneas), `flyTo`/`easeTo` (usar `jumpTo`).

**4.6 SEO básico**
- Añadir `<title>` y meta description únicos por ruta usando un componente `<PageMeta>` simple (sin lib externa).

**4.7 Security**
- Correr `supabase--linter` y revisar findings.
- Verificar RLS de `service_requests` y `profiles`.

---

## Detalles técnicos clave

- Sin nuevas dependencias.
- API pública de `LiveMap` se mantiene → cero cambios en consumidores.
- Eventos custom (`livemap:recenter`, `livemap:request-location`) se mantienen por ahora; refactor a context queda fuera de scope.
- No se tocan rutas, schema de DB ni edge functions.

## Orden de entrega sugerido

Te entrego fase por fase y validamos antes de pasar a la siguiente. Si querés que arranque ya con **Fase 1**, aprobá el plan.
