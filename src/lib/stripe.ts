import { loadStripe, Stripe } from "@stripe/stripe-js";

export type StripeEnv = "sandbox" | "live";

// Kill-switch: Stripe is currently DISABLED across the app.
// All Stripe code paths remain intact; flip this to `true` to re-enable.
export const STRIPE_ENABLED = false;

const clientToken = import.meta.env.VITE_PAYMENTS_CLIENT_TOKEN as string | undefined;
const environment: StripeEnv = clientToken?.startsWith("pk_test_") ? "sandbox" : "live";

let stripePromise: Promise<Stripe | null> | null = null;

export function isStripeEnabled(): boolean {
  return STRIPE_ENABLED;
}

export function getStripe(): Promise<Stripe | null> {
  if (!STRIPE_ENABLED) return Promise.resolve(null);
  if (!stripePromise) {
    if (!clientToken) throw new Error("VITE_PAYMENTS_CLIENT_TOKEN is not set");
    stripePromise = loadStripe(clientToken);
  }
  return stripePromise;
}

export function getStripeEnvironment(): StripeEnv {
  return environment;
}

export function formatMoney(cents: number, currency = "MXN") {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(cents / 100);
}
