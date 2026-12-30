import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const DIST = resolve(__dirname, "../dist");

function readHtml(path: string): string {
  const file = resolve(DIST, path);
  if (!existsSync(file)) throw new Error(`Built file not found: ${file}`);
  return readFileSync(file, "utf-8");
}

describe("Datanika vs Fivetran comparison page", () => {
  let html: string;
  beforeAll(() => {
    html = readHtml("compare/fivetran/index.html");
  });

  it("exists", () => {
    expect(html).toBeTruthy();
  });

  it("has comparison title (Fivetran Alternative after Tier 1 rewrite)", () => {
    expect(html).toContain("Fivetran Alternative");
  });

  it("mentions open-source advantage", () => {
    expect(html.toLowerCase()).toContain("open-source");
  });

  // Fivetran's own pricing page, read 2026-08-30: "700+ fully managed
  // connectors". This assertion sat at "500+" for months and was the reason
  // three pages kept understating a competitor -- the test enforced the stale
  // number, so correcting the page turned the suite red. Understating a
  // competitor is the same accuracy failure as overstating ourselves.
  //
  // RE-VERIFY against https://www.fivetran.com/pricing before changing this.
  // A number in a test is not a source; the vendor's page is.
  it("honestly mentions Fivetran connector count (700+, verified 2026-12-30)", () => {
    expect(html).toContain("700+");
  });

  it("prints Fivetran transformations billed by successful monthly model runs", () => {
    expect(html).toContain("successful monthly model runs");
    expect(html).toContain("5,000 free monthly model runs");
  });

  it("prints Fivetran Integration for dbt Core on Standard", () => {
    expect(html).toContain("Integration for dbt Core");
  });

  it("prints the live Datanika connector count from the catalogue", async () => {
    const { availableConnectors } = await import("../src/data/connectors");
    expect(html).toContain(`${availableConnectors.length} connectors`);
  });

  it("has CTA to sign up", () => {
    expect(html).toContain("app.datanika.io");
  });

  it("has GitHub link", () => {
    expect(html).toContain("github.com/datanika-io/datanika-core");
  });

  it("mentions self-hosting advantage", () => {
    expect(html.toLowerCase()).toContain("self-host");
  });

  // Fivetran Hybrid Deployment docs, read 2026-12-30:
  // "You must have an Enterprise or Business Critical plan to use the Hybrid Deployment model."
  // Fivetran remains the control plane.
  // RE-VERIFY against https://fivetran.com/docs/core-concepts/deployment-models/hybrid-deployment
  it("prints Fivetran Hybrid only on Enterprise or Business Critical", () => {
    expect(html).toContain("Hybrid only (Enterprise or Business Critical)");
    expect(html).toContain("Fivetran remains the control plane");
  });
});
