## Objetivo

Mantener el estilo visual nuevo de la vista ejecutiva (degradados, gráfico de áreas, panel de resumen con barras, tabla de actividad) pero recuperar **toda la información** que tenía la versión anterior y que se perdió al rediseñar.

## Qué se recupera de la vista anterior

KPIs completos (11 métricas, no sólo 4):
- Servicios activos
- Servicios hoy (con sub: completados)
- Emergencias (ambulancia)
- ETA promedio
- Proveedores online
- Pagos fallidos hoy
- Payouts pendientes
- Membresías activas
- Ingresos hoy
- Webhooks con error
- Incidencias abiertas

Secciones extra:
- Bloque de **alertas críticas** (incidents severity=critical)
- **Accesos rápidos** a Dispatch / Payouts / Stripe / Webhooks / Proveedores / Soporte
- Estado del sistema ("operando con normalidad")

## Qué se mantiene del estilo nuevo

- 4 tarjetas hero con degradados arriba (las más importantes)
- Gráfico de áreas de 30 días (activos / completados / cancelados)
- Panel "Resumen" con bloques destacados + barras de progreso
- Tabla de actividad con columnas (ID, servicio, fecha, origen, estado, importe)
- Header con breadcrumb y rango de fechas

## Layout propuesto

```text
┌──────────────────────────────────────────────────────────┐
│ Header: Vista ejecutiva · breadcrumb · rango fechas      │
├──────────────────────────────────────────────────────────┤
│ [Hero 1] [Hero 2] [Hero 3] [Hero 4]   ← gradient cards   │
│  Servicios  Ingresos  Online  Payouts                    │
├──────────────────────────────────────────────────────────┤
│ KPIs secundarios (grid 2/3/4 col, estilo card normal)    │
│  Activos · Emergencias · ETA · Fallidos · Membresías ·   │
│  Webhooks err · Incidencias                              │
├────────────────────────────────────┬─────────────────────┤
│ Vista general (área 30d)           │ Resumen + barras    │
│                                    │ Casos / Pagos       │
│                                    │ progreso 3 filas    │
├────────────────────────────────────┴─────────────────────┤
│ Alertas críticas (sólo si > 0, banner rojo)              │
├────────────────────────────────────┬─────────────────────┤
│ Tabla de actividad reciente        │ Accesos rápidos     │
│                                    │ + estado sistema    │
└────────────────────────────────────┴─────────────────────┘
```

## Cambios técnicos

Único archivo afectado: `src/pages/AdminDashboard.tsx`

- Recuperar el cálculo completo de los 11 KPIs (de la versión previa).
- Añadir un grid de KPIs secundarios entre las hero cards y el gráfico, con el mismo estilo de `Card` (no degradado) usado en el resto del admin.
- Reintroducir bloque de alertas críticas (ya estaba; verificar que sigue).
- Reintroducir bloque de **Accesos rápidos** + nota de estado del sistema, al lado de la tabla de actividad (grid 2/3 + 1/3).
- No tocar otros archivos ni la base de datos.

¿Procedo así o quieres ajustar qué métricas van como hero (degradado) y cuáles como secundarias?