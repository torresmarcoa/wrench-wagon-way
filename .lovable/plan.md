## Cache busting, banner de entorno y detección de nueva versión

### 1. Versionado en build
- `vite.config.ts`: añadir `define: { __APP_VERSION__: JSON.stringify(<timestamp>-<short>) }` usando `Date.now()` en cada build.
- Plugin Vite inline `writeBundle()` que escribe `dist/version.json` con `{ version, builtAt }`. En dev sirve un valor estático "dev".
- `src/vite-env.d.ts`: declarar `__APP_VERSION__: string`.

### 2. Anti-cache de `index.html`
- Añadir en `<head>`:
  - `<meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate" />`
  - `<meta http-equiv="Pragma" content="no-cache" />`
  - `<meta http-equiv="Expires" content="0" />`
- Los assets ya tienen hash automático por Vite (no requiere cambios).

### 3. Hook `useVersionCheck`
- `src/hooks/use-version-check.ts`
- Lee `__APP_VERSION__` al cargar como versión "actual".
- Hace `fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })` cada 60 s y al evento `focus`/`visibilitychange`.
- Si la versión remota difiere y no es "dev", expone `{ updateAvailable: true, remoteVersion }`.

### 4. Utilidad de hard reload
- `src/lib/hard-reload.ts` con `hardReload()`:
  1. Desregistra todos los `serviceWorker` (`navigator.serviceWorker.getRegistrations()`).
  2. Vacía `caches.keys()` (Cache Storage API).
  3. Limpia flag de versión en `localStorage`.
  4. `window.location.reload()`.

### 5. Detección de entorno
- `src/lib/environment.ts` con `getEnvironment(): 'local' | 'preview' | 'production'`:
  - `localhost` o `127.0.0.1` → `local`
  - host contiene `id-preview--` → `preview`
  - resto → `production`

### 6. Banners (UI)
- `src/components/EnvBadge.tsx`: pill flotante esquina inferior izquierda (`fixed bottom-3 left-3 z-[60]`).
  - Local: gris. Preview: amarillo. Producción: oculto salvo si el usuario es admin (chequeo vía `useAuth().role === 'admin'` o `roles.includes('admin')`), en ese caso pill discreto verde "PROD".
  - Click expande popover con: entorno, versión actual, versión remota detectada, botón **Recargar** (llama `hardReload()`).
- `src/components/UpdateAvailableBanner.tsx`: banner sticky superior `fixed top-0 inset-x-0 z-[70]` cuando `updateAvailable === true`. Mensaje "Hay una nueva versión disponible" + botón **Actualizar** (= `hardReload()`) + botón cerrar (oculta hasta nueva detección). Visible para todos los usuarios (no solo admins) porque arregla bug de versión vieja.

### 7. Montaje global
- `src/App.tsx`: montar `<UpdateAvailableBanner />` y `<EnvBadge />` dentro del provider de auth, fuera del `<Routes>`, para que aparezcan en cualquier ruta.

### Resultado
- Assets siempre frescos (hash de Vite).
- `index.html` no se cachea agresivamente.
- Detección automática cada minuto + al volver al tab: si publicaste una nueva versión, todos los usuarios ven el banner "Actualizar" → click → recarga limpia (SW + caches borrados).
- Admins y desarrolladores ven siempre en qué entorno están y pueden forzar recarga con un click.
- Usuarios finales en producción no ven el badge de entorno.
