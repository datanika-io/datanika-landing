/**
 * Homepage Files and Streaming grid — landing#842.
 *
 * Invariant: while `availableConnectors` includes `s3`, the homepage Files
 * and Streaming grid names Amazon S3. The other chips stay. The connector
 * count stays derived from `availableConnectors.length`.
 *
 * The source check reads the Files items array, so a comment that mentions
 * Amazon S3 cannot satisfy it. The built-page check reads `dist/index.html`,
 * which is what a reader receives.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { availableConnectors } from "../src/data/connectors";
import { inlineText } from "./helpers/rendered-text";

const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist");
const INTEGRATIONS = resolve(ROOT, "src/components/Integrations.astro");

const OTHER_FILES_CHIPS = ["CSV / JSON / Parquet", "REST API", "Kafka"] as const;

function filesItemsFromSource(src: string): string {
  const match = src.match(/title:\s*"Files & Streaming"[\s\S]*?items:\s*\[([^\]]*)\]/);
  if (!match) {
    throw new Error("Files & Streaming items array not found in Integrations.astro");
  }
  return match[1];
}

function filesGridFromHomepage(html: string): string {
  const text = inlineText(html);
  const start = text.indexOf("Files & Streaming");
  if (start < 0) {
    throw new Error("Built homepage is missing the Files & Streaming heading");
  }
  const rest = text.slice(start);
  const end = rest.search(/Simple, transparent pricing|Ready to streamline/);
  return end < 0 ? rest : rest.slice(0, end);
}

describe("homepage Files grid names Amazon S3 while s3 is marketed", () => {
  it("Integrations.astro still derives the connector count", () => {
    const src = readFileSync(INTEGRATIONS, "utf-8");
    expect(src).toContain("availableConnectors");
    expect(src).toContain("{connectorCount} connectors across");
  });

  it("the Files items array includes Amazon S3 when availableConnectors includes s3", () => {
    const s3Marketed = availableConnectors.some((c) => c.slug === "s3");
    const items = filesItemsFromSource(readFileSync(INTEGRATIONS, "utf-8"));
    for (const chip of OTHER_FILES_CHIPS) {
      expect(items, `Files grid dropped the ${chip} chip`).toContain(`"${chip}"`);
    }
    if (!s3Marketed) return;
    expect(
      items,
      "availableConnectors includes s3, but the homepage Files grid omits Amazon S3",
    ).toContain('"Amazon S3"');
  });
});

describe("built homepage Files grid prints Amazon S3 while s3 is marketed", () => {
  let grid: string;

  beforeAll(() => {
    const file = resolve(DIST, "index.html");
    if (!existsSync(file)) throw new Error(`Built file not found: ${file}`);
    grid = filesGridFromHomepage(readFileSync(file, "utf-8"));
  });

  it("keeps the other Files and Streaming chips", () => {
    for (const chip of OTHER_FILES_CHIPS) {
      expect(grid, `built homepage Files grid dropped the ${chip} chip`).toContain(chip);
    }
  });

  it("prints Amazon S3 when availableConnectors includes s3", () => {
    const s3Marketed = availableConnectors.some((c) => c.slug === "s3");
    if (!s3Marketed) return;
    expect(
      grid,
      "availableConnectors includes s3, but the built homepage Files grid omits Amazon S3",
    ).toContain("Amazon S3");
  });
});
