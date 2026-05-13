# Tests

## Unit tests (run in CI by default)

```
bun run test
```

Covers pure logic that does not need a backend.

- `request-flow.unit.test.ts` — request status labels and forward-flow ordering.
- `example.test.ts` — sanity check.

## End-to-end integration tests (opt-in)

`request-flow.integration.test.ts` exercises the full request lifecycle
(create → accept → enroute → arrived → in_progress → completed) against
the **real** Lovable Cloud backend, including a Supabase Realtime subscription
to verify that the client receives every status update — i.e. that live
tracking actually works.

It is **skipped automatically** when credentials are not present, so CI
keeps passing.

### To enable

1. Create two test users in the project's auth (or use existing ones):
   - **Client** with role `cliente` in `user_roles`.
   - **Provider** with role `proveedor` in `user_roles` AND an approved row
     in `public.providers` (`status = 'approved'`, matching `user_id`).
2. Export the credentials before running tests:

```sh
export E2E_CLIENT_EMAIL=cliente.e2e@example.com
export E2E_CLIENT_PASSWORD=...
export E2E_PROVIDER_EMAIL=proveedor.e2e@example.com
export E2E_PROVIDER_PASSWORD=...

bun run test
```

The suite:

- Signs both users in with the public anon key (real RLS path).
- Subscribes the client to `service_requests` realtime BEFORE creating.
- Creates a request as the client, accepts it as the provider, walks it
  through every status transition.
- Asserts every transition produced a realtime event on the client side.
- Cleans up the request on teardown (cancels if not completed).

### What it does NOT cover

- Mapbox tile rendering (requires a real browser).
- The bottom-sheet drag gestures (UI-only — covered by manual QA).
- iOS Safari permission prompts (cannot be automated headlessly).

For those, use the live preview on a real device.
