/**
 * Public per-connector nightly smoke status — core#1777 landing display.
 *
 * At build time, fetches `connector-status.json` from the core orphan branch
 * `connector-status`. If the fetch fails (network, non-JSON, bad shape), falls
 * back to the checked-in snapshot at `./connector-status.fallback.json` and
 * the build continues. If `generated_at` is older than 48 hours, every
 * displayed status is "status unknown" — never a green `passed` from stale
 * data.
 *
 * Usage in an .astro page:
 *   import { getConnectorStatus, displayFor } from "../data/connector-status";
 *   const snapshot = await getConnectorStatus();
 *   const display = displayFor(snapshot, "hubspot");
 */

import fallback from "./connector-status.fallback.json";

export const CONNECTOR_STATUS_URL =
  "https://raw.githubusercontent.com/datanika-io/datanika-core/connector-status/connector-status.json";
export const STALE_AFTER_MS = 48 * 60 * 60 * 1000;
const USER_AGENT = "Datanika-Landing-Build/1.0 (+https://datanika.io)";
const FETCH_TIMEOUT_MS = 8000;

export const LIVE_STATUSES = ["passed", "failed", "unmeasured", "not-probed"] as const;
export type LiveStatus = (typeof LIVE_STATUSES)[number];
export type DisplayStatus = LiveStatus | "unknown";

export interface ConnectorStatusEntry {
  status: LiveStatus;
  probes_passed: number;
  probes_failed: number;
  probes_total: number;
  tracking?: string;
}

export interface ConnectorStatusPayload {
  schema: number;
  generated_at: string;
  run_date: string;
  head_sha: string;
  connectors: Record<string, ConnectorStatusEntry>;
}

export interface LoadedConnectorStatus {
  payload: ConnectorStatusPayload;
  source: "live" | "fallback";
  stale: boolean;
}

export interface ConnectorStatusDisplay {
  slug: string;
  status: DisplayStatus;
  label: string;
  measuredDate: string;
  stale: boolean;
  source: "live" | "fallback";
}

export interface LoadConnectorStatusOptions {
  fetchImpl?: typeof fetch;
  now?: Date;
  fallbackPayload?: unknown;
  forceFail?: boolean;
  fetchTimeoutMs?: number;
}

const EMPTY_STALE_PAYLOAD: ConnectorStatusPayload = {
  schema: 1,
  generated_at: "1970-01-01T00:00:00+00:00",
  run_date: "1970-01-01",
  head_sha: "",
  connectors: {},
};

function isLiveStatus(value: unknown): value is LiveStatus {
  return typeof value === "string" && (LIVE_STATUSES as readonly string[]).includes(value);
}

export function validatePayload(json: unknown): asserts json is ConnectorStatusPayload {
  if (json === null || typeof json !== "object") {
    throw new Error("payload is not an object");
  }
  const p = json as Record<string, unknown>;
  if (typeof p.schema !== "number") throw new Error("schema is not a number");
  if (typeof p.generated_at !== "string" || p.generated_at.length === 0) {
    throw new Error("generated_at is missing");
  }
  if (typeof p.run_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(p.run_date)) {
    throw new Error("run_date is missing or not YYYY-MM-DD");
  }
  if (typeof p.head_sha !== "string") throw new Error("head_sha is not a string");
  if (p.connectors === null || typeof p.connectors !== "object" || Array.isArray(p.connectors)) {
    throw new Error("connectors is not an object");
  }
  for (const [slug, raw] of Object.entries(p.connectors as Record<string, unknown>)) {
    if (raw === null || typeof raw !== "object") {
      throw new Error(`connectors.${slug} is not an object`);
    }
    const entry = raw as Record<string, unknown>;
    if (!isLiveStatus(entry.status)) {
      throw new Error(`connectors.${slug}.status is not a published status`);
    }
    for (const key of ["probes_passed", "probes_failed", "probes_total"] as const) {
      if (typeof entry[key] !== "number") {
        throw new Error(`connectors.${slug}.${key} is not a number`);
      }
    }
    if (entry.tracking !== undefined && typeof entry.tracking !== "string") {
      throw new Error(`connectors.${slug}.tracking is not a string`);
    }
  }
}

export function isStale(generatedAt: string, now: Date = new Date()): boolean {
  const t = Date.parse(generatedAt);
  if (Number.isNaN(t)) return true;
  return now.getTime() - t > STALE_AFTER_MS;
}

export function displayFor(
  snapshot: LoadedConnectorStatus,
  slug: string,
): ConnectorStatusDisplay {
  const measuredDate = snapshot.payload.run_date;
  if (snapshot.stale) {
    return {
      slug,
      status: "unknown",
      label: "status unknown",
      measuredDate,
      stale: true,
      source: snapshot.source,
    };
  }
  const entry = snapshot.payload.connectors[slug];
  if (!entry) {
    return {
      slug,
      status: "unknown",
      label: "status unknown",
      measuredDate,
      stale: false,
      source: snapshot.source,
    };
  }
  return {
    slug,
    status: entry.status,
    label: entry.status,
    measuredDate,
    stale: false,
    source: snapshot.source,
  };
}

export function renderStatusLine(display: ConnectorStatusDisplay): string {
  return `Nightly status: ${display.label} · measured ${display.measuredDate}`;
}

async function fetchJsonWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  ms: number,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetchImpl(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function readFallback(raw: unknown): ConnectorStatusPayload {
  try {
    validatePayload(raw);
    return raw;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[connector-status] checked-in fallback is unusable (${msg}) — rendering status unknown`,
    );
    return EMPTY_STALE_PAYLOAD;
  }
}

export async function loadConnectorStatus(
  options: LoadConnectorStatusOptions = {},
): Promise<LoadedConnectorStatus> {
  const now = options.now ?? new Date();
  const fallbackPayload = readFallback(options.fallbackPayload ?? fallback);
  const forceFail =
    options.forceFail ??
    (typeof process !== "undefined" && process.env.CONNECTOR_STATUS_FORCE_FETCH_FAIL === "1");

  let payload: ConnectorStatusPayload | null = null;
  let source: "live" | "fallback" = "fallback";

  if (!forceFail) {
    try {
      const fetchImpl = options.fetchImpl ?? fetch;
      const timeoutMs = options.fetchTimeoutMs ?? FETCH_TIMEOUT_MS;
      const json: unknown = await fetchJsonWithTimeout(fetchImpl, CONNECTOR_STATUS_URL, timeoutMs);
      validatePayload(json);
      payload = json;
      source = "live";
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[connector-status] live fetch of ${CONNECTOR_STATUS_URL} failed (${msg}) — using checked-in fallback snapshot at src/data/connector-status.fallback.json`,
      );
    }
  } else {
    console.warn(
      "[connector-status] fetch forced to fail — using checked-in fallback snapshot at src/data/connector-status.fallback.json",
    );
  }

  if (!payload) {
    payload = fallbackPayload;
    source = "fallback";
  }

  const stale = isStale(payload.generated_at, now);
  if (source === "live") {
    console.info(
      `[connector-status] loaded live payload: run_date ${payload.run_date}, generated_at ${payload.generated_at}, stale=${stale}`,
    );
  }
  return { payload, source, stale };
}

let cached: Promise<LoadedConnectorStatus> | null = null;

export function getConnectorStatus(): Promise<LoadedConnectorStatus> {
  if (!cached) cached = loadConnectorStatus();
  return cached;
}

export function resetConnectorStatusCacheForTests(): void {
  cached = null;
}
