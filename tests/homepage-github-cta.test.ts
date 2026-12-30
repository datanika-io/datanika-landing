/**
 * landing#861 — the homepage GitHub button uses the same star wording as
 * the Fivetran compare page.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const DIST = resolve(__dirname, "../dist");

function readHtml(path: string): string {
  const file = resolve(DIST, path);
  if (!existsSync(file)) throw new Error(`Built file not found: ${file}`);
  return readFileSync(file, "utf-8");
}

describe("homepage GitHub button on landing#861", () => {
  let html: string;

  beforeAll(() => {
    html = readHtml("index.html");
  });

  it("asks the reader to star the repository", () => {
    expect(html).toContain("Star on GitHub");
    expect(html).toContain("https://github.com/datanika-io/datanika-core");
  });
});
