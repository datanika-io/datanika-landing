/**
 * The desktop nav is one nowrap row (logo, eight links, Sign in, Get Started).
 * Its min-content width measured 1008px on 2026-12-03, so `md` (768px) shows
 * the row before it fits: a landscape phone and an 800px window get the desktop
 * row past the edge. The hamburger and that row must switch at one width, and
 * that width has to clear the row plus a classic scrollbar.
 *
 * The homepage templates glow is a 600px disc at left: 25% with no clip. At a
 * 375px layout width its right edge is 694px, which is the black band beside
 * the article. The hero code line scrolls inside its own pre and does not.
 */
import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "..");

/** 1008px row + scrollbar slack. 66rem = 1056px at the default 16px root. */
const MIN_SWITCH_REM = 66;

export function menuFitProblems(source: string): string[] {
  const problems: string[] = [];
  if (/md:(?:flex|hidden)\b/.test(source)) {
    problems.push("desktop row still switches at md");
  }
  const widths = [...source.matchAll(/min-\[(\d+(?:\.\d+)?)rem\]:/g)].map((m) => Number(m[1]));
  const distinct = new Set(widths);
  if (widths.length < 4 || distinct.size !== 1) {
    problems.push("hamburger and desktop row do not share one min-width switch");
  }
  const width = [...distinct][0];
  if (width === undefined || width < MIN_SWITCH_REM) {
    problems.push("switch is below the row min-content");
  }
  const token = width === undefined ? "" : `min-[${width}rem]`;
  const flexes = widths.length === 0 ? 0 : source.split(`${token}:flex`).length - 1;
  const hiddens = widths.length === 0 ? 0 : source.split(`${token}:hidden`).length - 1;
  if (flexes < 2) problems.push("both desktop groups must use the switch");
  if (hiddens < 2) problems.push("hamburger and mobile panel must use the switch");
  return problems;
}

export function templatesGlowProblems(source: string): string[] {
  const match = source.match(/<section id="templates" class="([^"]*)">/);
  if (!match) return ["templates section missing"];
  const tokens = new Set(match[1].trim().split(/\s+/));
  const clips = tokens.has("overflow-x-clip") || tokens.has("overflow-hidden");
  return clips ? [] : ["templates glow can widen the page"];
}

describe("top menu fits the window (landing#787)", () => {
  it("rejects the md switch and a switch narrower than the row", () => {
    const md = '<div class="hidden md:flex"></div><div class="hidden md:flex"></div><button class="md:hidden"></button><div class="md:hidden"></div>';
    expect(menuFitProblems(md)).toContain("desktop row still switches at md");
    const narrow = md.replaceAll("md:", "min-[48rem]:");
    expect(menuFitProblems(narrow)).toContain("switch is below the row min-content");
    const fit = md.replaceAll("md:", "min-[67.5rem]:");
    expect(menuFitProblems(fit)).toEqual([]);
  });

  it("Navbar keeps the hamburger until the measured row fits", () => {
    const source = readFileSync(resolve(ROOT, "src/components/Navbar.astro"), "utf-8");
    expect(menuFitProblems(source)).toEqual([]);
  });

  it("rejects an unclipped templates glow and accepts a clip", () => {
    expect(templatesGlowProblems('<section id="templates" class="relative py-20">')).toEqual([
      "templates glow can widen the page",
    ]);
    expect(
      templatesGlowProblems('<section id="templates" class="relative overflow-x-clip py-20">'),
    ).toEqual([]);
  });

  it("the homepage templates glow cannot widen the page", () => {
    const source = readFileSync(resolve(ROOT, "src/components/Templates.astro"), "utf-8");
    expect(templatesGlowProblems(source)).toEqual([]);
  });
});
