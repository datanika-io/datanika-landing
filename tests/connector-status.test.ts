/**
 * Per-connector nightly status — core#1777 landing display.
 *
 * Invariants:
 * - a fetch failure falls back to the committed copy and does not throw
 * - JSON older than 48 hours renders "status unknown", never "passed"
 * - the committed copy contains no secret material
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";
import {
  displayFor,
  isStale,
  loadConnectorStatus,
  renderStatusLine,
  validatePayload,
  STALE_AFTER_MS,
  type ConnectorStatusPayload,
} from "../src/data/connector-status";
import fallback from "../src/data/connector-status.fallback.json";
import { connectors } from "../src/data/connectors";

const ROOT = resolve(__dirname, "..");
const FALLBACK_PATH = resolve(ROOT, "src/data/connector-status.fallback.json");

const SECRET_NEEDLES = [
  "password",
  "secret",
  "api_key",
  "apikey",
  "token",
  "credential",
  "private_key",
  "AWS_",
  "PADDLE_",
];

function freshPayload(overrides: Partial<ConnectorStatusPayload> = {}): ConnectorStatusPayload {
  const base = structuredClone(fallback) as ConnectorStatusPayload;
  return { ...base, ...overrides, connectors: overrides.connectors ?? base.connectors };
}

describe("connector-status loader", () => {
  it("the committed fallback is a valid published payload", () => {
    expect(() => validatePayload(fallback)).not.toThrow();
    expect(fallback.run_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Object.keys(fallback.connectors).length).toBeGreaterThan(0);
  });

  it("every marketed connector slug is present in the committed fallback", () => {
    for (const connector of connectors) {
      expect(fallback.connectors, connector.slug).toHaveProperty(connector.slug);
    }
  });

  it("a failed fetch uses the committed copy and does not throw", async () => {
    const snapshot = await loadConnectorStatus({
      fetchImpl: async () => {
        throw new Error("network down");
      },
      now: new Date("2026-12-27T12:00:00Z"),
    });
    expect(snapshot.source).toBe("fallback");
    expect(snapshot.payload.run_date).toBe(fallback.run_date);
    expect(snapshot.payload.generated_at).toBe(fallback.generated_at);
  });

  it("an HTTP error uses the committed copy and does not throw", async () => {
    const snapshot = await loadConnectorStatus({
      fetchImpl: async () => new Response("nope", { status: 503 }),
      now: new Date("2026-12-27T12:00:00Z"),
    });
    expect(snapshot.source).toBe("fallback");
  });

  it("malformed live JSON uses the committed copy and does not throw", async () => {
    const snapshot = await loadConnectorStatus({
      fetchImpl: async () =>
        new Response(JSON.stringify({ schema: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      now: new Date("2026-12-27T12:00:00Z"),
    });
    expect(snapshot.source).toBe("fallback");
  });

  it("a body that stalls after headers falls back instead of hanging", async () => {
    const snapshot = await loadConnectorStatus({
      fetchTimeoutMs: 30,
      fetchImpl: async (_url, init) =>
        ({
          ok: true,
          status: 200,
          json: () =>
            new Promise((_, reject) => {
              const signal = init?.signal;
              if (!signal) {
                reject(new Error("missing abort signal"));
                return;
              }
              if (signal.aborted) {
                reject(new DOMException("Aborted", "AbortError"));
                return;
              }
              signal.addEventListener("abort", () => {
                reject(new DOMException("Aborted", "AbortError"));
              });
            }),
        }) as Response,
      now: new Date("2026-12-27T12:00:00Z"),
    });
    expect(snapshot.source).toBe("fallback");
    expect(snapshot.payload.run_date).toBe(fallback.run_date);
  });

  it("forceFail uses the committed copy without calling fetch", async () => {
    let called = 0;
    const snapshot = await loadConnectorStatus({
      forceFail: true,
      fetchImpl: async () => {
        called += 1;
        throw new Error("fetch should not run");
      },
      now: new Date("2026-12-27T12:00:00Z"),
    });
    expect(called).toBe(0);
    expect(snapshot.source).toBe("fallback");
  });
});

describe("connector-status stale rule", () => {
  it("data older than 48 hours is stale", () => {
    const generated = "2026-12-24T09:58:26+00:00";
    const now = new Date("2026-12-27T12:00:00Z");
    expect(now.getTime() - Date.parse(generated)).toBeGreaterThan(STALE_AFTER_MS);
    expect(isStale(generated, now)).toBe(true);
  });

  it("data younger than 48 hours is not stale", () => {
    expect(isStale("2026-12-27T09:58:26+00:00", new Date("2026-12-27T12:00:00Z"))).toBe(false);
  });

  it("stale JSON renders status unknown, never passed — even when the file says passed", async () => {
    const stale = freshPayload({
      generated_at: "2026-12-20T09:58:26+00:00",
      run_date: "2026-12-20",
    });
    expect(stale.connectors.hubspot.status).toBe("passed");

    const snapshot = await loadConnectorStatus({
      fetchImpl: async () =>
        new Response(JSON.stringify(stale), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      now: new Date("2026-12-27T12:00:00Z"),
    });
    expect(snapshot.stale).toBe(true);

    const display = displayFor(snapshot, "hubspot");
    const line = renderStatusLine(display);
    expect(display.status).toBe("unknown");
    expect(display.label).toBe("status unknown");
    expect(display.label).not.toBe("passed");
    expect(line).toContain("unknown");
    expect(line).not.toMatch(/Nightly status: passed/);
    expect(line).toContain("measured 2026-12-20");
  });

  it("fresh passed JSON still renders passed", async () => {
    const snapshot = await loadConnectorStatus({
      fetchImpl: async () =>
        new Response(JSON.stringify(freshPayload()), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      now: new Date(Date.parse(fallback.generated_at) + 60 * 60 * 1000),
    });
    expect(snapshot.stale).toBe(false);
    const display = displayFor(snapshot, "hubspot");
    expect(display.status).toBe(fallback.connectors.hubspot.status);
    expect(display.label).toBe(fallback.connectors.hubspot.status);
  });
});

describe("connector-status fallback contains no secrets", () => {
  it("the committed JSON has none of the secret needles", () => {
    const raw = readFileSync(FALLBACK_PATH, "utf-8").toLowerCase();
    for (const needle of SECRET_NEEDLES) {
      expect(raw, needle).not.toContain(needle.toLowerCase());
    }
  });
});
