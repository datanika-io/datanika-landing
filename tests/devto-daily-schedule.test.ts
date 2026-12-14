import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The daily sender is a schedule on the default branch. These assertions
 * read the workflow and the script. They do not call dev.to.
 */

const workflow = readFileSync(
  resolve(".github/workflows/devto-daily.yml"),
  "utf8",
).replace(/\r\n/g, "\n");
const script = readFileSync(resolve("scripts/devto_daily.py"), "utf8").replace(
  /\r\n/g,
  "\n",
);

function cron(): { hour: number; minute: number } {
  const match = workflow.match(/cron:\s*"(\d+) (\d+) \* \* \*"/);
  if (!match) throw new Error("daily sender cron is missing");
  return { minute: Number(match[1]), hour: Number(match[2]) };
}

describe("dev.to daily schedule", () => {
  it("runs later than the 15:07 UTC liveness check", () => {
    const { hour, minute } = cron();
    expect(hour * 60 + minute).toBeGreaterThan(15 * 60 + 7);
  });

  it("waits a random time before it asks dev.to for anything", () => {
    const wait = workflow.indexOf("sleep $((RANDOM % 7200))");
    const send = workflow.indexOf("python scripts/devto_daily.py");
    expect(wait).toBeGreaterThan(-1);
    expect(send).toBeGreaterThan(wait);
  });

  it("checks out main and does not start from a pull request", () => {
    expect(workflow).toContain("ref: main");
    expect(workflow).not.toContain("workflow_dispatch");
    expect(workflow).not.toContain("pull_request");
  });

  it("says the schedule stays inert until a later promotion", () => {
    expect(workflow).toContain("does not start until a later promotion");
  });

  it("posts at most one live article and never sets a publication timestamp", () => {
    expect(workflow).not.toMatch(/allow[-_]burst/);
    expect(script).not.toMatch(/allow[-_]burst/);
    expect(script).toContain('"published": True');
    expect(script).toContain('article.get("published_at")');
    expect(script).not.toMatch(/["']published_at["']\s*:/);
    expect(script).toContain("eu_ti_f127c5b5d7535b7174f");
    expect(script).toContain("WINDOW_MINUTE = 7");
  });
});
