# Ubicación inteligente en /request/new

## Objetivo
En la pantalla de nueva solicitud (especialmente en modo SOS) prellenar automáticamente la dirección de origen con la ubicación GPS detectada, y reemplazar el `<Input>` plano por un buscador con autocompletado tipo Google Maps usando Mapbox.

## Cambios

### 1. `src/lib/mapbox.ts` (helper)
Añadir `reverseGeocode(lat, lng)`: llama a Mapbox Geocoding (`mapbox.places`) con coordenadas y devuelve el `place_name` más cercano. Maneja errores silenciosamente (devuelve `null`).

### 2. `src/pages/NewRequest.tsx`
- Al obtener `coords` del GPS, disparar `reverseGeocode` y, si `address` está vacío, prellenarlo con el resultado. Para SOS, prellenar siempre.
- Reemplazar el `<Input placeholder=...>` actual de "Tu ubicación" por el componente `<MapSearch>` ya existente:
  - `proximity={coords}` para sesgar resultados a la zona del usuario.
  - `placeholder="Confirma o ajusta tu ubicación"`.
  - `onSelect`: actualiza `address` con `primary + secondary` y sobrescribe `coords` con `{lat, lng}` de la sugerencia.
  - Mostrar el valor actual (la dirección detectada) dentro del buscador como texto inicial editable.
- Añadir un pequeño badge "📍 Ubicación detectada por GPS" debajo cuando el address provenga del reverse-geocode (no de selección manual).
- Botón "Usar mi ubicación actual" (icono crosshair) al lado del buscador para re-detectar GPS si el usuario lo cambió.

### 3. Ajustes UX SOS
- En modo SOS, mostrar la ubicación detectada en grande dentro del banner rojo: "Enviaremos al librador a: **<dirección>**". Esto refuerza confianza antes del despacho.
- Si el GPS aún no responde y es SOS, deshabilitar el CTA con mensaje "Obteniendo tu ubicación…" en lugar de fallar al confirmar.

## Detalles técnicos

```text
Antes:
[ Input: placeholder "Obteniendo GPS..." ]   ← usuario escribe a mano

Después:
┌──────────────────────────────────────────────────┐
│ 🔍 Av. Juárez 123, Centro, CDMX            [⊕]  │ ← MapSearch con sugerencias
└──────────────────────────────────────────────────┘
   📍 Detectada por GPS · toca para cambiar
```

## Fuera de alcance
- No tocar Mapbox token ni configuración de mapa.
- No cambiar el flujo de submit ni el cooldown SOS (ya implementados).
- No añadir mapa visual de selección dentro de NewRequest (solo el buscador con sugerencias).
