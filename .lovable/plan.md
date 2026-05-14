Haré estos cambios, manteniendo el alcance donde corresponde:

1. Corregir `/proveedor` para que el proveedor vea el nuevo panel móvil
- El problema actual es que cuando el proveedor no tiene registro o no está aprobado, `ProviderHome` cae al panel viejo `ProviderDashboard`, por eso sigues viendo “Registra tu negocio”.
- Reemplazaré ese fallback por pantallas nuevas dentro de `src/pages/provider/ProviderHome.tsx`:
  - registro de proveedor alineado con Fase 1+2,
  - estado de cuenta pendiente/suspendida,
  - acceso claro a servicios, radio de cobertura y navegación inferior,
  - sin usar el dashboard viejo.

2. Completar el registro del proveedor con los campos nuevos
- La pantalla de registro guardará:
  - nombre del negocio,
  - tipo/servicios base,
  - banderazo,
  - costo por km,
  - radio de cobertura en km,
  - estado `pending`.
- Después de crear el proveedor, insertará/activará su servicio inicial en `provider_services`.

3. Mantener la experiencia Fase 1+2 para proveedores aprobados
- Para proveedores aprobados se conserva el home nuevo ya creado:
  - mapa full-screen,
  - toggle online/offline,
  - solicitudes cercanas,
  - overlay de solicitud entrante con sonido/vibración y ETA,
  - bottom nav proveedor.

4. Ajustar `/admin/proveedores` para que el admin gestione aprobaciones
- Mantendré el panel admin nuevo ya creado y revisaré que permita ver proveedores pendientes, aprobar/suspender/reactivar y editar comisión.
- No tocaré customer app, mapas de cliente, pagos Stripe, navegación cliente, admin dispatch ni estilos globales.

Archivos previstos:
- `src/pages/provider/ProviderHome.tsx`
- posiblemente `src/pages/admin/AdminProviders.tsx` y componentes admin relacionados solo si detecto un detalle que impida aprobar/ver proveedores.

Resultado esperado:
- Si estás con rol Proveedor en `/` o `/proveedor`, ya no deberías ver el panel viejo de “Registra tu negocio”.
- Si entras como Admin a `/admin/proveedores`, verás el gestor de proveedores para aprobar y administrar registros.