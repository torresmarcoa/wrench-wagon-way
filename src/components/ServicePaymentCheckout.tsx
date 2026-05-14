import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { supabase } from "@/integrations/supabase/client";
import { useMemo } from "react";

interface Props {
  serviceKey: string;
  requestId?: string;
  providerId?: string;
  returnUrl: string;
  overrideAmountCents?: number;
}

export function ServicePaymentCheckout(props: Props) {
  const options = useMemo(() => ({
    fetchClientSecret: async (): Promise<string> => {
      const { data, error } = await supabase.functions.invoke("create-service-checkout", {
        body: { ...props, environment: getStripeEnvironment() },
      });
      if (error || !data?.clientSecret) {
        throw new Error(error?.message || data?.error || "No se pudo iniciar el cobro");
      }
      return data.clientSecret;
    },
  }), [props.serviceKey, props.requestId, props.providerId, props.returnUrl, props.overrideAmountCents]);

  return (
    <div id="checkout">
      <EmbeddedCheckoutProvider stripe={getStripe()} options={options}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
