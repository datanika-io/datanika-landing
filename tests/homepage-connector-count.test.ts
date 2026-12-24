/**
 * Homepage first-visit copy — landing#835.
 *
 * The Features card said "32 built-in connectors" while Integrations derived
 * `availableConnectors.length`. The prose guard required a single space between
 * the digits and "connectors", so the stale sentence never matched.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { availableConnectors, connectorNeedsExternalCredentials } from "../src/data/connectors";
import { inlineText } from "./helpers/rendered-text";

const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist");

describe("homepage connector count is derived", () => {
  it("Features.astro reads availableConnectors, not a typed catalogue size", () => {
    const src = readFileSync(resolve(ROOT, "src/components/Features.astro"), "utf-8");
    expect(src).toContain("availableConnectors");
    expect(src).toContain("${connectorCount} built-in connectors");
  });

  it("CSV needs no external credential; PostgreSQL and Stripe do", () => {
    expect(connectorNeedsExternalCredentials("csv")).toBe(false);
    expect(connectorNeedsExternalCredentials("postgresql")).toBe(true);
    expect(connectorNeedsExternalCredentials("stripe")).toBe(true);
  });
});

describe("built homepage prints one connector count", () => {
  let text: string;
  beforeAll(() => {
    const file = resolve(DIST, "index.html");
    if (!existsSync(file)) throw new Error(`Built file not found: ${file}`);
    text = inlineText(readFileSync(file, "utf-8"));
  });

  it("prints availableConnectors.length in both homepage counts", () => {
    const expected = availableConnectors.length;
    expect(text).toContain(`${expected} built-in connectors`);
    expect(text).toContain(`${expected} connectors across`);
  });
});
