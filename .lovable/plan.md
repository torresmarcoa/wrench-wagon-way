## Programa de Lealtad — Backend real

Hoy `/lealtad` muestra puntos, niveles, recompensas y actividad **hardcodeados**. El plan los conecta a tablas reales con RLS, gana puntos automáticamente al completar servicios y permite canjear recompensas.

### 1. Esquema de base de datos (1 migración)

Tablas nuevas en `public`:

- **`loyalty_accounts`** — una fila por usuario
  - `user_id` (PK, FK lógico a `auth.users`)
  - `points_balance` int default 0
  - `lifetime_points` int default 0
  - `tier` text default `'bronce'` (bronce / plata / oro)
- **`loyalty_transactions`** — historial (gana/canje/ajuste)
  - `user_id`, `delta` int, `kind` text (`earned`|`redeemed`|`adjustment`),
    `source` text, `request_id` uuid null, `reward_id` uuid null, `description` text
- **`loyalty_rewards`** — catálogo de recompensas canjeables
  - `key`, `title`, `description`, `cost_points` int, `icon` text, `active` bool
- **`loyalty_redemptions`** — canjes realizados
  - `user_id`, `reward_id`, `points_spent`, `status` (`pending`|`fulfilled`|`cancelled`),
    `fulfilled_at`

Todas con `id`, `created_at`, GRANTs estándar (`authenticated` + `service_role`; `loyalty_rewards` también `anon` SELECT activo), RLS:

- `loyalty_accounts`, `loyalty_transactions`, `loyalty_redemptions`: el usuario lee/inserta lo suyo; admins gestionan todo. Sólo `service_role`/admin pueden hacer UPDATE (evita que el cliente se suba puntos).
- `loyalty_rewards`: lectura para autenticados, admin maneja.

Helpers SQL:

- Función `public.compute_loyalty_tier(points int)` → `text` (bronce <500, plata 500‑1499, oro ≥1500).
- Trigger `BEFORE INSERT` en `loyalty_transactions` que actualiza `points_balance`, `lifetime_points` y `tier` de `loyalty_accounts` atómicamente (crea la fila si no existe).
- Trigger en `service_requests` que cuando `status` pasa a `completed` inserta una transacción `earned` con `delta = floor(final_price / 10)` (1 pt / $10 MXN, regla base del nivel Bronce — la multiplicación por tier se hace en el trigger usando el tier actual).

Seed de `loyalty_rewards` con las 3 recompensas actuales (Batería 1500 pts, Descuento 800 pts, Grúa gratis 1200 pts — valores ajustables después).

### 2. Edge function `redeem-loyalty-reward`

`POST { reward_id }` — valida JWT, lee la recompensa, comprueba saldo, inserta transacción `redeemed` (delta negativo) + redención. Devuelve nuevo saldo. Maneja error si no hay puntos suficientes.

### 3. Frontend (`src/pages/Loyalty.tsx`)

- Hook `useLoyalty()` con react‑query que trae cuenta, transacciones (últimas 10) y catálogo de recompensas en paralelo.
- Hero: muestra `points_balance` real, barra de progreso al siguiente tier (calculada en cliente).
- Tarjetas de tiers: marca "Nivel actual" según `tier` del usuario.
- Sección Canjear: botones llaman a la edge function, con estados de carga/disabled si no alcanzan los puntos, y toasts de éxito/error consistentes con el resto de la app (`sonner`).
- Actividad reciente: lee de `loyalty_transactions` con íconos por `kind`/`source`.
- Skeleton mientras carga, mensaje vacío si no hay transacciones.

### Detalles técnicos

```text
service_requests.completed → trigger → loyalty_transactions(earned)
                                           → trigger → loyalty_accounts (balance + tier)

Cliente "Canjear" → invoke redeem-loyalty-reward
                       ├─ valida saldo
                       ├─ insert loyalty_transactions(redeemed, -cost)
                       └─ insert loyalty_redemptions(pending)
```

Sin cambios en `Profile`, `ClientHome`, ni en pagos/notificaciones. Sólo se toca `src/pages/Loyalty.tsx` y se añade un hook nuevo bajo `src/hooks/`.
