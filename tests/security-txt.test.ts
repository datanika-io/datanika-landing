/**
 * /.well-known/security.txt — landing#845.
 *
 * Contact must be a mailbox already published on the site. The built
 * artifact is what a reader receives.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");
const SOURCE = resolve(ROOT, "public/.well-known/security.txt");
const DIST = resolve(ROOT, "dist/.well-known/security.txt");
const TRUST = resolve(ROOT, "src/pages/trust.astro");
const PUBLISHED_CONTACT = "mailto:security@datanika.io";

function parseFields(text: string): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx < 0) {
      throw new Error(`security.txt line is not a field: ${line}`);
    }
    const name = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    (fields[name] ??= []).push(value);
  }
  return fields;
}

describe("security.txt source", () => {
  it("exists and names the already-published security mailbox", () => {
    expect(existsSync(SOURCE)).toBe(true);
    const text = readFileSync(SOURCE, "utf-8");
    const fields = parseFields(text);
    expect(fields.contact).toEqual([PUBLISHED_CONTACT]);
    expect(fields.expires?.[0]).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(Date.parse(fields.expires![0])).toBeGreaterThan(Date.now());
    expect(text).not.toMatch(/mailto:(?!security@datanika\.io)/);
  });

  it("the published contact already appears on /trust", () => {
    const trust = readFileSync(TRUST, "utf-8");
    expect(trust).toContain("security@datanika.io");
  });
});

describe("built security.txt", () => {
  beforeAll(() => {
    if (!existsSync(resolve(ROOT, "dist"))) {
      throw new Error("dist/ is missing — run npm run build first");
    }
  });

  it("is copied into dist/.well-known/security.txt", () => {
    expect(existsSync(DIST)).toBe(true);
    const built = readFileSync(DIST, "utf-8");
    const source = readFileSync(SOURCE, "utf-8");
    expect(built).toBe(source);
    expect(built).toContain(`Contact: ${PUBLISHED_CONTACT}`);
    expect(built).toContain("Expires:");
  });
});
