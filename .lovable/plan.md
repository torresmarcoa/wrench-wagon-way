
# Sistema de cobros LIBRA — Librador, Grúa, Ambulancia

## Resumen
- **Sin productos fijos** en el catálogo de Stripe. Todo el pricing es dinámico (`price_data`) calculado server-side por etapa de servicio.
- **Pre-autorización al confirmar** + **captura fragmentada en 2 o 4 etapas** según tipo de cliente.
- **LIBRA cobra 100%**, retiene comisión configurable por proveedor, paga al proveedor en lote (registro contable; el payout real será manual por ahora).
- **Descuentos dinámicos** según tipo de cliente (Persona Física / Moral) y reglas de cancelación.

---

## Decisiones técnicas clave (importante)

**Stripe NO permite múltiples capturas parciales sobre un mismo PaymentIntent.** Solo permite *una* captura (total o parcial) por PaymentIntent. Para cobrar en 2–4 etapas hay dos opciones reales:

1. **Múltiples PaymentIntents off-session** (recomendado): el cliente guarda su tarjeta en el primer checkout, y cada etapa dispara un nuevo cargo automático sobre la tarjeta guardada. Permite cobros independientes, facturación por etapa, evita reembolsos totales.
2. **Una sola pre-autorización + captura única al final**: más simple pero NO cumple tu requisito de facturación fragmentada.

**Voy con la opción 1.** El primer "checkout" es un Setup Session (registra la tarjeta) + cargo de la primera etapa. Las etapas siguientes son cargos server-side automáticos cuando el proveedor marca el avance.

---

## Tipos de cliente y splits de cobro

| Tipo cliente | # etapas | Split sugerido (configurable) |
|---|---|---|
| Persona Física | 2 | 50% al confirmar, 50% al completar |
| Persona Moral | 4 | 25% al confirmar, 25% en sitio, 25% en proceso, 25% al completar |

Los porcentajes y nombres de etapas se guardan en una tabla `pricing_rules` editable por admin.

---

## Cambios en base de datos

Tablas nuevas:
- **`pricing_config`** — precios base por servicio (`librador_crucero=1200`, etc.) editables por admin.
- **`discount_rules`** — descuentos por tipo cliente / motivo cancelación (porcentaje + condición).
- **`provider_commissions`** — comisión % por proveedor (editable por admin/super-admin), con histórico.
- **`payments`** — un registro por servicio: monto total, cliente, proveedor, comisión aplicada, estado.
- **`payment_stages`** — etapas de captura: `payment_id`, `stage_number`, `amount`, `status`, `stripe_payment_intent_id`, `captured_at`.
- **`payment_methods`** — tarjetas guardadas (Stripe Customer ID + payment_method_id por usuario).

Cambios a `profiles`:
- `client_type` enum (`persona_fisica` | `persona_moral`).
- `stripe_customer_id` text.

Cambios a `service_requests`:
- `payment_id` uuid → `payments(id)`.

Cambios a `providers`:
- `commission_pct` numeric default 15.0 (puede sobreescribir el global).

Cambios a `user_roles`:
- Agregar role `super_admin`.

RLS: cliente ve sus pagos; proveedor ve pagos de sus servicios; admin/super_admin gestionan comisiones y reglas.

---

## Edge Functions

1. **`create-service-checkout`** — el cliente confirma el servicio:
   - Calcula precio dinámico (base + descuentos por tipo cliente).
   - Crea/recupera Stripe Customer.
   - Abre Embedded Checkout en modo `setup` + cobro inmediato de la primera etapa (`price_data`).
   - Guarda `payment_methods` + `payments` + `payment_stages` (primera etapa = paid, resto = pending).

2. **`capture-payment-stage`** — disparada cuando el proveedor avanza el servicio:
   - Crea un PaymentIntent off-session sobre la tarjeta guardada.
   - Marca la etapa como capturada o failed.
   - Si falla: notifica admin + cliente, no bloquea el servicio.

3. **`refund-payment-stage`** — reembolso parcial de etapas no entregadas (cancelaciones).

4. **`payments-webhook`** — recibe `payment_intent.succeeded`, `payment_intent.payment_failed`, etc.

Todas usan `createStripeClient(env)` del shared utility con `verify_jwt = false`.

---

## UI

**Cliente:**
- Componente `<ServicePaymentCheckout />` reutilizable para los 3 servicios (librador, grúa, ambulancia).
- Pantalla de "Servicio completado" con desglose de las etapas cobradas.
- Sección "Métodos de pago" en perfil para gestionar tarjetas (portal de Stripe).
- Banner de modo prueba.

**Proveedor:**
- Cuando avanza el estado del servicio, se dispara automáticamente la captura de la siguiente etapa (sin UI extra).

**Admin / Super Admin:**
- Página `/admin/payments` con:
  - Editor de `pricing_config` (precios base).
  - Editor de `discount_rules`.
  - Editor de `provider_commissions` (por proveedor, con historial).
  - Tabla de `payments` con filtros y vista de etapas.

---

## Implementación por fases

**Fase 1 (este turno):** Schema completo + edge functions + checkout cliente para Librador + página admin de comisiones y precios.

**Fase 2:** Extender a Grúa y Ambulancia (mismo componente).

**Fase 3:** Reportes financieros, exportación, payouts a proveedores.

---

## Lo que NO incluye este plan

- **Payouts automáticos a proveedores** — por ahora solo registro contable; el pago real lo haces manual.
- **Facturación CFDI / SAT** — Stripe no emite facturas mexicanas; necesitarías integrar Facturapi u otro PAC en una fase posterior.
- **3DS / autenticación reforzada** — Stripe lo maneja automático, pero cargos off-session a veces requieren autenticación; el cliente recibirá email para autenticar si pasa.

¿Apruebo y arranco con Fase 1?
