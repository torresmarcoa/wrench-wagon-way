## Objetivo

Transformar `/emergencia` para que funcione igual que el wizard de Librador (`/request/librador`): pasos de ubicación, tipo de incidente/accidente, datos de contacto, adjuntar evidencia (fotos/video/audio), resumen y confirmación — pero conservando el contexto de "emergencia" (prioridad SOS, estilo rojo, acceso rápido a 911).

## Qué se mantiene

- Botón directo "Llamar 911" (atajo siempre visible).
- Cooldown de SOS y badge de "Protección garantizada".
- `BottomNav` con `hideSOS`.

## Qué cambia

`src/pages/Emergency.tsx` deja de ser sólo un botón SOS y pasa a renderizar un wizard idéntico al de Librador, reutilizando la misma lógica de pasos, draft persistente, evidencia y submit.

### Estructura del nuevo flujo (6 pasos, igual que Librador)

```text
┌──────────────────────────────────────────┐
│ Header rojo "EMERGENCIA"  · barra paso N │
├──────────────────────────────────────────┤
│ 1. Ubicación   (GPS + mapa + búsqueda)   │
│ 2. Tipo de incidente / accidente         │
│ 3. Datos del cliente (nombre, teléfono)  │
│ 4. Evidencia (fotos, video, audio)       │
│ 5. Resumen                               │
│ 6. Confirmación + términos               │
├──────────────────────────────────────────┤
│ Atajo flotante: ☎ Llamar 911             │
└──────────────────────────────────────────┘
```

### Detalles técnicos

1. **Reutilizar el wizard existente** — extraer la lógica de pasos de `RequestLibradorWizard.tsx` a un componente compartido `LibradorWizard` (con prop `priority?: "normal" | "sos"` y `accent?: "primary" | "emergency"`) o, más simple, hacer que `Emergency.tsx` importe y renderice `RequestLibradorWizard` con un flag `emergency`.

2. **Marcar la solicitud como emergencia** al hacer submit:
   - `notes` incluye prefijo `[EMERGENCIA]`.
   - Guardar `priority: "sos"` dentro de `notes` (no hay columna dedicada en `service_requests`).
   - Mantener `service_type: "librador"` para que el dispatcher la enrute al librador más cercano (que ya es el comportamiento actual del botón SOS).

3. **Tipos de incidente** — usar la misma lista `INCIDENT_OPTIONS` de `@/lib/librador` (accidente vial, choque, robo, asalto, lesionados, etc.). Si el usuario quiere opciones específicas de emergencia se pueden añadir variantes adicionales en `librador.ts`.

4. **Adjuntar imágenes/video/audio** — reutilizar tal cual `StepEvidence` del wizard de Librador, que ya sube a `support-attachments` y registra en la tabla `evidence`.

5. **Botón flotante 911** — un FAB rojo persistente en la esquina inferior derecha durante todo el wizard (`<a href="tel:911">`), separado del botón "Continuar".

6. **Cooldown SOS** — sólo aplica al envío final (paso 6). Si está en cooldown, deshabilitar el botón "Solicitar ayuda" y mostrar el contador.

7. **Estilo de cabecera** — header con tinte `bg-emergency/10` y barra de progreso `bg-emergency` para mantener la identidad visual de emergencia.

8. **Ruta `/request/new?type=librador&priority=sos`** — ya no se usa desde Emergency; queda disponible por compatibilidad.

### Archivos afectados

- `src/pages/Emergency.tsx` — reescrito para ser el wizard de emergencia.
- `src/pages/RequestLibradorWizard.tsx` — opcionalmente refactorizado para exponer un componente reutilizable que acepte `mode: "normal" | "emergency"`.
- `src/lib/librador.ts` — sin cambios obligatorios; opcional añadir incidentes específicos de emergencia.

### Sin cambios de backend

No requiere migraciones: se reutiliza la misma tabla `service_requests`, el bucket `support-attachments` y la tabla `evidence` que ya usa el wizard de Librador.
