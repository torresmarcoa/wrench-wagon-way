## Objetivo
Añadir un botón claro de "Reintentar ubicación" cuando la geolocalización falle, que vuelva a invocar `navigator.geolocation.getCurrentPosition` con los mismos parámetros (`LOCATION_OPTIONS`) que el flujo inicial, sin recargar la página.

## Estado actual
- `LiveMap.tsx` ya tiene una función `retryLocation()` que llama a `locationRequestRef.current()` → `requestNow()` → `getCurrentPosition(..., LOCATION_OPTIONS)` y reinicia `watchPosition`.
- El banner de error muestra un botón genérico "Reintentar". No existe punto de reintento visible desde la UI principal de `ClientHome` (solo desde el banner del mapa).
- El warning amarillo en `ClientHome` ("No pudimos confirmar tu GPS…") no ofrece acción.

## Cambios

### 1. `src/components/LiveMap.tsx`
- Renombrar el botón del banner de error de "Reintentar" → "Reintentar ubicación" con ícono `Locate` (más explícito).
- Añadir `aria-label="Reintentar ubicación"`.
- En `retryLocation()`: además de llamar a `locationRequestRef.current?.()`, limpiar `geoError` y forzar `setLocating(true)` inmediato para feedback visual (la función `requestNow` ya lo hace, pero garantizamos UX si por algún motivo el ref es null — fallback: `window.dispatchEvent(new Event('livemap:request-location'))`).
- Confirmar que `requestNow` siempre usa `LOCATION_OPTIONS` (mismos params: `enableHighAccuracy`, `timeout`, `maximumAge`) — sin cambios funcionales.

### 2. `src/pages/ClientHome.tsx`
- En el bloque warning `!hasAssistancePoint`, añadir un botón "Reintentar ubicación" (estilo secundario, ícono `Locate`) que dispare `window.dispatchEvent(new Event('livemap:request-location'))` para reactivar el prompt de permisos / `getCurrentPosition`.

## Notas técnicas
- El listener `window.addEventListener("livemap:request-location", requestNow)` ya existe en `LiveMap`, por lo que el evento desde `ClientHome` reutiliza exactamente el mismo flujo (mismos parámetros `LOCATION_OPTIONS`, mismo manejo de éxito/error, y vuelve a iniciar `watchPosition` tras un fix exitoso).
- Si el navegador denegó permanentemente el permiso, `getCurrentPosition` re-disparará el callback de error con `code=1`; el banner de error volverá a mostrarse. Esto es comportamiento esperado del navegador (no podemos forzar el prompt programáticamente si el usuario lo bloqueó a nivel de sitio).

## Sin cambios
- Lógica de mapa, watchPosition, reverse geocoding, marcadores, debug overlay.
