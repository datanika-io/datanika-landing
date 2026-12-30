/**
 * AI referral tracking — landing#854, gaps filed as landing#859.
 *
 * The tracker lives in PlausibleScript.astro so every layout that already
 * loads Plausible also records assistant visits. The built homepage is
 * the artifact a visitor receives.
 *
 * These tests run the inline tracker. A source-string check cannot see a
 * ChatGPT visit whose referrer was stripped, a Grok visit whose X path was
 * stripped, or an event that waits for window load.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import vm from "vm";

const ROOT = resolve(__dirname, "..");
const COMPONENT = resolve(ROOT, "src/components/PlausibleScript.astro");
const HOME = resolve(ROOT, "dist/index.html");
const SETUP = resolve(ROOT, "src/pages/docs/ai-assistant-setup.astro");
const REQUIRED_HOSTS = [
  "chatgpt.com",
  "chat.openai.com",
  "perplexity.ai",
  "claude.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
  "grok.com",
];

type TrackCall = { name: string; props?: { source?: string } };

function trackerSource(from: string): string {
  const html = readFileSync(from, "utf-8");
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
  const tracker = scripts.map((m) => m[1]).find((body) => body.includes("AI Referral"));
  if (!tracker) {
    throw new Error(`AI Referral tracker script missing in ${from}`);
  }
  return tracker;
}

function runTracker(opts: {
  referrer?: string;
  href?: string;
  readyState?: string;
  plausibleReady?: boolean;
  sourceFile?: string;
}): { calls: TrackCall[]; listeners: Record<string, Array<() => void>> } {
  const calls: TrackCall[] = [];
  const listeners: Record<string, Array<() => void>> = {};
  const plausible = (name: string, payload?: { props?: { source?: string } }) => {
    calls.push({ name, props: payload?.props });
  };
  const document = {
    referrer: opts.referrer ?? "",
    readyState: opts.readyState ?? "complete",
    addEventListener(type: string, fn: () => void) {
      (listeners[type] ||= []).push(fn);
    },
  };
  const windowObj: {
    plausible?: typeof plausible;
    location: { href: string; search: string };
    addEventListener: (type: string, fn: () => void) => void;
  } = {
    plausible: opts.plausibleReady === false ? undefined : plausible,
    location: {
      href: opts.href ?? "https://datanika.io/",
      search: new URL(opts.href ?? "https://datanika.io/").search,
    },
    addEventListener(type: string, fn: () => void) {
      (listeners[type] ||= []).push(fn);
    },
  };
  const context = {
    window: windowObj,
    document,
    location: windowObj.location,
    URL,
    URLSearchParams,
    setInterval,
    clearInterval,
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(trackerSource(opts.sourceFile ?? COMPONENT), context);
  return { calls, listeners };
}

describe("AI referral tracker source", () => {
  it("names the required assistant hosts and the AI Referral event", () => {
    const src = readFileSync(COMPONENT, "utf-8");
    expect(src).toContain('window.plausible("AI Referral"');
    expect(src).toContain("/i/grok");
    expect(src).toContain("utm_source");
    for (const host of REQUIRED_HOSTS) {
      expect(src).toContain(`"${host}"`);
    }
  });

  it("does not wait for window load before recording the visit", () => {
    const src = readFileSync(COMPONENT, "utf-8");
    expect(src).toContain("DOMContentLoaded");
    expect(src.includes('addEventListener("load"') || src.includes("addEventListener('load'")).toBe(
      false,
    );
  });
});

describe("AI referral tracker behaviour", () => {
  it("records a ChatGPT visit from the referrer host", () => {
    const { calls } = runTracker({ referrer: "https://chatgpt.com/" });
    expect(calls).toEqual([{ name: "AI Referral", props: { source: "chatgpt.com" } }]);
  });

  it("records a ChatGPT visit from utm_source when the referrer is empty", () => {
    const { calls } = runTracker({
      referrer: "",
      href: "https://datanika.io/docs/ai-assistant-setup/?utm_source=chatgpt.com",
    });
    expect(calls).toEqual([{ name: "AI Referral", props: { source: "chatgpt.com" } }]);
  });

  it("records a Grok visit when the X referrer still carries /i/grok", () => {
    const { calls } = runTracker({ referrer: "https://x.com/i/grok" });
    expect(calls).toEqual([{ name: "AI Referral", props: { source: "x.com" } }]);
  });

  it("records a Grok visit from grok.x.com", () => {
    const { calls } = runTracker({ referrer: "https://grok.x.com/" });
    expect(calls).toEqual([{ name: "AI Referral", props: { source: "grok.x.com" } }]);
  });

  it("does not classify an origin-only x.com referrer as Grok", () => {
    const { calls } = runTracker({ referrer: "https://x.com/" });
    expect(calls).toEqual([]);
  });

  it("does not classify an ordinary news referrer as an assistant", () => {
    const { calls } = runTracker({ referrer: "https://news.ycombinator.com/" });
    expect(calls).toEqual([]);
  });

  it("does not treat inherited object keys as campaign sources", () => {
    const { calls } = runTracker({
      referrer: "",
      href: "https://datanika.io/?utm_source=constructor",
    });
    expect(calls).toEqual([]);
  });

  it("fires once the document is interactive, without waiting for window load", () => {
    const { calls, listeners } = runTracker({
      referrer: "https://claude.ai/",
      readyState: "interactive",
    });
    expect(listeners.load ?? []).toEqual([]);
    expect(calls).toEqual([{ name: "AI Referral", props: { source: "claude.ai" } }]);
  });

  it("waits for DOMContentLoaded while the document is still loading", () => {
    const { calls, listeners } = runTracker({
      referrer: "https://claude.ai/",
      readyState: "loading",
    });
    expect(calls).toEqual([]);
    expect((listeners.DOMContentLoaded ?? []).length).toBeGreaterThan(0);
    expect(listeners.load ?? []).toEqual([]);
    for (const fn of listeners.DOMContentLoaded ?? []) fn();
    expect(calls).toEqual([{ name: "AI Referral", props: { source: "claude.ai" } }]);
  });
});

describe("setup page tracking description", () => {
  it("names the campaign tag and does not claim a stripped X path is enough", () => {
    const src = readFileSync(SETUP, "utf-8");
    expect(src).toContain("AI Referral");
    expect(src).toContain("utm_source=chatgpt.com");
    expect(src).toContain("grok.com");
    expect(src).toContain("/i/grok");
    expect(src).toContain("origin-only");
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
    expect(html).toContain("utm_source");
  });

  it("records a ChatGPT campaign visit on the built homepage tracker", () => {
    const { calls } = runTracker({
      referrer: "",
      href: "https://datanika.io/?utm_source=chatgpt.com",
      sourceFile: HOME,
    });
    expect(calls).toEqual([{ name: "AI Referral", props: { source: "chatgpt.com" } }]);
  });
});
