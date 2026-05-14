# Panel admin de Proveedores (`/admin/proveedores`)

## Contexto

Hoy `/admin/proveedores` solo renderiza un placeholder ("Módulo en construcción"). Por eso se ve igual que antes — nunca se implementó. Tu rediseño anterior fue del **panel del proveedor** (`/proveedor/*`), que es una app distinta.

Este plan construye el panel admin real, sin tocar el panel del proveedor ni otras vistas admin ya funcionales.

## Alcance

Reemplazar `src/pages/admin/AdminProviders.tsx` por una página completa de gestión, con:

1. **Lista de proveedores** (tabla responsive)
   - Columnas: Negocio, Tipo, Estado (pending / approved / suspended), Online, Rating, Trabajos, Comisión %, Última ubicación
   - Buscador por `business_name`
   - Filtros: estado, tipo, online/offline
   - Paginación simple (50 por página)

2. **Acciones por fila**
   - Aprobar / suspender / reactivar (cambia `providers.status`)
   - Editar comisión (`commission_pct`) — modal inline
   - Ver detalle

3. **Drawer de detalle**
   - Datos del proveedor + perfil (`profiles.full_name`, `phone`)
   - Servicios activos (`provider_services`)
   - Cobertura (`coverage_radius_km`) y tarifas (`base_fee`, `per_km_fee`)
   - Documentos (`license_url`, `ine_url`) si existen
   - Últimos 10 servicios atendidos (`service_requests` donde `provider_id` matchea)
   - Historial de comisiones (`provider_commissions`)
   - Botones: Aprobar / Suspender / Editar comisión

4. **KPIs arriba** (4 tarjetas)
   - Total proveedores · Aprobados · Pendientes de revisión · Online ahora

## Aspectos técnicos

**Archivos nuevos / editados**

- `src/pages/admin/AdminProviders.tsx` — reemplazo completo (lista + filtros + KPIs)
- `src/components/admin/ProviderDetailDrawer.tsx` — drawer/sheet de detalle
- `src/components/admin/ProviderRowActions.tsx` — menú de acciones por fila
- `src/components/admin/UpdateCommissionDialog.tsx` — modal para editar comisión

**Datos (todo via cliente Supabase, sin migraciones)**

- `providers` (lectura + update de `status`, `commission_pct`)
- `profiles` (lectura para nombre/teléfono)
- `provider_services` (lectura)
- `service_requests` (lectura, filtrado por `provider_id`)
- `provider_commissions` (lectura + insert al cambiar comisión)

Las RLS existentes ya permiten al admin (`has_role(auth.uid(), 'admin')`) gestionar todo esto, así que **no hace falta migración**.

**UI**

- Reusar `Table`, `Sheet`, `Dialog`, `Badge`, `Input`, `Select` de shadcn.
- Mantener el `AdminLayout` actual (no toco sidebar ni header).
- Tokens semánticos del design system (sin colores hardcoded).

## Fuera de alcance

- No toco `/proveedor/*` (panel del proveedor recién hecho).
- No toco `AdminLayout`, `AdminHome` ni otras pantallas admin.
- No toco RLS, esquema, ni el cliente/rol del usuario final.
- No agrego mapa (lo dejamos para una fase posterior si lo pides).

## Verificación

Al terminar: con rol Admin, abrir `/admin/proveedores` → ver lista con datos reales, abrir un detalle, cambiar estado y comisión, y confirmar que el cambio se refleja al recargar.
