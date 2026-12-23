/**
 * Founder-accepted homepage headline — landing#836, variant 2.
 *
 * The homepage used to inherit the Layout default title
 * `Datanika — Your Data Pipeline Platform`, and the hero printed that
 * category line. The accepted copy names the three steps.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { inlineText } from "./helpers/rendered-text";

const DIST = resolve(__dirname, "../dist");
const HOMEPAGE_TITLE = "Datanika — Load, transform, and schedule";
const HEADLINE = "Load, transform, and schedule. One tool. No platform team required.";
const SUPPORTING =
  "Datanika loads your source with dlt, runs a dbt model on the tables that land, and schedules the next run. You keep the warehouse you already trust, and the BI tool you already open. You do not need a platform team to glue those steps together.";

function readHtml(path: string): string {
  const file = resolve(DIST, path);
  if (!existsSync(file)) throw new Error(`Built file not found: ${file}`);
  return readFileSync(file, "utf-8");
}

function collapsed(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

describe("homepage headline on landing#836", () => {
  let html: string;
  let text: string;

  beforeAll(() => {
    html = readHtml("index.html");
    text = collapsed(inlineText(html));
  });

  it("uses a homepage title that names the accepted job", () => {
    const m = html.match(/<title>([^<]*)<\/title>/);
    expect(m, "homepage has no <title>").not.toBeNull();
    expect(m![1].trim()).toBe(HOMEPAGE_TITLE);
  });

  it("prints the founder-accepted hero headline", () => {
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    expect(h1, "homepage has no <h1>").not.toBeNull();
    expect(collapsed(inlineText(h1![1]))).toBe(HEADLINE);
  });

  it("prints the founder-accepted supporting line", () => {
    expect(text).toContain(SUPPORTING);
  });

  it("leaves the pricing title unchanged", () => {
    const pricing = readHtml("pricing/index.html");
    const m = pricing.match(/<title>([^<]*)<\/title>/);
    expect(m, "pricing has no <title>").not.toBeNull();
    expect(m![1].trim()).toBe(
      "Pricing — Open-Source Data Pipeline, Per-GB Billing | Datanika",
    );
  });
});
