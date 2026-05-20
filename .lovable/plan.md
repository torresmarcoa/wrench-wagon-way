# Plan: Detección automática de cuentas de proveedor por estado

## Objetivo

Eliminar la idea de un "panel de registro" como ruta separada. Al entrar a `/proveedor`, el sistema detecta automáticamente la cuenta y muestra la experiencia correcta según el `status` en la tabla `providers`. Solo los proveedores `approved` ven el mapa operativo y reciben solicitudes; el resto ve una pantalla acorde a su estado.

## Flujo por estado

```text
Login proveedor → /proveedor (gate único)
   │
   ├── sin fila en providers   → Onboarding inline (crea fila con status='pending')
   ├── status = 'pending'      → Checklist "En revisión" + lo que falta
   ├── status = 'approved'     → Mapa fullscreen + solicitudes en tiempo real
   ├── status = 'suspended'    → Pantalla bloqueada con motivo + contacto soporte
   └── status = 'rejected'     → Pantalla bloqueada con motivo + contacto soporte
```

Solo `approved` habilita: toggle online/offline, recepción de solicitudes, aceptar/rechazar, evidencia, ganancias activas.

## Cambios de ruteo

- Quitar `/proveedor/registro` como destino navegable. La ruta queda como alias que redirige a `/proveedor` (compatibilidad con enlaces viejos y notificaciones).
- `/proveedor` se vuelve el único punto de entrada y decide qué renderizar.
- Las subrutas (`/proveedor/servicios`, `/ganancias`, `/perfil`, `/evidencia`) quedan accesibles solo si `status='approved'`; si no, redirigen a `/proveedor`.

## Componente gate

Nuevo `ProviderGate` que envuelve la experiencia de proveedor:

1. Carga `providers` por `user_id` (ya existe la query en `ProviderHome`).
2. Suscripción realtime a cambios en esa fila para reaccionar instantáneamente a aprobación/suspensión.
3. Render condicional:
   - `null` → `<ProviderOnboardingInline />` (formulario embebido, crea fila pending y refresca).
   - `pending` → `<ProviderStatusChecklist />` (ya existe) con badge "En revisión".
   - `approved` → `<ProviderHome />` (mapa operativo actual).
   - `suspended` → `<ProviderBlocked variant="suspended" />` con CTA a soporte.
   - `rejected` → `<ProviderBlocked variant="rejected" />` con CTA a soporte.

## Componentes a crear

- `src/components/provider/ProviderGate.tsx` — orquestador descrito arriba.
- `src/components/provider/ProviderOnboardingInline.tsx` — versión embebida (sin shell propio) del registro actual; al guardar inserta en `providers` con `status='pending'` y deja al gate continuar.
- `src/components/provider/ProviderBlocked.tsx` — pantalla operativa de bloqueo (suspended/rejected) con motivo, fecha y botón a soporte.

## Componentes a ajustar

- `src/App.tsx` — `/proveedor` envuelve con `ProviderGate`; `/proveedor/registro` redirige a `/proveedor`; subrutas protegidas con verificación de status approved.
- `src/pages/provider/ProviderHome.tsx` — quitar el chequeo interno (`if (!provider) nav('/registro')` y el `if (status!=='approved')`); asume que recibe un proveedor ya aprobado desde el gate.
- `src/pages/provider/ProviderRegistration.tsx` — eliminar como página standalone o convertir en wrapper que también redirige al gate; preservar lógica reutilizable en `ProviderOnboardingInline`.
- `ProviderStatusChecklist` — añadir badge claro "En revisión por administrador" cuando `status='pending'`.

## Seguridad / datos

- No requiere migraciones: el enum `provider_status` ya incluye `pending|approved|suspended|rejected` y el trigger `notify_provider_status_change` ya emite notificaciones.
- RLS actual ya permite al proveedor leer su propia fila independientemente del status.
- El campo `notes` (sugerido en una columna futura para motivo de rechazo) se puede agregar después si admin necesita capturarlo formalmente; por ahora `ProviderBlocked` puede mostrar mensaje genérico + soporte.

## Realtime

El `ProviderGate` se suscribe al canal `providers:user_id=eq.<uid>`. Cuando admin cambia el status, el proveedor pasa automáticamente de checklist → mapa (o a bloqueado) sin recargar.

## Resultado

- Una cuenta de proveedor existente y aprobada NUNCA ve un formulario de registro: entra directo al mapa.
- Cuentas nuevas hacen onboarding inline una sola vez y quedan en "En revisión".
- Admin aprueba desde su panel (ya existe `AdminProviders`) y el proveedor entra al mapa en tiempo real.
- Suspended/rejected reciben pantalla clara sin acceso operativo.
