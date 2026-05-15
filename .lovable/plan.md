# Plan — Super Admin operacional LIBRA

Aislamiento estricto: todo vive bajo `/admin/*`, `src/pages/admin/*`, `src/components/admin/*`, `src/lib/admin/*`. Cero cambios a flujos de cliente, proveedor, mapas existentes, Stripe actual, theme global, onboarding o rutas no relacionadas.

## 1. Fundación (layout, routing, estado, estilo)

- Mantener `AdminLayout`, `AdminSidebar`, `AdminTopbar`, `AdminProtected` ya existentes; ampliarlos sin tocar nada fuera.
- Sidebar colapsable (ya existe `collapsible="icon"`) con secciones definitivas:
  Dashboard · Dispatch · Customers · Providers · Services · Payments · Memberships · Support · Analytics · Settings.
  Actualizar `adminNav.ts` (añadir Customers, reordenar). No tocar nav del cliente/proveedor.
- Topbar sticky con: breadcrumb dinámico, search global (cmd+k), badge de alertas críticas, switch de entorno (sandbox/live, solo lectura), avatar admin.
- Estilo: tokens admin-scoped en `src/components/admin/admin.css` (importado solo desde `AdminLayout`). Paleta navy LIBRA + superficies claras, sombras suaves, tarjetas flotantes, tipografía limpia. NO modificar `index.css` ni `tailwind.config.ts` globales — todos los tokens admin se definen como utilidades locales con prefijo `admin-` o como CSS vars en un selector raíz `.admin-shell`.
- Estado admin aislado: `src/lib/admin/store.ts` (Zustand) para filtros, alertas, presencia. Hooks en `src/lib/admin/hooks/*`.
- Permisos: `useAdminRole()` lee `user_roles`; helper `canAccess(section, role)`. Sidebar y rutas filtran por rol (super_admin, operator, support, finance, provider_manager). Solo visibilidad — la lógica de negocio sigue protegida por RLS.

## 2. Dashboard ejecutivo (`/admin`)

Reemplaza `AdminHome.tsx` con un dashboard operacional de 3 zonas:

```text
+----------------------------------------------------+
| KPI strip (10 tarjetas, scroll horizontal en md)   |
+--------------------------+-------------------------+
| Live Operational Map     | Alert Center            |
| (60% width, h-[520px])   | (críticas arriba)       |
+--------------------------+-------------------------+
| Recent Activity Feed     | Quick Ops (accesos)     |
+--------------------------+-------------------------+
```

KPIs (queries paralelas, refetch 15s + realtime):
servicios activos · proveedores online · emergencias · completados hoy · proveedores pendientes · pagos fallidos 24h · ingresos memberships MTD · memberships activas · ETA promedio · incidentes soporte abiertos.

Cada KPI: valor, delta vs ayer, sparkline 7d, link a su módulo.

## 3. Live Operational Map (admin only)

- Componente nuevo `src/components/admin/dispatch/AdminLiveMap.tsx`.
- Reutiliza únicamente `src/lib/mapbox.ts` (token + helpers). No importa ni modifica `LiveMap/`, `OriginPickerMap`, `ProviderMap`.
- Capas: proveedores online (clustering con supercluster), servicios activos con ruta origen→destino, emergencias (pulso rojo), zonas de cobertura (`coverage_zones.geometry`).
- Realtime: canal `admin-ops` suscrito a `providers` (location/state) y `service_requests`. Throttle de marcadores 1s.
- Overlays operacionales: leyenda, filtros (tipo de servicio, estado, zona), toggle de capas, contador en vivo.
- Selección de marker → drawer lateral con detalle + acciones rápidas.

## 4. Activity Feed + Alert Center

- `useAdminActivity()` combina inserts/updates de: `service_requests`, `payments`, `providers`, `memberships`, `provider_payouts`, `incidents`. Buffer en memoria (últimos 100).
- `AlertCenter` deriva alertas: pagos fallidos, proveedores `pending_documents`/`pending_review`, emergencias activas, cancelaciones >X, suspensiones, eventos `webhook_events.result != 'ok'`. Severidad visual (crítico = rojo, warning = ámbar).

## 5. Customers (`/admin/clientes`)

- Lista: búsqueda (nombre, teléfono, email), filtros (membresía, estado), paginación servidor (1000 cap).
- Perfil cliente (`/admin/clientes/:id`): tabs Info · Vehículos · Membresías · Servicios · Pagos · Familia · Soporte · Notas.
- Acciones: suspender/reactivar (vía edge function admin-only `admin-customer-action`), editar membresía (insertar en `memberships`), reembolsar (llama a edge `refund-payment-stage` existente, sin modificarla), crear nota interna (tabla nueva `admin_notes`).

## 6. Providers (`/admin/proveedores`)

- Lista con filtros por estado/tipo/zona, indicador online.
- Drawer ya existe (`ProviderDetailDrawer`), ampliar con tabs: Documentos · Cobertura · Servicios · Pagos · Ratings · Analítica · Historial.
- Sistema de verificación: checklist (business_name, service_types, coverage_radius_km, license_url, ine_url, insurance_url). Estados: draft, pending_documents, pending_review, approved, rejected, suspended.
  Requiere migración: ampliar enum `provider_status` (añadir `pending_documents`, `pending_review`) + columna `insurance_url`, `rejection_reason`, `review_notes` en `providers`.
- Acciones: aprobar / rechazar con motivo / pedir info adicional (crea notificación) / suspender / reactivar.

## 7. Dispatch Center (`/admin/dispatch`)

- Layout 3 columnas: cola de pendientes · mapa grande · panel de detalle.
- Acciones operador: reasignar proveedor (update `service_requests.provider_id`), cancelar, contactar (deeplink tel:/whatsapp), escalar a incidente, marcar emergencia.
- Realtime de `service_requests` por estado.

## 8. Services (`/admin/servicios`)

- Catálogo desde `pricing_config` + reglas de descuento (`discount_rules`). Editor admin (CRUD). No toca lógica de cliente.

## 9. Payments (`/admin/pagos`)

- Tabs: Pagos · Stages · Reembolsos · Payouts · Webhooks.
- Tablas con filtros (estado, fecha, proveedor, cliente, monto). Reembolso usa edge function existente. Vista de `webhook_events` con reintento manual (nueva edge `admin-webhook-retry`).
- Banner sandbox/live.

## 10. Memberships (`/admin/membresias`)

- CRUD `membership_plans`. Listado de `memberships` con filtros. Acciones: activar, pausar (status), cancelar, otorgar complementaria, modificar `current_period_end`.

## 11. Support (`/admin/soporte`)

- Bandeja de `support_conversations` + `incidents`. Vista de chat (reutiliza solo lectura tabla `support_messages`, sin modificar `SupportChat` cliente). Notas internas, escalación, asignación.

## 12. Analytics (`/admin/analiticas`)

- Cards + charts (`recharts`, ya en proyecto vía `components/ui/chart`):
  ingresos MTD/serie, performance por proveedor (top 10), zonas más activas (heatmap mapbox), tasa de cancelación, ETA promedio, crecimiento de memberships, distribución por categoría, usuarios activos, retención cohort 4 semanas.
- Datos vía vistas SQL nuevas (read-only) para evitar consultas pesadas en el cliente.

## 13. Settings (`/admin/ajustes`)

- Solo super_admin: gestión de roles admin (CRUD `user_roles` para roles staff), zonas de cobertura (`coverage_zones`), reglas de descuento, comisiones por defecto.

## 14. Migraciones DB requeridas (admin-only, no rompen nada existente)

- Tabla `admin_notes` (id, target_type, target_id, author_id, body, created_at) + RLS staff-only.
- Ampliar enum `provider_status`: `pending_documents`, `pending_review`.
- `providers`: añadir `insurance_url`, `rejection_reason`, `review_notes` (todos nullable).
- Vistas para analytics (`v_admin_revenue_daily`, `v_admin_provider_perf`, `v_admin_zone_activity`).
- Habilitar realtime `ALTER PUBLICATION supabase_realtime ADD TABLE` para tablas que aún no estén (verificar antes).

## 15. Edge functions admin-only (nuevas, no tocan las existentes)

- `admin-customer-action` (suspend/reactivate)
- `admin-provider-review` (approve/reject/request_info con notificación)
- `admin-webhook-retry`
Todas validan rol `admin`/`super_admin` server-side.

## Detalles técnicos

- Stack: React 18 + Vite + Tailwind, shadcn (ya disponible), recharts, mapbox-gl (ya), supercluster (nuevo dep, solo admin), @tanstack/react-query (verificar si ya está; si no, agregar — uso solo en admin).
- Rendimiento mapa: `requestAnimationFrame` para updates, marker pooling, cluster a >50 puntos.
- Accesibilidad: focus rings, aria-labels en acciones críticas, confirm dialogs en destructivas.
- Tests: smoke tests para guards de rol y reducers de filtros (vitest, en `src/test/admin/`).

## Entrega por fases (cada fase es PR-able y no rompe nada)

1. Layout + tokens admin + nav actualizada + dashboard shell con KPIs (mock + datos reales básicos).
2. Live Map + Activity Feed + Alert Center.
3. Providers (verificación + drawer ampliado) + migración status.
4. Customers module + `admin_notes`.
5. Dispatch Center.
6. Payments + Memberships ops.
7. Support + Analytics + Settings.

## Fuera de alcance (explícito)

- Nada en `src/pages/ClientHome*`, `Provider*`, `LiveMap/*`, `OriginPickerMap`, `ServicePaymentCheckout`, `CheckoutReturn`, edge functions `create-service-checkout`, `capture-payment-stage`, `payments-webhook`, `refund-payment-stage` (se consumen, no se editan).
- Ningún cambio en `index.css`, `tailwind.config.ts`, `App.tsx` salvo añadir rutas hijas bajo `/admin` si faltaran.
- Ningún cambio a `AuthContext`, `RoleProtected` (se usan tal cual).