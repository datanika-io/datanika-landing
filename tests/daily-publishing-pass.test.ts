/**
 * Daily publishing pass (landing#789).
 *
 * The blog in src/content/blog is the canonical. Each channel is a row with
 * the same gates. A row with no account is not due. A syndication target
 * whose canonical file is absent is not due. An empty result is a finished
 * pass: the one-a-day ceiling is not a quota.
 *
 * The planted cases are what make this able to fail. Mark-everything-due
 * fails the absent-file and null-account cases. Mark-nothing-due fails the
 * planted file on the dev.to row.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

/** Founder decision, 2026-08-30. Do not weaken. The scheduled-drafts guard is the other copy. */
export const MIN_GAP_DAYS = 2;

/** Empty UTC days that stay empty. Never a publish date for a backfill. */
export const DO_NOT_FILL = ["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01"] as const;

/** Stay unpublished, including when a list marks one of them actionable. */
export const HOLDS = [
  "datanika-vs-modern-data-stack",
  "email-change-confirmed-at-the-new-address",
] as const;

export type ChannelRow = {
  id: string;
  /** Set only when the account already exists. Null is not due. */
  account: string | null;
};

/** dev.to is the row with an account. The others wait on landing#382. */
export const CHANNELS: ChannelRow[] = [
  { id: "devto", account: "eu_ti_f127c5b5d7535b7174f" },
  { id: "reddit", account: null },
  { id: "hackernews", account: null },
  { id: "producthunt", account: null },
  { id: "dlt-slack", account: null },
  { id: "dbt-slack", account: null },
];

export type SyndicationTarget = {
  channelId: string;
  slug: string;
};

export type LiveCandidate = {
  slug: string;
  publishedAt: string;
  canonicalStatus: number;
};

const DAY_MS = 86_400_000;

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function hasAccount(row: ChannelRow | undefined): row is ChannelRow & { account: string } {
  return Boolean(row && row.account && row.account !== "datanika");
}

/**
 * Targets that survive the file and account gates. Holds are not due.
 * An empty return is a legal pass.
 */
export function dueTargets(
  channels: readonly ChannelRow[],
  targets: readonly SyndicationTarget[],
  canonicalFiles: ReadonlySet<string>,
): SyndicationTarget[] {
  const byId = new Map(channels.map((row) => [row.id, row]));
  const held = new Set<string>(HOLDS);
  return targets.filter((target) => {
    if (!hasAccount(byId.get(target.channelId))) return false;
    if (!canonicalFiles.has(`${target.slug}.md`)) return false;
    if (held.has(target.slug)) return false;
    return true;
  });
}

/**
 * Oldest already-live unsyndicated post for one channel row.
 * Null when the row has no account, and null when nothing is live.
 */
export function oldestSendable(
  channel: ChannelRow,
  candidates: readonly LiveCandidate[],
  canonicalFiles: ReadonlySet<string>,
  todayUtc: string,
): string | null {
  if (!hasAccount(channel)) return null;
  const held = new Set<string>(HOLDS);
  const ranked = candidates
    .filter((candidate) => candidate.canonicalStatus === 200)
    .filter((candidate) => candidate.publishedAt !== "" && candidate.publishedAt <= todayUtc)
    .filter((candidate) => canonicalFiles.has(`${candidate.slug}.md`))
    .filter((candidate) => !held.has(candidate.slug))
    .slice()
    .sort(
      (a, b) => a.publishedAt.localeCompare(b.publishedAt) || a.slug.localeCompare(b.slug),
    );
  return ranked[0]?.slug ?? null;
}

/** Earliest canonical date that is not a backdate and respects MIN_GAP_DAYS. */
export function nextCanonicalDate(latestPublishedAt: string, todayUtc: string): string {
  if (MIN_GAP_DAYS !== 2) {
    throw new Error("MIN_GAP_DAYS stays 2");
  }
  let cursor = todayUtc;
  if (latestPublishedAt) {
    const earliest = addDays(latestPublishedAt, MIN_GAP_DAYS);
    if (earliest > cursor) cursor = earliest;
  }
  const blocked = new Set<string>(DO_NOT_FILL);
  for (let i = 0; i < 14; i++) {
    if (!blocked.has(cursor)) {
      if (cursor < todayUtc) throw new Error("refusing to backdate");
      return cursor;
    }
    cursor = addDays(cursor, 1);
  }
  throw new Error("no legal publish date within 14 days");
}

const PLANTED = new Set(["planted-live-post.md"]);
const DEVTO = CHANNELS[0];

describe("daily publishing pass", () => {
  it("keeps MIN_GAP_DAYS at 2 in this file and in the scheduled-drafts guard", () => {
    expect(MIN_GAP_DAYS).toBe(2);
    const cadence = readFileSync(resolve(__dirname, "scheduled-drafts.test.ts"), "utf-8");
    expect(cadence).toMatch(/const MIN_GAP_DAYS = 2;/);
  });

  it("an absent canonical file does not count as due", () => {
    const due = dueTargets(
      CHANNELS,
      [{ channelId: "devto", slug: "planted-missing" }],
      PLANTED,
    );
    expect(due).toEqual([]);
  });

  it("a channel with no account does not count as due", () => {
    for (const row of CHANNELS) {
      if (row.account !== null) continue;
      const due = dueTargets(
        CHANNELS,
        [{ channelId: row.id, slug: "planted-live-post" }],
        PLANTED,
      );
      expect(due, row.id).toEqual([]);
      expect(
        oldestSendable(
          row,
          [{ slug: "planted-live-post", publishedAt: "2026-11-02", canonicalStatus: 200 }],
          PLANTED,
          "2026-12-03",
        ),
      ).toBeNull();
    }
    expect(CHANNELS.filter((row) => row.account === null).length).toBeGreaterThan(0);
  });

  it("dev.to with its account and a canonical file is due", () => {
    expect(DEVTO.account).toBe("eu_ti_f127c5b5d7535b7174f");
    expect(DEVTO.account).not.toBe("datanika");
    const due = dueTargets(
      CHANNELS,
      [{ channelId: "devto", slug: "planted-live-post" }],
      PLANTED,
    );
    expect(due).toEqual([{ channelId: "devto", slug: "planted-live-post" }]);
  });

  it("the wrong dev.to username is not an account row", () => {
    const wrong: ChannelRow = { id: "devto", account: "datanika" };
    expect(
      dueTargets([wrong], [{ channelId: "devto", slug: "planted-live-post" }], PLANTED),
    ).toEqual([]);
    expect(
      oldestSendable(
        wrong,
        [{ slug: "planted-live-post", publishedAt: "2026-11-02", canonicalStatus: 200 }],
        PLANTED,
        "2026-12-03",
      ),
    ).toBeNull();
  });

  it("held posts stay unpublished even when the file exists", () => {
    for (const slug of HOLDS) {
      const files = new Set([`${slug}.md`]);
      expect(dueTargets(CHANNELS, [{ channelId: "devto", slug }], files)).toEqual([]);
      expect(
        oldestSendable(
          DEVTO,
          [{ slug, publishedAt: "2026-11-02", canonicalStatus: 200 }],
          files,
          "2026-12-03",
        ),
      ).toBeNull();
    }
  });

  it("an empty target list stays empty", () => {
    expect(dueTargets(CHANNELS, [], PLANTED)).toEqual([]);
    expect(oldestSendable(DEVTO, [], PLANTED, "2026-12-03")).toBeNull();
  });

  it("sends the oldest already-live post and skips a missing file, a 404, and a future date", () => {
    const files = new Set([
      "newer-live.md",
      "held-neighbour.md",
      "datanika-vs-modern-data-stack.md",
      "future-post.md",
      "blank-date.md",
    ]);
    const choice = oldestSendable(
      DEVTO,
      [
        { slug: "older-missing", publishedAt: "2026-10-01", canonicalStatus: 200 },
        { slug: "older-unbuilt", publishedAt: "2026-10-02", canonicalStatus: 404 },
        { slug: "future-post", publishedAt: "2026-12-20", canonicalStatus: 200 },
        { slug: "blank-date", publishedAt: "", canonicalStatus: 200 },
        { slug: "datanika-vs-modern-data-stack", publishedAt: "2026-10-03", canonicalStatus: 200 },
        { slug: "newer-live", publishedAt: "2026-11-04", canonicalStatus: 200 },
        { slug: "held-neighbour", publishedAt: "2026-11-02", canonicalStatus: 200 },
      ],
      files,
      "2026-12-03",
    );
    expect(choice).toBe("held-neighbour");
  });

  it("dates a new canonical on the next legal day and does not fill the empty ones", () => {
    expect(nextCanonicalDate("2026-11-26", "2026-12-03")).toBe("2026-12-03");
    expect(nextCanonicalDate("2026-12-02", "2026-12-03")).toBe("2026-12-04");
    expect(nextCanonicalDate("2026-11-26", "2026-11-28")).toBe("2026-12-02");
    expect(nextCanonicalDate("", "2026-12-03")).toBe("2026-12-03");
    for (const day of DO_NOT_FILL) {
      expect(nextCanonicalDate("2026-11-26", day)).not.toBe(day);
      expect(nextCanonicalDate("2026-11-26", day) >= "2026-12-02").toBe(true);
    }
    let cursor = "2026-11-26";
    for (let i = 0; i < 12; i++) {
      const next = nextCanonicalDate("2026-11-26", cursor);
      expect(next >= cursor).toBe(true);
      expect(DO_NOT_FILL).not.toContain(next);
      cursor = addDays(cursor, 1);
    }
  });

  it("the rules file states this pass where an agent reads before planning", () => {
    const rules = readFileSync(resolve(__dirname, "../docs/GROWTH_RULES.md"), "utf-8");
    const required = [
      "## Daily publishing pass (2026-12-03, landing#789)",
      "tests/daily-publishing-pass.test.ts",
      "MIN_GAP_DAYS = 2",
      "eu_ti_f127c5b5d7535b7174f",
      "username=datanika` is wrong",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "datanika-vs-modern-data-stack",
      "email-change-confirmed-at-the-new-address",
      "landing#382",
      "landing#789",
      "landing#790",
      "--allow-burst",
      "Kane Lim",
      "Luis Cruz",
      "Raju Dandigam",
    ];
    const missing = required.filter((sentence) => !rules.includes(sentence));
    expect(missing, missing.join("\n")).toEqual([]);
  });
});
