import { describe, it, expect, beforeAll } from "vitest";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

/**
 * landing#850. Two removed URLs still 404 for Google, and every existing
 * Astro redirect stub canonicalises to a no-slash URL that nginx itself 301s.
 *
 * The invariant is about the stub a crawler receives, not about today's three
 * API paths: every configured redirect target is the trailing-slash URL that
 * already returns 200, the stub's canonical and refresh name that URL, and
 * the two GSC 404s have stubs. A later redirect that forgets the slash fails
 * here without anyone adding its path to a list.
 */

const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist");
const SITE = "https://datanika.io";

type Redirect = { from: string; to: string };

function configuredRedirects(): Redirect[] {
  const config = readFileSync(resolve(ROOT, "astro.config.mjs"), "utf-8");
  const block = config.match(/\bredirects:\s*\{([\s\S]*?)\n\s*\},/);
  if (!block) return [];
  return [...block[1].matchAll(/^\s*["'](\/[^"']+)["']\s*:\s*["'](\/[^"']+)["']/gm)].map(
    (m) => ({ from: m[1], to: m[2] }),
  );
}

function stubPath(from: string): string {
  return resolve(DIST, `${from.replace(/^\//, "")}/index.html`);
}

function pagePath(to: string): string {
  const trimmed = to.replace(/\/$/, "");
  return resolve(DIST, `${trimmed.replace(/^\//, "")}/index.html`);
}

function sitemapXml(): string {
  const index = resolve(DIST, "sitemap-index.xml");
  const first = resolve(DIST, "sitemap-0.xml");
  const parts: string[] = [];
  if (existsSync(index)) parts.push(readFileSync(index, "utf-8"));
  if (existsSync(first)) parts.push(readFileSync(first, "utf-8"));
  return parts.join("\n");
}

describe("redirect stubs send crawlers to the trailing-slash URL (landing#850)", () => {
  const redirects = configuredRedirects();

  it("parses at least the API redirects from astro.config.mjs", () => {
    expect(redirects.length, "no redirects parsed from astro.config.mjs").toBeGreaterThan(0);
    expect(redirects.map((r) => r.from)).toEqual(
      expect.arrayContaining(["/docs/api", "/docs/api-keys", "/docs/api-versioning"]),
    );
  });

  it("the two GSC 404s are configured redirects", () => {
    const byFrom = new Map(redirects.map((r) => [r.from, r.to]));
    expect(byFrom.get("/use-cases/postgresql-to-databricks")).toBe("/connectors/databricks/");
    expect(byFrom.get("/connectors/linear")).toBe("/connectors/");
  });

  it("every configured target already ends with a trailing slash", () => {
    const missing = redirects.filter((r) => !r.to.endsWith("/")).map((r) => `${r.from} -> ${r.to}`);
    expect(missing, "redirect targets that nginx will 301 again").toEqual([]);
  });

  describe("built stubs", () => {
    beforeAll(() => {
      expect(existsSync(DIST), "run `npm run build` first").toBe(true);
    });

    it("each stub canonical and refresh name the trailing-slash target, and that page exists", () => {
      expect(redirects.length).toBeGreaterThan(0);
      for (const { from, to } of redirects) {
        const stub = stubPath(from);
        expect(existsSync(stub), `missing stub for ${from}`).toBe(true);
        const html = readFileSync(stub, "utf-8");
        const canonical = `${SITE}${to}`;
        expect(html, `${from} canonical`).toContain(`rel="canonical" href="${canonical}"`);
        expect(html, `${from} refresh`).toContain(`url=${to}`);
        expect(html, `${from} noindex`).toContain('content="noindex"');
        // The no-slash form is a prefix of the slash form, so the assertion
        // has to name the exact href that 301s, not a substring.
        const noSlash = canonical.replace(/\/$/, "");
        expect(html, `${from} still canonicalises to ${noSlash}`).not.toContain(
          `rel="canonical" href="${noSlash}"`,
        );
        expect(existsSync(pagePath(to)), `redirect target ${to} is not a built page`).toBe(true);
      }
    });

    it("redirect sources stay out of the sitemap, and a live page stays in", () => {
      const xml = sitemapXml();
      expect(xml.length, "sitemap missing from dist/").toBeGreaterThan(0);
      expect(xml, "positive control: homepage").toContain(`${SITE}/`);
      expect(xml, "positive control: Databricks connector").toContain(
        `${SITE}/connectors/databricks/`,
      );
      for (const { from } of redirects) {
        expect(xml, `${from} must not be listed`).not.toContain(`${SITE}${from}/`);
        expect(xml, `${from} must not be listed without slash`).not.toContain(`${SITE}${from}<`);
      }
    });
  });
});
