import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { supabase } from "@/integrations/supabase/client";
import { useMemo } from "react";

interface Props {
  priceId: string;
  returnUrl: string;
}

export function MembershipCheckout({ priceId, returnUrl }: Props) {
  const options = useMemo(() => ({
    fetchClientSecret: async (): Promise<string> => {
      const { data, error } = await supabase.functions.invoke("create-membership-checkout", {
        body: { priceId, returnUrl, environment: getStripeEnvironment() },
      });
      if (error || !data?.clientSecret) {
        throw new Error(error?.message || data?.error || "No se pudo iniciar el cobro");
      }
      return data.clientSecret;
    },
  }), [priceId, returnUrl]);

  return (
    <div id="checkout">
      <EmbeddedCheckoutProvider stripe={getStripe()} options={options}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
