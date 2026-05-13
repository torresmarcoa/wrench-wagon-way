## Plan: Chat de Ayuda en vivo (cliente ↔ soporte humano)

Construir un chat en tiempo real dentro de la app, donde el usuario abre una conversación de soporte desde el botón "Chat Ayuda" de `/emergencia`, y un agente con rol `admin` la responde desde un panel interno. Usa la base de datos y Realtime que ya tenemos (sin servicios externos).

### 1. Base de datos (nueva migración)

Dos tablas nuevas:

- `support_conversations`
  - `client_id` (uuid, dueño de la conversación)
  - `status` ('open' | 'closed')
  - `subject` (texto corto opcional, ej. "SOS")
  - `last_message_at`, `created_at`

- `support_messages`
  - `conversation_id` (fk a support_conversations)
  - `sender_id` (uuid)
  - `sender_role` ('client' | 'agent' | 'system')
  - `body` (texto)
  - `read_by_client_at`, `read_by_agent_at`, `created_at`

RLS:
- Cliente: ve y escribe solo en sus propias conversaciones/mensajes.
- Admin (`has_role(auth.uid(),'admin')`): ve y escribe en todas.
- Realtime habilitado en ambas tablas (`ALTER PUBLICATION supabase_realtime ADD TABLE ...`).

Índices: `(client_id, status)`, `(conversation_id, created_at)`.

### 2. Pantalla cliente: `/ayuda`

Nueva ruta `/ayuda` (`src/pages/SupportChat.tsx`):
- Al entrar, busca o crea una conversación abierta del usuario.
- Lista de mensajes (burbujas estilo iMessage, agente a la izquierda, cliente a la derecha).
- Input fijo abajo con `Textarea` + botón enviar.
- Suscripción Realtime a `support_messages` filtrada por `conversation_id`.
- Indicador "Soporte está en línea" (heurística: hay admin con sesión activa o estado simple).
- Mensaje de sistema inicial: "Hola, un agente te atenderá en breve. Promedio < 8 min."

Conectar el botón **"Chat Ayuda"** de `/emergencia` para que navegue a `/ayuda`.

### 3. Panel agente: `/admin/soporte`

Nueva ruta protegida por rol admin (`src/pages/AdminSupport.tsx`):
- Sidebar con conversaciones abiertas (orden por `last_message_at`).
- Vista de detalle con los mismos componentes de mensajería.
- Botón "Cerrar conversación".
- Realtime para que entren conversaciones y mensajes nuevos sin recargar.

Acceso desde `AdminDashboard` con un enlace nuevo "Soporte en vivo".

### 4. Notificaciones

- Insertar en `notifications` cuando un agente responde y el cliente no está en `/ayuda` (badge en el icono de Perfil/Chat).
- Toast con `sonner` si llega un mensaje nuevo estando en otra ruta.

### 5. Detalles UX

- Auto-scroll al final al recibir mensajes.
- Estado vacío amable cuando aún no hay agente.
- Botón "Llamar 911" siempre visible en la cabecera del chat por seguridad.
- Soporte para modo oscuro (usa tokens semánticos existentes).

### 6. Archivos afectados

Nuevos:
- `supabase/migrations/<timestamp>_support_chat.sql`
- `src/pages/SupportChat.tsx`
- `src/pages/AdminSupport.tsx`
- `src/lib/support.ts` (helpers: `getOrCreateConversation`, `sendMessage`, `subscribeMessages`)

Editados:
- `src/App.tsx` (rutas `/ayuda` y `/admin/soporte`)
- `src/pages/Emergency.tsx` (botón Chat Ayuda → `/ayuda`)
- `src/pages/AdminDashboard.tsx` (link al panel de soporte)

### Notas

- No requiere API keys externas ni costos extra.
- Si en el futuro no hay agentes disponibles, podemos añadir un fallback con IA (Lovable AI) que responda mientras llega un humano — fácil de injertar después porque la estructura ya queda lista.
