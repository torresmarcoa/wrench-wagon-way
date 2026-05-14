# Plan: Registro y aprobación de proveedor

## 1. Puntos de entrada (CTA "Conviértete en proveedor")
- **ClientHome**: banner discreto sobre la lista de servicios.
- **Perfil** (`/perfil`): tarjeta "Activar cuenta de proveedor".
- **Auth/Signup**: ya existe el toggle "Soy proveedor" → tras crear cuenta, redirige directo al wizard.
- Los tres CTAs llevan a `/proveedor/registro`.

## 2. Wizard de registro (`/proveedor/registro`)
Reemplaza el `ProviderRegisterForm` actual con un wizard de 3 pasos (mobile-first, barra de progreso arriba):

**Paso 1 — Negocio y servicios**
- Nombre comercial, teléfono de contacto.
- Selector múltiple de servicios (`ServicesPicker` ya existe).

**Paso 2 — Tarifas y cobertura**
- Tarifa base (MXN), tarifa por km, radio de cobertura (km).

**Paso 3 — Verificación de documentos** (obligatorio)
- Subida de **licencia de conducir** (imagen/PDF) → `provider-docs/{user_id}/license.*`
- Subida de **INE** (imagen/PDF) → `provider-docs/{user_id}/ine.*`
- Al finalizar: insert en `providers` con `status='pending'` + URLs en `license_url`/`ine_url`, insert en `provider_services`.

## 3. Pantalla de estado (reemplaza `ProviderPendingScreen`)
Checklist visual que se muestra mientras `status != 'approved'`:

```text
[✓] Datos del negocio
[✓] Servicios seleccionados
[✓] Documentos subidos
[⏳] Aprobación del administrador  — revisamos en menos de 24h
```

- Si falta algún documento, muestra botón "Completar" que abre el paso correspondiente.
- Si `status='suspended'`, banner rojo con motivo y CTA a soporte.

## 4. Aprobación manual + notificación
- Admin aprueba/suspende desde `/admin/proveedores` (ya construido).
- Al cambiar `status` a `approved`, insertar fila en `notifications` (`type='provider_approved'`, título "¡Cuenta aprobada!").
- En `ProviderHome`, suscripción Realtime a `providers` por `user_id`: cuando `status` cambie a `approved`, refresca y muestra el panel operativo (mapa + online/offline) sin recargar.

## 5. Backend / cambios técnicos
- **Storage**: crear bucket `provider-docs` (privado) + RLS:
  - Proveedor sube/lee solo `{auth.uid()}/...`
  - Admin lee todo.
- **Notifications**: trigger en `providers` AFTER UPDATE OF status → si pasa a `approved` o `suspended`, inserta notificación al `user_id`.
- No se tocan: cliente, mapas de cliente, Stripe, dispatch admin, estilos globales.

## Archivos a tocar
- `src/pages/provider/ProviderRegistration.tsx` (nuevo wizard, ruta `/proveedor/registro`)
- `src/components/provider/wizard/Step1Business.tsx`, `Step2Pricing.tsx`, `Step3Documents.tsx` (nuevos)
- `src/components/provider/ProviderStatusChecklist.tsx` (reemplaza `ProviderPendingScreen`)
- `src/pages/provider/ProviderHome.tsx` (rutea a wizard / checklist / panel según status + Realtime)
- `src/pages/client/ClientHome.tsx` y `src/pages/Profile.tsx` (banner CTA)
- `src/App.tsx` (ruta `/proveedor/registro`)
- Migración SQL: bucket `provider-docs` + policies + trigger de notificación.
