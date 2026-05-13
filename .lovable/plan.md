# Separar el soporte en vivo del panel de administración

Hoy `/admin/soporte` requiere ser admin. Vamos a crear un equipo de **agentes de soporte** independiente: el admin solo administra (incluido dar de alta/baja agentes) y los empleados de soporte tienen su propia entrada y panel.

## Cambios principales

### 1. Nuevo rol `agente`
- Agregar el valor `agente` al enum `app_role` (junto a `cliente`, `proveedor`, `admin`).
- Solo el admin puede asignar/revocar este rol (RLS ya protege `user_roles` con `Admins manage roles`).
- El admin **no** podrá auto-asignárselo desde el signup público (la policy actual ya bloquea cualquier rol distinto de cliente/proveedor en el alta — lo dejamos así).

### 2. Acceso de agentes
- Nueva ruta pública **`/soporte/login`**: pantalla de login dedicada (email + contraseña). Branding "Equipo Libra · Soporte". Sin opción de signup.
- Tras login, si el usuario tiene rol `agente` (o `admin` como respaldo de emergencia) → redirige a `/soporte`. Si no, mensaje "Tu cuenta no tiene acceso al panel de soporte".
- El login normal de clientes/proveedores en `/auth` queda intacto.

### 3. Panel de soporte propio
- Mover el contenido actual de `/admin/soporte` a **`/soporte`** (renombrar `AdminSupport.tsx` → `SupportAgentDesk.tsx`).
- Permitir acceso a `agente` **y** `admin` (admin entra solo como respaldo).
- Mantener todo lo ya construido: plantillas rápidas, typing, visto, sonido, badge, notificaciones.
- Header propio (logo + nombre del agente + botón cerrar sesión), sin el botón "back a /admin".

### 4. Gestión de agentes desde Admin
- Nueva pantalla **`/admin/agentes`**: lista de usuarios con rol `agente`, buscador por email/teléfono, botón "Promover a agente" (busca usuario por email) y "Revocar".
- Reemplazar en `/admin` el botón "Soporte en vivo" por **"Equipo de soporte"** que lleva a `/admin/agentes`. El admin ya no entra al chat por defecto (puede ir a `/soporte` manualmente si necesita cubrir un turno).

### 5. RLS de soporte
- Actualizar las policies de `support_conversations` y `support_messages` para que también acepten `has_role(auth.uid(), 'agente')` además de `'admin'`.
- Igual en el bucket `support-attachments` (lectura/borrado por agentes).

## Detalles técnicos

**Migración SQL:**
```sql
-- 1. Agregar valor al enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'agente';

-- 2. Reescribir policies de support_* para incluir agente
DROP POLICY "Clients view own conversations" ON public.support_conversations;
CREATE POLICY "Clients and staff view conversations" ON public.support_conversations
  FOR SELECT TO authenticated
  USING (auth.uid() = client_id
         OR has_role(auth.uid(), 'admin')
         OR has_role(auth.uid(), 'agente'));

DROP POLICY "Admins update conversations" ON public.support_conversations;
CREATE POLICY "Staff update conversations" ON public.support_conversations
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin')
         OR has_role(auth.uid(), 'agente')
         OR auth.uid() = client_id);

-- support_messages: SELECT y INSERT (rol agent en mensaje) deben aceptar agente
-- Storage policies: idem
```

**Nuevos/renombrados archivos:**
- `src/pages/SupportLogin.tsx` — login dedicado.
- `src/pages/SupportAgentDesk.tsx` — antes `AdminSupport.tsx`, gating por `agente|admin`.
- `src/pages/AdminAgents.tsx` — gestión de agentes (lista, promover por email, revocar).
- `src/App.tsx` — rutas: `/soporte/login`, `/soporte`, `/admin/agentes`. Eliminar `/admin/soporte`.
- `src/pages/AdminDashboard.tsx` — cambiar tarjeta "Soporte en vivo" → "Equipo de soporte" → `/admin/agentes`.
- `src/pages/Emergency.tsx` y cualquier link a `/admin/soporte` → ya iba a `/ayuda` (cliente), no se toca.

**Promover agente (server-safe):**
- El admin escribe el email; hacemos `SELECT id FROM auth.users WHERE email = ?` desde una **función `security definer`** `find_user_by_email(text) RETURNS uuid` (solo ejecutable si el caller es admin), y luego insertamos en `user_roles`. Esto evita exponer la tabla `auth.users`.

## Lo que NO cambia
- Flujo del cliente en `/ayuda` (chat) — intacto.
- Plantillas, typing, visto, sonido, badge — se conservan dentro del nuevo `/soporte`.
- Roles `cliente` y `proveedor` y sus pantallas — intactos.
