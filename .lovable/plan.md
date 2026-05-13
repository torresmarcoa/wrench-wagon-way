# Solicitar Librador (Abogado en sitio) — flujo guiado en 6 pasos

Las imágenes describen un flujo paso-a-paso para pedir un Librador tras un incidente vial, con captura de evidencia y una pantalla de éxito con el abogado asignado. Hoy `NewRequest.tsx` resuelve todo en una sola pantalla, suficiente para servicios como grúa o combustible, pero no transmite la guía/seguridad que muestran los mockups para un caso legal.

Propongo añadir un **flujo dedicado** para `librador` sin romper el flujo actual del resto de servicios.

## Qué se construye

### 1. Nueva ruta `/request/librador` (wizard de 6 pasos)
Componente `RequestLibradorWizard.tsx` con header de progreso (`Paso X de 6`) y botón ←:

1. **Ubicación** — mapa + "Usar mi ubicación actual", dirección manual y referencias del lugar (imagen 3).
2. **¿Qué está pasando?** — lista de incidentes seleccionables: Choque leve, Choque fuerte, Con lesionados, Problema con autoridad, Discusión con otro conductor (imagen 4).
3. **Tus datos** — Persona Física / Persona Moral + nombre + teléfono con código de país (imagen 5). Prellenado desde `profiles`.
4. **Evidencia (opcional)** — botones Fotos / Video / Nota de voz, miniaturas con eliminar, "Agregar más" (imagen 6). Subida al bucket `support-attachments` reusando patrón existente.
5. **Sub-flujo "Grabar video"** — pantallas dedicadas (imágenes 1 y 2): consentimiento con checklist + checkbox "Acepto el uso de video como evidencia" → pantalla de grabación con duración, calidad, dirección, controles de zoom/linterna/cambiar cámara y miniaturas de evidencias del servicio.
6. **Confirma tu solicitud** — resumen (ubicación, incidente, cliente, servicio), bloque "Información importante" con reglas de cargos, checkbox "He leído y acepto los términos", botones **Solicitar Abogado** / **Cancelar** (imagen 7).

### 2. Pantalla de éxito `/request/:id/asignado`
Pantalla azul con confeti, "Solicitud enviada · Abogado asignado", tarjeta del librador (foto, nombre, rating, jobs, "En camino"), tiempo estimado, número de servicio (`#ABG-YYYY-XXXX`) con copiar, botón **Ver seguimiento** que va a `/request/:id` (imagen 8). Se muestra automáticamente al pasar de `pending` → `matched`/`accepted`.

### 3. Punto de entrada
- Botón "Librador" del `ClientHome`/servicios → `/request/librador` (en lugar de `/request/new?type=librador`).
- El botón **Chat Ayuda** y demás servicios siguen igual.
- `Emergency.tsx` SOS sigue yendo a `/request/new?type=librador&priority=sos` (flujo rápido sin wizard).

## Datos / backend

**No se requieren cambios de esquema.** Reutilizamos:
- `service_requests` (mismos campos; el incidente y referencias van como JSON dentro de `notes`, p.ej. `notes = "Choque leve · Refs: frente al Oxxo · Tipo cliente: Persona Física"`).
- `support-attachments` bucket para fotos/videos/audio de evidencia, ruta `evidence/{user}/{requestId}/...`. Después del INSERT del request hacemos los uploads y guardamos las URLs firmadas dentro de `notes` (o las descargamos a una nueva sección del detalle).
- `providers` + `profiles` para la tarjeta del abogado asignado.

Si más adelante quieres una tabla `request_evidence` dedicada, lo hacemos en una segunda iteración.

## Archivos

**Nuevos**
- `src/pages/RequestLibradorWizard.tsx` — wizard contenedor con estado y navegación de pasos.
- `src/pages/librador/StepLocation.tsx`, `StepIncident.tsx`, `StepClient.tsx`, `StepEvidence.tsx`, `StepRecordConsent.tsx`, `StepRecordVideo.tsx`, `StepConfirm.tsx`.
- `src/pages/RequestAssigned.tsx` — pantalla de éxito con confeti y tarjeta del abogado.
- `src/lib/librador.ts` — tipos (`IncidentType`, `ClientKind`), copy y helper para formatear `notes`.

**Editados**
- `src/App.tsx` — rutas `/request/librador` y `/request/:id/asignado` (lazy).
- `src/pages/ClientHome.tsx` (o el card de servicios) — el card "Librador" navega al wizard.

**Sin cambios**
- `NewRequest.tsx`, flujo SOS, otros servicios, RLS, esquema de DB.

## Detalles técnicos

- **Grabación de video/audio en navegador:** `navigator.mediaDevices.getUserMedia({ video, audio })` + `MediaRecorder` (mp4/webm). Foto: `<input type="file" accept="image/*" capture="environment">` como fallback iOS. Audio: `MediaRecorder` con audio-only.
- **Subida:** reutilizar `uploadSupportPhoto` generalizándolo a `uploadEvidence(userId, requestId, file)` en `src/lib/support.ts` (acepta cualquier tipo).
- **Estado del wizard:** `useReducer` local; progreso persistido en `sessionStorage` para no perder datos al recargar.
- **Mapa del paso 1:** `LiveMap` ya existente, en modo `followUser`.
- **Pantalla asignado:** suscripción realtime al `service_request` (ya hay patrón en `RequestDetail.tsx`); confeti con `canvas-confetti` (paquete pequeño, lo añado).
- **i18n / colores:** todo con tokens semánticos del design system (azul primario, badge "En camino" como `success-soft`, etc.). Sin colores hardcodeados.

## Fuera de alcance (lo confirmamos contigo después)
- Tabla normalizada de evidencias y galería en `RequestDetail`.
- Firma digital de términos.
- OCR de placas / detección automática de incidente.
