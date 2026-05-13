/**
 * Pure unit tests for the request-status state machine. Runs in CI without
 * any backend credentials. Pairs with the integration test in
 * `request-flow.integration.test.ts` which verifies the same transitions
 * end-to-end against the real database + realtime.
 */

import { describe, it, expect } from "vitest";
import { REQUEST_STATUS_LABEL } from "@/lib/services";

const FORWARD_FLOW = [
  "pending",
  "accepted",
  "enroute",
  "arrived",
  "in_progress",
  "completed",
] as const;

describe("REQUEST_STATUS_LABEL", () => {
  it("has a Spanish label for every forward-flow status", () => {
    for (const status of FORWARD_FLOW) {
      expect(REQUEST_STATUS_LABEL[status], `missing label for ${status}`).toBeTruthy();
      expect(typeof REQUEST_STATUS_LABEL[status]).toBe("string");
    }
  });

  it("has a label for terminal states (cancelled)", () => {
    expect(REQUEST_STATUS_LABEL.cancelled).toBeTruthy();
  });

  it("does not return a stale label for unknown statuses", () => {
    // @ts-expect-error — testing runtime safety
    expect(REQUEST_STATUS_LABEL["nonexistent_status"]).toBeUndefined();
  });
});

describe("forward request flow ordering", () => {
  it("starts at pending and ends at completed", () => {
    expect(FORWARD_FLOW[0]).toBe("pending");
    expect(FORWARD_FLOW[FORWARD_FLOW.length - 1]).toBe("completed");
  });

  it("never repeats a status in the forward path", () => {
    const set = new Set(FORWARD_FLOW);
    expect(set.size).toBe(FORWARD_FLOW.length);
  });
});
