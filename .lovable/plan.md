# Restaurar role switcher y flechas de regreso

## Problema
- El `AppHeader` ya tiene el `RoleSwitcher`, pero el panel `/admin` usa su propio header (`AdminLayout`) que no lo incluye, así que al entrar al admin desaparece el botón para alternar entre Cliente / Proveedor / Admin.
- La flecha de regreso (`back`) en `AppHeader` solo se muestra si la página la pide explícitamente, y casi ninguna lo hace, así que el usuario no tiene forma de volver desde subpáginas.

## Cambios

### 1. `src/components/admin/AdminLayout.tsx`
- Importar `RoleSwitcher` y, en rutas anidadas, un botón "volver" cuando no estemos en `/admin` raíz.
- En el header del admin, agregar a la derecha:
  - Botón flecha ← (solo si `pathname !== "/admin"`) que navega a `/admin`.
  - `<RoleSwitcher />` antes del `PaymentTestModeBanner`, para que el usuario pueda cambiar de rol sin salir del panel.

### 2. `src/components/AppHeader.tsx`
- Cambiar el comportamiento de `back` para que sea **mostrado por defecto** en todas las páginas que usen `AppHeader`, salvo cuando se pase explícitamente `back={false}`.
- Mantener compatibilidad: `back="/ruta"` sigue navegando a esa ruta; `back={true}` o sin definir → `history.back()` con fallback a `/`.
- Detalle técnico:
  ```tsx
  // back?: boolean | string  → default true
  export function AppHeader({ back = true, title }: AppHeaderProps = {}) {
    const showBack = back !== false;
    ...
  }
  ```
- Las páginas que ya pasan `back="/perfil"` u otras rutas siguen funcionando igual.
- En la home (`ClientHome`, `ProviderDashboard`, `AdminDashboard`) que usan su propio layout sin `AppHeader` no se ve afectado. Si alguna usa `AppHeader` siendo "raíz" se puede pasar `back={false}` (revisaré `ProviderDashboard`).

### 3. Verificación
- Revisar `ProviderDashboard.tsx` — si es página raíz del rol proveedor, pasar `back={false}` para no mostrar flecha innecesaria.
- Confirmar que el `RoleSwitcher` aparece tanto en `/perfil`, `/admin`, etc.
- Confirmar que la flecha funciona en `/perfil`, `/vehiculos`, `/historial`, `/admin/dispatch`, etc.

## Fuera de alcance
- No se tocan rutas, permisos ni lógica de negocio.
- No se rediseña el sidebar admin.
