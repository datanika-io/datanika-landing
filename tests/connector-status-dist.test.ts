/**
 * Built connector pages show the nightly status and the measured date.
 * Reads dist/, which is what a reader receives.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { inlineText } from "./helpers/rendered-text";
import fallback from "../src/data/connector-status.fallback.json";
import { isStale } from "../src/data/connector-status";

const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist");

const PAGES = [
  "connectors/index.html",
  "connectors/hubspot/index.html",
  "connectors/asana/index.html",
  "connectors/freshdesk/index.html",
  "docs/connectors/index.html",
  "docs/connectors/hubspot/index.html",
  "docs/connectors/freshdesk/index.html",
] as const;

function pageHtml(rel: string): string {
  const file = resolve(DIST, rel);
  if (!existsSync(file)) {
    throw new Error(`missing built page dist/${rel} — run npm run build first`);
  }
  return readFileSync(file, "utf-8");
}

describe("built connector pages show nightly status", () => {
  beforeAll(() => {
    if (!existsSync(DIST)) {
      throw new Error("dist/ is missing — run npm run build first");
    }
  });

  it.each(PAGES)("%s prints a nightly status and a measured date", (rel) => {
    const html = pageHtml(rel);
    const text = inlineText(html);
    expect(html).toContain("data-connector-status=");
    expect(text).toMatch(/Nightly status:/);
    expect(text).toMatch(/measured \d{4}-\d{2}-\d{2}/);
  });

  it("hubspot, asana and freshdesk marketing pages name a published status token", () => {
    for (const slug of ["hubspot", "asana", "freshdesk"] as const) {
      const html = pageHtml(`connectors/${slug}/index.html`);
      const match = html.match(/data-connector-status="([^"]+)"/);
      expect(match, slug).not.toBeNull();
      const status = match![1];
      expect(["passed", "failed", "unmeasured", "not-probed", "unknown"]).toContain(status);
    }
  });

  it("stale built pages show unknown and never passed", () => {
    const html = pageHtml("connectors/hubspot/index.html");
    const stale = html.includes('data-connector-status-stale="true"');
    const generatedStale = isStale(fallback.generated_at);
    if (!stale && !generatedStale) {
      expect(html).toMatch(/data-connector-status="(passed|failed|unmeasured|not-probed|unknown)"/);
      return;
    }
    expect(html).toContain('data-connector-status="unknown"');
    expect(html).toContain("status unknown");
    expect(html).not.toContain('data-connector-status="passed"');
  });
});
