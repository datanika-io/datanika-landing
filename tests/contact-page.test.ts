/**
 * landing#795: Contact Us opens a page. The Enterprise CTA used to be a mailto
 * link, which does nothing when the browser has no mail handler, while Plausible
 * still counts the click. The address has to be text on the page, with a copy
 * control, the mailto link, and a Gmail compose link.
 *
 * landing#801: the same page also links @timev and posts a reach-out form.
 * The pricing and homepage Contact Us anchors stay on /contact.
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

  it("links @timev and posts the reach-out form as JSON", () => {
    expect(page).toContain('href="https://t.me/timev"');
    expect(page).toContain(">@timev</a>");
    expect(page).toContain("Leave your contact details for reaching you out");
    expect(page).toMatch(/<form\b[^>]*id="contact-reach-out"/);
    expect(page).toContain('name="name"');
    expect(page).toContain('name="email"');
    expect(page).toContain('name="message"');
    expect(page).toMatch(/<div hidden>[\s\S]*name="company_website"[^>]*value=""/);
    expect(page).toContain("https://app.datanika.io/api/contact");
    expect(page).toContain('"Content-Type": "application/json"');
    const okAt = page.indexOf("response.ok && payload && payload.ok === true");
    const successAt = page.indexOf("Thank you. We have your message.");
    expect(okAt).toBeGreaterThan(0);
    expect(successAt).toBeGreaterThan(okAt);
    expect(page.indexOf("Thank you. We have your message.", successAt + 1)).toBe(-1);
    expect(page).toContain("We could not take your message. Use the email address above.");
    expect(page).not.toMatch(/\b(crisp|intercom|tawk|chatwoot)\b/i);
    expect(page).not.toMatch(/TELEGRAM_BOT_TOKEN|api\.telegram\.org\/bot/i);
  });

  it("counts a Telegram click and a successful form submit, and leaves the pricing goals", () => {
    expect(page).toMatch(
      /<a\b[^>]*href="https:\/\/t\.me\/timev"[^>]*data-plausible-event="Contact: Telegram"/,
    );
    const okAt = page.indexOf("response.ok && payload && payload.ok === true");
    const formGoal = page.indexOf("Contact: Form submitted");
    expect(formGoal).toBeGreaterThan(okAt);
    expect(page.indexOf("Contact: Form submitted", formGoal + 1)).toBe(-1);
    expect(page.slice(0, okAt)).not.toContain("Contact: Form submitted");
    expect(page).toContain("https://plausible.datanika.io/api/event");
    expect(page).toContain('d: "datanika.io"');
    expect(page).not.toMatch(/gtag|googletagmanager|localStorage|document\.cookie|google-ads/i);
    const pricing = read("src/components/Pricing.astro");
    expect(pricing).toContain('data-plausible-event="Pricing: Contact sales"');
    expect(pricing).toContain('plausibleEvent="Pricing: Start free"');
    expect(pricing).not.toMatch(/ConversionCTA[\s\S]{0,120}Pricing: Contact sales/);
    expect(pricing).toMatch(/<a\b[^>]*data-plausible-event="Pricing: Contact sales"/);
  });
});
