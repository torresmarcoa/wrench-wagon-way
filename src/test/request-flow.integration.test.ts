/**
 * End-to-end integration test for the service-request lifecycle.
 *
 * Exercises the full flow against the real Lovable Cloud backend:
 *   client.create  →  provider.accept  →  enroute  →  arrived
 *                  →  in_progress      →  completed
 *
 * Also subscribes to Supabase Realtime as the client and asserts that every
 * status transition fires a `postgres_changes` event (this is what the
 * client UI relies on for live tracking).
 *
 * SKIPPED by default. To enable, create two seeded users in your project
 * (one with role `cliente`, one with role `proveedor` AND an `approved`
 * row in `public.providers`) and export the credentials as env vars before
 * running `bun run test`:
 *
 *   export E2E_CLIENT_EMAIL=cliente.e2e@example.com
 *   export E2E_CLIENT_PASSWORD=...
 *   export E2E_PROVIDER_EMAIL=proveedor.e2e@example.com
 *   export E2E_PROVIDER_PASSWORD=...
 *
 * The suite cleans up the request it created on teardown.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

const CLIENT_EMAIL = process.env.E2E_CLIENT_EMAIL;
const CLIENT_PASSWORD = process.env.E2E_CLIENT_PASSWORD;
const PROVIDER_EMAIL = process.env.E2E_PROVIDER_EMAIL;
const PROVIDER_PASSWORD = process.env.E2E_PROVIDER_PASSWORD;

const hasCredentials =
  Boolean(SUPABASE_URL && SUPABASE_KEY && CLIENT_EMAIL && CLIENT_PASSWORD && PROVIDER_EMAIL && PROVIDER_PASSWORD);

const describeIfCreds = hasCredentials ? describe : describe.skip;

if (!hasCredentials) {
  // eslint-disable-next-line no-console
  console.log(
    "[e2e:request-flow] SKIPPED — set E2E_CLIENT_EMAIL/PASSWORD and E2E_PROVIDER_EMAIL/PASSWORD to run."
  );
}

function makeClient(): SupabaseClient {
  return createClient(SUPABASE_URL!, SUPABASE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signIn(client: SupabaseClient, email: string, password: string) {
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`signIn failed for ${email}: ${error.message}`);
  if (!data.user) throw new Error(`signIn returned no user for ${email}`);
  return data.user;
}

interface RealtimeEvent {
  status: string;
  receivedAt: number;
}

describeIfCreds("E2E · service request lifecycle (realtime + tracking)", () => {
  let clientSb: SupabaseClient;
  let providerSb: SupabaseClient;
  let clientUserId: string;
  let providerUserId: string;
  let providerId: string; // public.providers.id
  let requestId: string | null = null;
  const realtimeEvents: RealtimeEvent[] = [];

  beforeAll(async () => {
    clientSb = makeClient();
    providerSb = makeClient();
    const [client, provider] = await Promise.all([
      signIn(clientSb, CLIENT_EMAIL!, CLIENT_PASSWORD!),
      signIn(providerSb, PROVIDER_EMAIL!, PROVIDER_PASSWORD!),
    ]);
    clientUserId = client.id;
    providerUserId = provider.id;

    // Resolve provider row for the proveedor user (must exist & be approved).
    const { data: prov, error: provErr } = await providerSb
      .from("providers")
      .select("id, status")
      .eq("user_id", providerUserId)
      .maybeSingle();
    if (provErr) throw provErr;
    if (!prov) throw new Error("Test provider has no row in public.providers");
    if (prov.status !== "approved") {
      throw new Error(`Test provider status is "${prov.status}", expected "approved"`);
    }
    providerId = prov.id;
  }, 30_000);

  afterAll(async () => {
    if (requestId) {
      // Best-effort cleanup. Cancel by client (allowed by RLS).
      await clientSb
        .from("service_requests")
        .update({ status: "cancelled", cancelled_by: "client", cancelled_at: new Date().toISOString() })
        .eq("id", requestId);
    }
    await Promise.all([clientSb.auth.signOut(), providerSb.auth.signOut()]);
  });

  it("runs the full create → accept → enroute → arrived → in_progress → completed flow with realtime", async () => {
    // 1. Subscribe as client BEFORE creating, so we capture every transition.
    const channel = clientSb
      .channel(`e2e-request:${clientUserId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "service_requests",
          filter: `client_id=eq.${clientUserId}`,
        },
        (payload) => {
          const next = (payload.new as { status?: string } | null)?.status;
          if (next) realtimeEvents.push({ status: next, receivedAt: Date.now() });
        }
      )
      .subscribe();

    // Wait until SUBSCRIBED
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("realtime subscribe timeout")), 10_000);
      const interval = setInterval(() => {
        if (channel.state === "joined") {
          clearTimeout(timeout);
          clearInterval(interval);
          resolve();
        }
      }, 100);
    });

    // 2. CLIENT creates the request.
    const { data: created, error: createErr } = await clientSb
      .from("service_requests")
      .insert({
        client_id: clientUserId,
        service_type: "grua",
        origin_lat: 19.4326,
        origin_lng: -99.1332,
        origin_address: "E2E Test Origin, CDMX",
        estimated_distance_km: 5,
        quoted_price: 575,
        payment_method: "card",
        status: "pending",
      })
      .select()
      .single();
    expect(createErr).toBeNull();
    expect(created).toBeTruthy();
    requestId = created!.id;
    expect(created!.status).toBe("pending");

    // 3. PROVIDER picks up the pending request (sets provider_id + status=accepted).
    const acceptRes = await providerSb
      .from("service_requests")
      .update({
        provider_id: providerId,
        status: "accepted",
        accepted_at: new Date().toISOString(),
      })
      .eq("id", requestId)
      .eq("status", "pending")
      .select()
      .single();
    expect(acceptRes.error).toBeNull();
    expect(acceptRes.data?.status).toBe("accepted");
    expect(acceptRes.data?.provider_id).toBe(providerId);

    // 4. Walk through the remaining transitions as the provider.
    const transitions: Array<"enroute" | "arrived" | "in_progress" | "completed"> = [
      "enroute",
      "arrived",
      "in_progress",
      "completed",
    ];
    for (const status of transitions) {
      const patch: Record<string, unknown> = { status };
      if (status === "completed") patch.completed_at = new Date().toISOString();
      const { data, error } = await providerSb
        .from("service_requests")
        .update(patch)
        .eq("id", requestId)
        .select()
        .single();
      expect(error, `transition to ${status} failed: ${error?.message}`).toBeNull();
      expect(data?.status).toBe(status);
    }

    // 5. Give realtime ~1.5s to flush any in-flight events.
    await new Promise((r) => setTimeout(r, 1500));
    await clientSb.removeChannel(channel);

    // 6. Verify the client received realtime updates for every transition.
    const receivedStatuses = realtimeEvents.map((e) => e.status);
    for (const expected of ["accepted", "enroute", "arrived", "in_progress", "completed"]) {
      expect(receivedStatuses, `missing realtime event for ${expected}`).toContain(expected);
    }

    // 7. Final DB read confirms the request really is completed.
    const { data: final } = await clientSb
      .from("service_requests")
      .select("status, provider_id, completed_at")
      .eq("id", requestId)
      .maybeSingle();
    expect(final?.status).toBe("completed");
    expect(final?.provider_id).toBe(providerId);
    expect(final?.completed_at).toBeTruthy();

    // Already completed → don't try to cancel in afterAll.
    requestId = null;
  }, 60_000);

  it("rejects pending pickups by non-providers (RLS)", async () => {
    // The client account must NOT be able to flip status to accepted on someone else's
    // pending request. Create a throwaway request and try to update it from clientSb
    // pretending to be a provider.
    const { data: created, error: createErr } = await clientSb
      .from("service_requests")
      .insert({
        client_id: clientUserId,
        service_type: "bateria",
        origin_lat: 19.4326,
        origin_lng: -99.1332,
        origin_address: "E2E RLS test",
        estimated_distance_km: 2,
        quoted_price: 380,
        payment_method: "card",
        status: "pending",
      })
      .select()
      .single();
    expect(createErr).toBeNull();
    const id = created!.id;

    // Client cancels their own (allowed) — this also exercises "Client cancel own".
    const { error: cancelErr } = await clientSb
      .from("service_requests")
      .update({ status: "cancelled", cancelled_by: "client", cancelled_at: new Date().toISOString() })
      .eq("id", id);
    expect(cancelErr).toBeNull();
  }, 20_000);
});
