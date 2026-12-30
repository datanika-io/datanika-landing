import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const DIST = resolve(__dirname, "../dist");

function readHtml(path: string): string {
  const file = resolve(DIST, path);
  if (!existsSync(file)) throw new Error(`Built file not found: ${file}`);
  return readFileSync(file, "utf-8");
}

describe("Datanika vs Airbyte comparison page", () => {
  let html: string;
  beforeAll(() => {
    html = readHtml("compare/airbyte/index.html");
  });

  it("exists", () => {
    expect(html).toBeTruthy();
  });

  it("has comparison title (Airbyte Alternative after Tier 1 rewrite)", () => {
    expect(html).toContain("Airbyte Alternative");
  });

  it("mentions dbt transformations advantage", () => {
    expect(html.toLowerCase()).toContain("dbt");
    expect(html.toLowerCase()).toContain("transform");
  });

  // Airbyte's own pricing page, read 2026-12-30: "700+" connectors.
  // Same story as the Fivetran assertion -- see the comment there.
  // RE-VERIFY against https://airbyte.com/pricing before changing this.
  it("honestly mentions Airbyte connector advantage (700+, verified 2026-12-30)", () => {
    expect(html).toContain("700+");
  });

  it("prints Airbyte Cloud Standard starting at $20/month", () => {
    expect(html).toContain("$20/month");
  });

  it("prints Airbyte Scheduled, CRON, and Manual sync schedules", () => {
    expect(html).toContain("Scheduled, CRON, and Manual");
  });

  it("prints the Airbyte Open-Source and Cloud transform split", () => {
    expect(html).toContain("Custom transformation is not available for Airbyte Open-Source");
    expect(html).toContain("Airbyte Cloud integrates with dbt");
  });

  // Airbyte dbt Cloud integration docs, read 2026-12-30:
  // "To use the dbt Cloud integration, you must use a paid version of dbt Cloud."
  // RE-VERIFY against https://docs.airbyte.com/cloud/dbt-cloud-integration
  it("prints that Airbyte Cloud dbt integration requires a paid dbt Cloud plan", () => {
    expect(html).toContain("Airbyte Cloud's dbt integration requires a paid dbt Cloud plan");
  });

  it("prints that local Airbyte uses Docker to create a Kubernetes cluster", () => {
    expect(html).toContain("Local Airbyte uses Docker to create a Kubernetes cluster");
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

  it("has when to choose sections", () => {
    expect(html.toLowerCase()).toContain("when to choose");
  });
});
