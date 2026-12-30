/**
 * Marketing llms.txt and llms-full.txt — landing#854.
 *
 * The hosted API file at app.datanika.io/llms.txt is a different document.
 * These tests read the landing source and the built artifact a visitor receives.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");
const SOURCE = resolve(ROOT, "public/llms.txt");
const SOURCE_FULL = resolve(ROOT, "public/llms-full.txt");
const DIST = resolve(ROOT, "dist/llms.txt");
const DIST_FULL = resolve(ROOT, "dist/llms-full.txt");
const SETUP = resolve(ROOT, "dist/docs/ai-assistant-setup/index.html");

function read(path: string): string {
  return readFileSync(path, "utf-8");
}

describe("marketing llms.txt source", () => {
  it("follows the llmstxt.org shape and names Datanika", () => {
    expect(existsSync(SOURCE)).toBe(true);
    const text = read(SOURCE);
    expect(text.startsWith("# Datanika\n")).toBe(true);
    expect(text).toMatch(/^> Datanika is an open-source data pipeline platform\./m);
    expect(text).toContain("https://datanika.io/docs/ai-assistant-setup/");
    expect(text).toContain("https://datanika.io/connectors/");
    expect(text).toContain("https://datanika.io/pricing/");
    expect(text).toContain("https://datanika.io/compare/airbyte/");
    expect(text).toContain("https://app.datanika.io/llms.txt");
    expect(text).toContain("39 built-in connectors");
    expect(text).toContain("Datanika owns the dbt project for each tenant");
  });

  it("llms-full.txt carries the self-host and first-pipeline steps", () => {
    expect(existsSync(SOURCE_FULL)).toBe(true);
    const text = read(SOURCE_FULL);
    expect(text.startsWith("# Datanika\n")).toBe(true);
    expect(text).toContain("git clone https://github.com/datanika-io/datanika-core.git datanika");
    expect(text).toContain("docker compose up -d --build");
    expect(text).toContain("CSV to DuckDB");
    expect(text).toContain("First dbt model");
    expect(text).toContain("https://datanika.io/docs/ai-assistant-setup/");
  });
});

describe("built marketing llms files", () => {
  beforeAll(() => {
    if (!existsSync(resolve(ROOT, "dist"))) {
      throw new Error("dist/ is missing — run npm run build first");
    }
  });

  it("copies llms.txt and llms-full.txt into dist", () => {
    expect(existsSync(DIST)).toBe(true);
    expect(existsSync(DIST_FULL)).toBe(true);
    expect(read(DIST)).toBe(read(SOURCE));
    expect(read(DIST_FULL)).toBe(read(SOURCE_FULL));
  });

  it("builds the AI assistant setup guide with prompts and the Plausible viewing steps", () => {
    expect(existsSync(SETUP)).toBe(true);
    const html = read(SETUP);
    expect(html).toContain("Set up Datanika with an AI assistant");
    expect(html).toContain("docker compose up -d --build");
    expect(html).toContain("CSV to DuckDB");
    expect(html).toContain("ChatGPT");
    expect(html).toContain("Claude");
    expect(html).toContain("Cursor");
    expect(html).toContain("AI Referral");
    expect(html).toContain("chatgpt.com");
    expect(html).toContain("Datanika owns the dbt project");
  });
});
