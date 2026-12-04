/**
 * Phone-width docs and API pages share one shell: a flex row that also holds
 * the mobile <select>. The select's intrinsic width (its longest option) sits
 * beside <main>, and main's min-w-0 lets that column shrink to a few dozen
 * pixels. Measured at 390px on /docs before the fix: select 248px, main 40px,
 * document wider than the viewport, hyphenated words broken onto two lines.
 *
 * The shell stacks below md and returns to a row at the same breakpoint the
 * sidebar uses (md:block). An unprefixed flex-row would put the row back.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(__dirname, "..");

export function phoneShellProblems(className: string): string[] {
  const tokens = new Set(className.trim().split(/\s+/));
  const problems: string[] = [];
  if (!tokens.has("flex")) problems.push("not a flex shell");
  if (!tokens.has("flex-col")) problems.push("phone direction is not flex-col");
  if (tokens.has("flex-row")) problems.push("unprefixed flex-row wins on a phone");
  if (!tokens.has("md:flex-row")) problems.push("md row is missing");
  return problems;
}

/** Wide tables must scroll inside the article. max-width: 100% does not cap them. */
export function tableScrollProblems(source: string): string[] {
  const problems: string[] = [];
  if (!source.includes('querySelectorAll<HTMLTableElement>(".prose-docs table")')) {
    problems.push("tables are not wrapped");
  }
  if (!source.includes("data-table-scroll")) problems.push("wrapper marker missing");
  if (!source.includes('wrap.className = "overflow-x-auto"')) problems.push("wrapper does not scroll");
  return problems;
}

function shellClass(source: string, file: string): string {
  const match = source.match(/<div class="([^"]+)">\s*<!-- Sidebar -->/);
  if (!match) throw new Error(`${file} has no sidebar shell`);
  return match[1];
}

describe("docs and API shells fit a phone (landing#785)", () => {
  it("flags the row that squeezes the article and accepts a stacked shell", () => {
    expect(phoneShellProblems("flex gap-10")).toEqual([
      "phone direction is not flex-col",
      "md row is missing",
    ]);
    expect(phoneShellProblems("flex flex-row gap-10")).toContain(
      "unprefixed flex-row wins on a phone",
    );
    expect(phoneShellProblems("flex flex-col md:flex-row md:gap-10")).toEqual([]);
  });

  it("DocsLayout and ApiLayout stack below the sidebar breakpoint", () => {
    for (const file of ["src/layouts/DocsLayout.astro", "src/layouts/ApiLayout.astro"]) {
      const source = readFileSync(resolve(ROOT, file), "utf-8");
      const className = shellClass(source, file);
      expect(phoneShellProblems(className), `${file} class="${className}"`).toEqual([]);
      expect(tableScrollProblems(source), file).toEqual([]);
    }
  });

  it("flags a layout that still lets a wide table widen the page", () => {
    expect(tableScrollProblems('<div class="flex flex-col md:flex-row">')).toEqual([
      "tables are not wrapped",
      "wrapper marker missing",
      "wrapper does not scroll",
    ]);
  });
});
