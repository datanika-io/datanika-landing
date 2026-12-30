/**
 * AI referral tracking — landing#854.
 *
 * The tracker lives in PlausibleScript.astro so every layout that already
 * loads Plausible also records assistant referrers. The built homepage is
 * the artifact a visitor receives.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");
const COMPONENT = resolve(ROOT, "src/components/PlausibleScript.astro");
const HOME = resolve(ROOT, "dist/index.html");
const REQUIRED_HOSTS = [
  "chatgpt.com",
  "chat.openai.com",
  "perplexity.ai",
  "claude.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
  "grok.com",
];

describe("AI referral tracker source", () => {
  it("names the required assistant hosts and the AI Referral event", () => {
    const src = readFileSync(COMPONENT, "utf-8");
    expect(src).toContain('window.plausible("AI Referral"');
    expect(src).toContain("/i/grok");
    for (const host of REQUIRED_HOSTS) {
      expect(src).toContain(`"${host}"`);
    }
  });
});

describe("built AI referral tracker", () => {
  beforeAll(() => {
    if (!existsSync(resolve(ROOT, "dist"))) {
      throw new Error("dist/ is missing — run npm run build first");
    }
  });

  it("ships the tracker on the homepage next to the Plausible tag", () => {
    const html = readFileSync(HOME, "utf-8");
    expect(html).toContain("https://plausible.datanika.io/js/script.tagged-events.js");
    expect(html).toContain('window.plausible("AI Referral"');
    expect(html).toContain("chatgpt.com");
    expect(html).toContain("/i/grok");
  });
});
