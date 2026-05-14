# Arreglar el cambio de vista al alternar rol

## Problema

`RoleSwitcher` cambia el rol activo pero no redirige. Si estás en una ruta específica de un rol (ej. `/proveedor/registro`, `/proveedor`, `/admin/...`) y cambias a "cliente", la URL no cambia y se sigue mostrando la pantalla del rol anterior en vez de `ClientHome` (mapa + servicios).

`Index.tsx` (`/`) ya hace bien la decisión por rol — solo falta llevar al usuario ahí (o al home correspondiente) cuando cambia.

## Cambio

**`src/components/RoleSwitcher.tsx`**
- Importar `useNavigate` y `useLocation` de `react-router-dom`.
- En el `onClick` de cada rol:
  1. Llamar `setActiveRole(r)`.
  2. Navegar al home del rol seleccionado:
     - `cliente` → `/`
     - `proveedor` → `/proveedor`
     - `admin` → `/admin`
  3. No navegar si ya está en una ruta válida para ese rol (evita interrumpir si el usuario solo quería confirmar el rol activo). Heurística simple: si la ruta actual empieza con el prefijo del nuevo rol, no navegar; en otro caso, sí.
- Cerrar el dropdown (lo hace Radix automáticamente al hacer click en `DropdownMenuItem`).

## Detalles técnicos

```ts
const ROLE_HOME: Record<AppRole, string> = {
  cliente: "/",
  proveedor: "/proveedor",
  admin: "/admin",
};
const ROLE_PREFIX: Record<AppRole, string> = {
  cliente: "/",        // tratamiento especial: solo "/" cuenta como home
  proveedor: "/proveedor",
  admin: "/admin",
};
```

Lógica de navegación:
- `proveedor` / `admin`: navegar solo si `pathname` no empieza con el prefijo.
- `cliente`: navegar a `/` salvo que `pathname === "/"`.

## Fuera de alcance

- No tocar `AuthContext`, `Index.tsx`, ni rutas.
- No cambiar el contenido de `ClientHome` ni `ProviderRegistration`.
