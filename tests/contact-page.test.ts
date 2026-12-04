/**
 * landing#795: Contact Us opens a page. The Enterprise CTA used to be a mailto
 * link, which does nothing when the browser has no mail handler, while Plausible
 * still counts the click. The address has to be text on the page, with a copy
 * control, the mailto link, and a Gmail compose link.
 */
import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "..");

function read(path: string): string {
  return readFileSync(resolve(ROOT, path), "utf-8");
}

const GMAIL =
  "https://mail.google.com/mail/?view=cm&fs=1&to=info@datanika.io";

describe("contact page (landing#795)", () => {
  const tiers = read("src/data/pricing-tiers.ts");
  const page = read("src/pages/contact.astro");

  it("points the Enterprise CTA at /contact and keeps the label", () => {
    const enterprise = tiers.slice(tiers.indexOf('name: "Enterprise"'));
    expect(enterprise.startsWith('name: "Enterprise"')).toBe(true);
    expect(enterprise).toContain('cta: "Contact Us"');
    expect(enterprise).toContain('ctaHref: "/contact"');
    expect(enterprise).not.toContain("mailto:");
  });

  it("shows info@datanika.io as text, with mailto and Gmail compose", () => {
    expect(page).toMatch(/>(?:\s*)info@datanika\.io(?:\s*)</);
    expect(page).toContain('href="mailto:info@datanika.io"');
    expect(page).toContain(`href="${GMAIL}"`);
  });

  it("has one h1, a main landmark, and a named copy control", () => {
    expect(page.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
    expect(page.match(/<main[\s>]/g) ?? []).toHaveLength(1);
    expect(page).toMatch(
      /<button\b[^>]*aria-label="Copy email address"[^>]*>\s*Copy email address\s*<\/button>/,
    );
  });

  it("adds a Contact link in the footer and keeps the sales goal on the anchor", () => {
    const footer = read("src/components/Footer.astro");
    expect(footer).toMatch(/<a href="\/contact"[^>]*>\s*Contact\s*<\/a>/);
    const pricing = read("src/components/Pricing.astro");
    expect(pricing).toContain('data-plausible-event="Pricing: Contact sales"');
    expect(pricing).toMatch(/tier\.ctaHref \? \(\s*<a\b/);
  });

  it("does not add a form, a chat widget, or a new vendor", () => {
    expect(page).not.toMatch(/<form\b/i);
    expect(page).not.toMatch(/\b(crisp|intercom|tawk|chatwoot|telegram)\b/i);
  });
});
