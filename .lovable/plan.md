# Rediseño Admin Panel — Centro de Operaciones

**Alcance estricto:** solo archivos bajo `src/pages/admin/*`, `src/components/admin/*` y `src/lib/admin/*`. Cero cambios en cliente, proveedor, auth, rutas no-admin, edge functions, o esquema de BD.

---

## 1. Sistema de diseño admin (aislado)

Ampliar `src/components/admin/admin.css` con tokens enterprise:
- Paleta neutra fría (slate/zinc) + 1 azul corporativo + colores de estado sutiles
- Tipografía compacta (text-[13px] base en tablas), tabular-nums para métricas
- Sombras suaves (`--admin-shadow-sm`), bordes 1px hairline
- Densidad: spacing 8/12/16, radios 8/10px
- Clases utilitarias: `.admin-table`, `.admin-chip`, `.admin-status-dot`, `.admin-drawer`, `.admin-kpi-compact`

Todo scoped bajo `.admin-shell` — no toca tokens globales.

## 2. Shell: sidebar + topbar

**`AdminSidebar.tsx`** (refactor):
- Agrupar nav en secciones: Operación (Dashboard, Despacho, Servicios), Red (Proveedores, Clientes), Finanzas (Pagos, Membresías), Sistema (Analíticas, Soporte, Webhooks, Evidencias, Ajustes)
- Estado activo con barra lateral azul + bg sutil
- Modo colapsado solo-icono con tooltips
- Item "Evidencias" añadido a `adminNav.ts`

**`AdminTopbar.tsx`** (refactor):
- Búsqueda global cmd-k (servicio/cliente/proveedor por id/nombre)
- Indicador "Sistema operativo" con dot pulse + latencia simulada
- Centro de notificaciones (popover usando `useAdminAlerts`)
- Menú perfil admin (email, rol, cerrar sesión)
- Quick actions: nuevo servicio manual, exportar, refrescar

## 3. Dashboard `/admin` rediseñado

**KPIs compactos** (`KpiCompact.tsx` nuevo, reemplaza visual de `KpiCard`):
- Fila densa de 10 KPIs en grid 5 col (desktop) / scroll-x (mobile)
- Cada uno: label uppercase 10px, valor 20px tabular, delta vs ayer (↑/↓ %), sparkline 40x16 opcional
- KPIs: pendientes, activos, completados hoy, ETA prom, tiempo resolución, proveedores online, ingresos hoy, ingresos MTD, % cancelación, emergencias

**Mapa operativo grande** (`AdminLiveMap` mejorado):
- 60% del viewport, ocupa ancho completo
- Capas toggleables: servicios activos, proveedores online, requests pendientes, heatmap demanda
- Markers con color por estado, animación suave (transition lat/lng)
- Mini-leyenda + zoom/recenter/fullscreen
- Realtime via canal `service_requests` + `providers`

**Panel lateral del dashboard:**
- AlertCenter compactado (top 5 alertas operativas)
- ActivityFeed en lista densa

## 4. Tabla operativa de servicios

Nuevo `src/components/admin/services/ServicesTable.tsx`:
- Columnas: ID corto, Cliente, Proveedor, Tipo, Estado (badge), ETA, Prioridad, Pago, Evidencia, Creado (relativo)
- Sticky header, zebra sutil, hover row, click → drawer
- Sort por columna, paginación 25/50/100
- Búsqueda + filtros chip-style (estado, tipo, proveedor, ciudad, fecha, prioridad, pago)
- Loading skeleton, empty state
- Usa `service_requests` con joins ya existentes

`AdminServices.tsx` y `AdminDispatch.tsx` lo consumen.

## 5. Drawer de detalle de servicio

`src/components/admin/services/ServiceDetailDrawer.tsx`:
- Sheet derecho 480px, scroll interno, tabs internos
- **Resumen:** cliente, proveedor asignado, origen→destino con mini-mapa, precio desglosado, método pago
- **Timeline:** eventos cronológicos (creado, asignado, arribo, inicio, evidencia, completado/cancelado) con timestamps y autor
- **Evidencias:** grid de fotos/videos desde tabla `evidence` con preview
- **Notas internas:** lista de incidents asociados + textarea para nueva nota (insert en `incidents`)
- **Acciones admin:** reasignar, cancelar, escalar emergencia (reutiliza `useDispatch`)

## 6. Sistema de estados visuales

`src/components/admin/StatusBadge.tsx`:
- Mapeo: pending, searching, assigned, en_route, in_progress, completed, cancelled, emergency
- Dot + label, colores suaves (bg-X/10 text-X), no saturados

Usado en tabla, drawer, dispatch, dashboard.

## 7. Analíticas mejoradas

`AdminAnalytics.tsx` con `recharts`:
- Línea: solicitudes/día (30d)
- Línea: ingresos (30d, MXN)
- Barras: tipos de servicio más comunes
- Heatmap horario: horas pico (24x7 grid)
- Ranking: top 10 proveedores por jobs/rating
- Filtros: rango de fechas, tipo de servicio
- Todo lee de tablas existentes (`service_requests`, `payments`, `providers`)

## 8. Alertas operativas

Extender `useAdminAlerts.ts`:
- Detectar: pendientes >5min sin proveedor, servicios in_progress >2h, evidencia faltante post-completado, picos de cancelación, incidents abiertos
- Severidad: info / warning / critical
- AlertCenter muestra dismissible + link a recurso

## 9. Páginas placeholder a completar

Convertir de `AdminPlaceholder` a vistas reales (mismo patrón tabla+drawer):
- `AdminCustomers` (ya existe — pulir con nuevo sistema)
- `AdminProviders` (ya existe — pulir)
- `AdminServices` (nuevo contenido)
- `AdminPayments` (tabla pagos + detalle stages)
- `AdminMemberships` (tabla memberships + planes)
- `AdminSupport` (lista conversations + chat)
- `AdminWebhooks` (tabla webhook_events)
- `AdminSettings` (pricing_config, discount_rules, coverage_zones)

Cada una usa los mismos primitives (table, drawer, badge, filters).

## 10. Responsive

- Desktop ≥1280: layout completo
- Tablet 768-1279: sidebar colapsado por defecto, tablas con scroll-x
- Mobile <768: sidebar como sheet, KPIs scroll-x, drawer fullscreen

---

## Detalles técnicos

```text
src/
├─ components/admin/
│  ├─ admin.css                    (ampliar tokens)
│  ├─ AdminSidebar.tsx             (refactor: grupos + estilo)
│  ├─ AdminTopbar.tsx              (refactor: search, notif, perfil)
│  ├─ adminNav.ts                  (añadir Evidencias)
│  ├─ StatusBadge.tsx              (nuevo)
│  ├─ FilterBar.tsx                (nuevo, chips reutilizables)
│  ├─ DataTable.tsx                (nuevo, primitive genérico)
│  ├─ dashboard/
│  │  ├─ KpiCompact.tsx            (nuevo)
│  │  ├─ AdminLiveMap.tsx          (mejorar capas + leyenda)
│  │  ├─ AlertCenter.tsx           (compactar)
│  │  └─ ActivityFeed.tsx          (densidad)
│  └─ services/
│     ├─ ServicesTable.tsx         (nuevo)
│     ├─ ServiceDetailDrawer.tsx   (nuevo)
│     ├─ ServiceTimeline.tsx       (nuevo)
│     └─ ServiceEvidence.tsx       (nuevo)
├─ lib/admin/
│  ├─ useAdminAlerts.ts            (extender reglas)
│  ├─ useAdminAnalytics.ts         (nuevo, agregaciones)
│  └─ useServicesQuery.ts          (nuevo, filtros+paginación)
└─ pages/admin/
   ├─ AdminHome.tsx                (rediseño con KpiCompact + mapa grande)
   ├─ AdminServices.tsx            (ServicesTable + Drawer)
   ├─ AdminAnalytics.tsx           (recharts)
   ├─ AdminPayments.tsx            (tabla)
   ├─ AdminMemberships.tsx         (tabla)
   ├─ AdminSupport.tsx             (lista + chat)
   ├─ AdminWebhooks.tsx            (tabla)
   └─ AdminSettings.tsx            (forms)
```

**No se toca:** `src/index.css` (globals), `tailwind.config.ts`, ningún archivo fuera de `admin/`, ninguna ruta cliente/proveedor, ningún edge function, ningún esquema BD. La nav admin ya está montada en `App.tsx` bajo `/admin/*` — no se modifica el router.

**Librerías ya presentes:** mapbox-gl, recharts, lucide-react, shadcn. Cero nuevas dependencias.

---

## Entregables por fase

1. **Fase A — Shell + Dashboard** (sidebar, topbar, KPIs compactos, mapa grande, alertas)
2. **Fase B — Servicios** (tabla + drawer + timeline + evidencias + filtros)
3. **Fase C — Analíticas** (charts recharts + heatmap)
4. **Fase D — Páginas restantes** (pagos, membresías, soporte, webhooks, settings)

¿Apruebas el plan completo o prefieres que ejecute solo la Fase A primero?
