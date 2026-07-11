## Nuevo servicio: Funeraria (asistencia funeraria)

Se agrega como servicio principal en la vista del cliente, en la posición justo después de **Combustible**, con ícono propio (🕊️ `Church` de lucide) y color diferenciado. Sigue el mismo patrón de los demás servicios (tarjeta en el home, sheet de detalle, flujo de solicitud, seguimiento, historial).

### Funciones sugeridas dentro del servicio

Elegí funciones que aportan valor real en un momento sensible y encajan con lo que ya sabe hacer LIBRA (despacho + acompañamiento + red de proveedores):

1. **Asistencia inmediata 24/7** — botón para pedir contacto de un asesor funerario en minutos (mismo motor de despacho que grúa/abogado).
2. **Coordinación de traslado** — solicitud del traslado del ser querido desde el lugar del deceso (hogar, hospital, vía pública) hasta la funeraria; reutiliza el picker de origen/destino y el mapa en vivo.
3. **Selección de paquete funerario** — 3 paquetes (Básico, Tradicional, Premium) con precio estimado, lo incluido, y opción de cotización personalizada. Reutiliza el patrón visual de `CotizarPlan` / `LegalCatalog`.
4. **Trámites y documentos** — checklist guiada (acta de defunción, permisos SSA, traslado interestatal) con opción de que un asesor los gestione por el cliente.
5. **Guía de primeros pasos** — pantalla informativa breve con qué hacer en las primeras 2 horas (a quién llamar, qué documentos reunir), estilo del `HelpCenter`.
6. **Beneficio de membresía** — si el usuario tiene plan activo (`useMembership`), se muestra un descuento visible en el paquete (ej. 10–15 %) y coordinación prioritaria.
7. **Contacto directo con asesor** — botón de llamada al `SUPPORT_PHONE_TEL` y apertura de chat en `SupportChat` con asunto pre-cargado "Asistencia funeraria".

Todo el flujo permanece del lado del cliente; no toca vistas de proveedor ni admin salvo que el request se despache igual que los demás (aparece automáticamente en dispatch/servicios porque usa `service_requests`).

### Ubicación en la UI

- Home del cliente (`ClientHome` + `ClientHome.SheetContent`): la tarjeta "Funeraria" aparece entre "Combustible" y "Batería".
- Detalle: nueva ruta `/servicio/funeraria` que muestra descripción, ETA, tarifa base y los 4 pasos.
- Solicitud: nueva ruta `/request/funeraria` con un wizard ligero (tipo `RequestAmbulanciaWizard`): ubicación → tipo de asistencia (traslado / paquete / trámites / asesoría) → datos del contacto → confirmación.

### Cambios técnicos

- **Base de datos** (migración): agregar `'funeraria'` al enum `public.provider_type` para que `service_requests.service_type` acepte el nuevo valor. No requiere tablas nuevas.
- **`src/lib/services.ts`**:
  - Añadir `"funeraria"` al union `ServiceType`.
  - Insertar el objeto en `SERVICES` justo después de `combustible` con: `label: "Funeraria"`, `icon: Church`, `color: "bg-svc-funeral"`, `baseFee` y `perKm` conservadores, `etaMin/Max` 15/40, 4 `steps`.
  - Extender `serviceKeyFor` con `case "funeraria": return "funeraria_basica"` (opcional, para cobro Stripe futuro).
- **`src/index.css`**: nuevo token `--svc-funeral` (tono neutro-morado sobrio, ej. `250 20% 42%`) y la clase `bg-svc-funeral` en `tailwind.config.ts` (siguiendo el patrón existente de `bg-svc-*`).
- **Rutas** (`src/App.tsx`): añadir `/servicio/funeraria` (reutiliza `ServiceDetail`) y `/request/funeraria` (nuevo componente `RequestFuneraria`).
- **Nuevo archivo** `src/pages/RequestFuneraria.tsx`: wizard basado en el patrón de `RequestAmbulanciaWizard`, con el paso extra "tipo de asistencia" (traslado / paquete / trámites / asesoría) y opción de mostrar los 3 paquetes.
- **`ClientHome.SheetContent.tsx`**: el nuevo servicio se renderiza automáticamente al iterar `SERVICES`, sólo hay que confirmar el orden.
- **i18n** (`src/i18n/locales/es.json` y `en.json`): añadir claves si existen strings específicos (`services.funeraria.*`); si el copy vive en `services.ts`, no hace falta.

### Fuera de alcance

- No se modifican vistas de proveedor ni admin (más allá de que el nuevo `service_type` aparecerá en las listas existentes de forma automática).
- No se integran pagos reales de paquetes en esta iteración; sólo se muestra el precio estimado y el botón de cotización.
- No se crean tablas nuevas para paquetes: los 3 paquetes viven como constantes en el archivo del wizard y se pueden mover a `pricing_config` más adelante.

### Preguntas rápidas antes de construir

Si tienes preferencia, dímelo y ajusto el plan; si no, avanzo con lo propuesto:

- ¿Los 3 paquetes (Básico / Tradicional / Premium) están bien o prefieres sólo "Traslado" + "Asesoría" para empezar más simple?
- ¿Descuento de membresía sugerido: **10 %** para Basic/Plata y **15 %** para Premium/Oro?
