/**
 * Validates scheduled posts exist in the source tree with the correct
 * `publishedAt` frontmatter, and that future-dated posts are filtered
 * out of the built blog index by the `isPostVisible` helper wired into
 * the 4 `getCollection('blog')` call sites (#192 / G6).
 *
 * Pair with the Infra-owned daily rebuild cron so scheduled posts
 * auto-publish on their target date: when the cron fires and `new Date()`
 * crosses `publishedAt`, the post appears in the next build.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync, readdirSync } from "fs";
import { resolve } from "path";

const BLOG_DIR = resolve(__dirname, "../src/content/blog");

/**
 * Strictly after `today` (`YYYY-MM-DD`, UTC). A date of today is visible in
 * the build, not future.
 *
 * Anti-vacuity for the cadence assertion. `minGapDays` of an empty list is
 * Infinity, which satisfies "at least two days apart" while measuring nothing.
 * The previous check required the live future queue to contain more than five
 * posts. That pinned the September 2026 backlog: on 2026-11-08 the last
 * `publishedAt` was 2026-11-06, the queue was empty because it had drained,
 * and this file failed Deploy Landing's test step — so the daily rebuild
 * never published (landing#732). An empty queue is a drained schedule. A dead
 * selector is what has to go red, on the planted dates below, which do not
 * need the corpus to hold a backlog.
 */
function isFuturePublishDate(publishedAt: string | undefined, today: string): boolean {
  return Boolean(publishedAt && publishedAt > today);
}

function readFrontmatter(filename: string): Record<string, string> {
  const file = resolve(BLOG_DIR, filename);
  expect(existsSync(file), `Missing: ${filename}`).toBe(true);
  const content = readFileSync(file, "utf-8");
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  expect(fmMatch, `No frontmatter in ${filename}`).not.toBeNull();
  const fm: Record<string, string> = {};
  for (const line of fmMatch![1].split(/\r?\n/)) {
    const m = line.match(/^(\w+):\s*(.+)/);
    if (m) fm[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return fm;
}

const scheduledPosts = [
  { file: "billing-provider-migration.md", date: "2026-04-18", publishedAt: "2026-04-18", category: "engineering", titleContains: "Payment Provider" },
  { file: "temp-file-cleanup.md", date: "2026-04-21", publishedAt: "2026-04-21", category: "engineering", titleContains: "Filled My Disk" },
  // Issue #257 / #258 — queued as a staggered pair so they don't land on the
  // same day. The 5-day gap is the point: two posts published together read as
  // a content dump, and the second one buries the first in the index and RSS.
  { file: "sso-saml-oidc-enterprise.md", date: "2026-07-25", publishedAt: "2026-07-25", category: "product", titleContains: "SSO for Enterprise" },
  { file: "why-we-built-datanika.md", date: "2026-07-30", publishedAt: "2026-07-30", category: "company", titleContains: "One Tool Instead of Five" },
  // Issue #261 — third in the queue, same 5-day spacing. Held until 2026-08-04
  // deliberately: the post points at the official MCP registry listing, which
  // only went live 2026-07-21.
  { file: "datanika-mcp-server-launch.md", date: "2026-08-04", publishedAt: "2026-08-04", category: "product", titleContains: "Now an MCP Server" },
  // core#445 write tools. Held while the consent screen still described every
  // grant as read-only (core#450) — announcing "you decide knowingly" would have
  // marketed a property we didn't yet deliver. core#463 fixed the screen and it
  // was verified end-to-end against prod, so this ships 5 days after the MCP
  // launch post rather than colliding with it.
  { file: "mcp-write-tools-consent-scope.md", date: "2026-08-09", publishedAt: "2026-08-09", category: "product", titleContains: "If You Say So Once" },
  // Founder decision 2026-08-30: at most one post every two days. Four posts
  // landed on 2026-08-30 because agents produce in bursts and readers do not.
  // Three were rescheduled to 09-01 / 09-03 / 09-05; the fourth
  // (mongodb-authentication-failed-authsource) stayed on 08-30 because
  // src/content/connectors/mongodb.md links to it twice from a live page —
  // hiding it would have 404'd a shipped internal link, which is the exact
  // defect tests/internal-links-resolve.test.ts exists to prevent.
  //
  // Safe to reschedule only because all four were `URL is unknown to Google,
  // lastCrawl=never` when the decision was made. The publishedAt filter removes
  // a post from static paths as well as listings, so a future date on a CRAWLED
  // post is a 404, not a delay. Re-verify crawl state before moving any post.
  { file: "password-reset-and-change.md", date: "2026-09-01", publishedAt: "2026-09-01", category: "changelog", titleContains: "password reset and password change are live" },
  { file: "dbt-incremental-duplicates-null-unique-key.md", date: "2026-09-03", publishedAt: "2026-09-03", category: "engineering", titleContains: "Duplicate Rows When" },
  { file: "trigger-pipelines-from-ci-cd.md", date: "2026-09-05", publishedAt: "2026-09-05", category: "tutorial", titleContains: "Triggering Data Pipelines from CI/CD" },
  // 2026-09-07 is the next free slot under the ≤1-post-per-2-days rule with
  // 09-01 / 09-03 / 09-05 taken. Verified renderable by temporarily backdating
  // `publishedAt` and building — a green build proves nothing about a scheduled
  // post, because a future date is excluded from the output entirely.
  { file: "customer-360-hubspot-stripe.md", date: "2026-09-07", publishedAt: "2026-09-07", category: "tutorial", titleContains: "Customer 360 from HubSpot and Stripe" },
  // 🚨 These FIVE were written and merged UNGUARDED — none appeared in this
  // array until 2026-09-07, while all five were already sitting in the tree with
  // future dates, the nearest of them two days out. That gap is invisible by
  // construction: a scheduled post is *supposed* to be absent from `dist/`, so a
  // typo'd `publishedAt` (2027 for 2026, or a date that never arrives) produces
  // a post that silently never publishes, a green build, and no signal anywhere.
  // The guard is the only thing that reads these values before the date does.
  //
  // ⚠️ I first believed there were three. The two extra were found by the
  // DERIVED check at the bottom of this file, not by reading — my own sweep had
  // grepped `date:` and summarised the counts, which showed 09-09 and 09-11 as
  // numbers without ever naming the files behind them. That is the difference
  // between a census and an inventory, and it is why membership is derived.
  { file: "github-actions-pipefail-exit-code.md", date: "2026-09-09", publishedAt: "2026-09-09", category: "engineering", titleContains: "Eight Nights While Twelve Tests Failed" },
  { file: "alerts-that-could-never-fire.md", date: "2026-09-11", publishedAt: "2026-09-11", category: "engineering", titleContains: "Four Alerts That Could Never Fire" },
  { file: "a-red-that-proves-nothing.md", date: "2026-09-13", publishedAt: "2026-09-13", category: "engineering", titleContains: "Went Red for Doing Its Job" },
  { file: "watchdog-workflow-with-no-file.md", date: "2026-09-15", publishedAt: "2026-09-15", category: "engineering", titleContains: "Four Identical Red Runs" },
  { file: "guard-matched-the-comment.md", date: "2026-09-17", publishedAt: "2026-09-17", category: "engineering", titleContains: "Still Talked About the Fix" },
  // 2026-09-19 is the next free slot under the ≤1-post-per-2-days rule.
  { file: "does-not-close-closed-it.md", date: "2026-09-21", publishedAt: "2026-09-21", category: "engineering", titleContains: "Does Not Close" },
  // Growth rebalance 2026-09-15 (landing#564): the queue still broke the blog-mix
  // floor from 2026-09-27. `no-dbt-adapter-for-mysql` (tutorial) moves 10-13 -> 09-27.
  // `stale-beliefs-across-a-boundary` keeps 09-29, and it links to
  // `loud-bug-silent-fix` — so loud moves EARLIER (09-27 -> 09-25) rather than past
  // the post that links to it. `tar-deploy-never-deletes` takes 10-01 and the six
  // posts after it shift +2. Cadence unchanged: one post every two days.
  // Link order between scheduled posts is enforced by tests/blog-link-order.test.ts,
  // because a future-dated post is absent from dist/ and no build-time check sees it.
  { file: "tar-deploy-never-deletes.md", date: "2026-10-03", publishedAt: "2026-10-03", category: "engineering", titleContains: "Still Running in Production" },
  { file: "loud-bug-silent-fix.md", date: "2026-09-25", publishedAt: "2026-09-25", category: "engineering", titleContains: "Is Loud, 0" },
  { file: "stale-beliefs-across-a-boundary.md", date: "2026-10-01", publishedAt: "2026-10-01", category: "engineering", titleContains: "Two Stale Beliefs" },
  { file: "broken-probe-better-story.md", date: "2026-10-07", publishedAt: "2026-10-07", category: "engineering", titleContains: "Broken Probe" },
  { file: "rules-with-no-disposal-step.md", date: "2026-10-09", publishedAt: "2026-10-09", category: "engineering", titleContains: "556 Files" },
  { file: "check-with-one-answer.md", date: "2026-10-11", publishedAt: "2026-10-11", category: "engineering", titleContains: "Nothing To Do" },
  { file: "cron-declared-vs-honoured.md", date: "2026-10-17", publishedAt: "2026-10-17", category: "engineering", titleContains: "07:29" },
  { file: "correct-measurement-wrong-criterion.md", date: "2026-10-21", publishedAt: "2026-10-21", category: "engineering", titleContains: "Nineteen Published Files" },
  { file: "field-that-looks-like-a-control.md", date: "2026-10-25", publishedAt: "2026-10-25", category: "engineering", titleContains: "More Wrong One Field Became" },
  { file: "no-dbt-adapter-for-mysql.md", date: "2026-09-29", publishedAt: "2026-09-29", category: "tutorial", titleContains: "dbt Adapter for MySQL" },

  // Growth rebalance 2026-09-11 (landing#564): the queue was 14/15 `engineering`,
  // which breaches the stated blog-mix floor (3 non-engineering in the last 10
  // published) from 2026-09-27. Two connector tutorials are interleaved at 09-19
  // and 09-23 and everything after them shifts +2/+4 days; the founder's
  // 2026-08-30 one-post-per-two-days cadence is preserved, so rebalancing had to
  // move dates rather than fill the intervening days.
  // Safe to move: all of these are future-dated, so `isPostVisible` has always
  // filtered them out of static paths — none has ever been a crawlable URL.
  { file: "google-sheets-share-step.md", date: "2026-09-19", publishedAt: "2026-09-19", category: "tutorial", titleContains: "Share Step" },
  { file: "airtable-linked-records.md", date: "2026-09-23", publishedAt: "2026-09-23", category: "tutorial", titleContains: "Record IDs" },
  { file: "subtraction-is-not-a-proof.md", date: "2026-10-27", publishedAt: "2026-10-27", category: "engineering", titleContains: "Subtraction Is Not a Proof" },
  // Growth 2026-09-15 (landing#564): the first residual non-engineering post takes
  // 10-09, the last slot that still holds the blog-mix floor. The four engineering
  // posts after it each move +2. Two more non-engineering posts were still needed,
  // at or before the slots then dated 10-13 and 10-17.
  { file: "nested-json-child-tables.md", date: "2026-10-15", publishedAt: "2026-10-15", category: "tutorial", titleContains: "109 Rows for 17 Products" },
  // Growth 2026-09-15 (landing#564), later the same day: those two posts take 10-13 and 10-17.
  // The engineering posts they displace move to 10-15, 10-19 and 10-21, and blog_mix.py then
  // reports no breach through the end of the queue.
  { file: "test-connection-three-answers.md", date: "2026-10-19", publishedAt: "2026-10-19", category: "product", titleContains: "Three Answers" },
  { file: "mysql-to-postgres-four-checks.md", date: "2026-10-23", publishedAt: "2026-10-23", category: "tutorial", titleContains: "Four Checks" },
  // Growth 2026-09-23 (landing#675): three connector posts, filling gaps in the
  // existing rhythm rather than displacing anything. blog_mix.py measured 19 of 37
  // connector guides as the subject of no post, and the floor holding at exactly 3
  // in every window 09-25 -> 10-21 — zero margin. These six subjects (clickhouse,
  // mssql, synapse, snowflake, redshift, databricks) take coverage to 13 of 37 and
  // lift the projected floor to 4-5 from 09-27 onward. All three are
  // non-engineering, which is why filling the gap and raising the margin are one act.
  //
  // 🔴 CORRECTED 2026-09-24 (Growth, landing#675). "Filling gaps in the existing
  // rhythm" IS the thing the founder's 2026-08-30 decision forbids: those three
  // posts went into the intervening days, which put SIX pairs of consecutive
  // publish dates into the queue. The 2026-09-11 rebalance six comment-blocks
  // above had got this right and said so in as many words — "rebalancing had to
  // move dates rather than fill the intervening days" — so the rule was not just
  // recorded, it was recorded in this file, twelve days earlier, by this
  // department. Nothing went red because until today nothing read the SPACING;
  // the guard below now does. The whole future queue has been re-gridded onto a
  // strict 2-day cadence with its ORDER PRESERVED, which is why the blog-mix
  // projection is unchanged: that floor is a property of the sequence, not of
  // the dates. Measured after the change — 0 gaps under 2 days, first breach none.
  { file: "clickhouse-two-protocols-one-test.md", date: "2026-09-27", publishedAt: "2026-09-27", category: "tutorial", titleContains: "Two Protocols" },
  { file: "sql-server-synapse-encrypted-not-verified.md", date: "2026-10-05", publishedAt: "2026-10-05", category: "product", titleContains: "Certificate Is Not Verified" },
  { file: "snowflake-redshift-databricks-load-vs-transform.md", date: "2026-10-13", publishedAt: "2026-10-13", category: "product", titleContains: "Transforming Inside It" },
  // Growth 2026-09-24 (landing#675): two more connector posts, taking coverage
  // from 13 to 7 of 37 uncovered. Appended at the end of the re-gridded queue
  // rather than interleaved, deliberately: inserting would reorder the sequence,
  // and inter-post links are ordered by publish date (blog-link-order.test.ts).
  // Appending is the only placement that cannot disturb either that or the floor.
  { file: "sqlite-duckdb-parquet-two-containers.md", date: "2026-10-29", publishedAt: "2026-10-29", category: "tutorial", titleContains: "Can't See the File" },
  { file: "google-ads-facebook-ads-ga4-credentials.md", date: "2026-10-31", publishedAt: "2026-10-31", category: "tutorial", titleContains: "Three Credential Models" },
  { file: "jira-notion-zendesk-current-state-not-history.md", date: "2026-11-02", publishedAt: "2026-11-02", category: "product", titleContains: "Current State, Not History" },
  // Growth 2026-09-24 (landing#675): the last two addressable connector subjects.
  // blog_mix.py had `kafka, openapi, s3, salesforce` as the subject of no post;
  // these two take it to `s3, salesforce`, and neither of those is writable —
  // `s3` is withdrawn in core and must not be marketed, and `salesforce`'s own
  // setup guide instructs two fields the shipped schema does not have
  // (landing#698), so a post would have become the fiction's second surface.
  //
  // APPENDED at 11-04 / 11-06 rather than interleaved, for the reason the
  // 2026-09-24 correction three blocks above spells out: inserting reorders the
  // sequence, and both the blog-mix floor and the inter-post link order are
  // properties of the sequence rather than of the dates. 11-02 -> 11-04 -> 11-06
  // keeps the strict 2-day cadence the guard below now enforces.
  { file: "kafka-credentials-on-the-connection.md", date: "2026-11-04", publishedAt: "2026-11-04", category: "tutorial", titleContains: "Kafka Password Does Not Go" },
  { file: "openapi-spec-what-it-must-declare.md", date: "2026-11-06", publishedAt: "2026-11-06", category: "tutorial", titleContains: "If the Spec Declares Three Things" },
  // Growth 2026-11-20 (landing#765). Four posts for behavior already on core
  // production. Founder, 2026-11-20: space them two days apart. Cancel stays
  // 2026-11-20, so a build on that UTC day shows it. The other three are
  // future-dated. The cadence guard below reads that future queue, and
  // MIN_GAP_DAYS stays 2. Membership here pins the frontmatter.
  { file: "cancel-keeps-the-loaded-chunk.md", date: "2026-11-20", publishedAt: "2026-11-20", category: "product", titleContains: "Chunk Already Loaded" },
  { file: "language-switcher-before-sign-in.md", date: "2026-11-22", publishedAt: "2026-11-22", category: "product", titleContains: "Language Switcher Is on the Sign-in Pages" },
  { file: "email-change-confirmed-at-the-new-address.md", date: "2026-11-24", publishedAt: "2026-11-24", category: "product", titleContains: "Confirmed at the New Address" },
  { file: "foreign-backup-needs-confirmation.md", date: "2026-11-26", publishedAt: "2026-11-26", category: "product", titleContains: "Waits for Confirmation" },
  // Growth 2026-12-12 (landing#822). Three weeks at MIN_GAP_DAYS = 2.
  // The cadence walk reads future publishedAt from the files. These pins
  // are the membership check. Dates stay in the future relative to 2026-12-12.
  { file: "catalog-lists-the-table-after-the-load.md", date: "2026-12-13", publishedAt: "2026-12-13", category: "product", titleContains: "Catalog Lists a Table" },
  { file: "audit-log-entries-are-not-edited.md", date: "2026-12-15", publishedAt: "2026-12-15", category: "product", titleContains: "Audit Log Entry" },
  { file: "downstream-keeps-its-own-schedule.md", date: "2026-12-17", publishedAt: "2026-12-17", category: "tutorial", titleContains: "Downstream Node Keeps Its Own Schedule" },
  { file: "csv-json-parquet-file-upload.md", date: "2026-12-19", publishedAt: "2026-12-19", category: "tutorial", titleContains: "CSV, JSON, or Parquet" },
  { file: "cursor-moves-after-a-successful-run.md", date: "2026-12-21", publishedAt: "2026-12-21", category: "product", titleContains: "Cursor Moves After a Successful Run" },
  { file: "schema-contract-evolve-freeze-discard.md", date: "2026-12-23", publishedAt: "2026-12-23", category: "product", titleContains: "Evolve, Freeze, or Discard" },
  { file: "four-roles-and-an-invitation.md", date: "2026-12-25", publishedAt: "2026-12-25", category: "product", titleContains: "Four Roles" },
  { file: "run-history-filters-the-list.md", date: "2026-12-27", publishedAt: "2026-12-27", category: "tutorial", titleContains: "Run History Filters" },
  { file: "pipeline-command-is-run-build-or-test.md", date: "2026-12-29", publishedAt: "2026-12-29", category: "tutorial", titleContains: "Run, Build, Test, Seed, Snapshot, or Compile" },
  { file: "source-freshness-warn-and-error.md", date: "2026-12-31", publishedAt: "2026-12-31", category: "product", titleContains: "Source Freshness" },
  { file: "preview-sql-compiles-before-the-run.md", date: "2027-01-02", publishedAt: "2027-01-02", category: "tutorial", titleContains: "Preview SQL Compiles" },
  { file: "contact-form-telegram-delivery.md", date: "2027-01-04", publishedAt: "2027-01-04", category: "product", titleContains: "Contact Form Sends a Message" },
  { file: "file-source-single-table-merge.md", date: "2027-01-06", publishedAt: "2027-01-06", category: "tutorial", titleContains: "File Source Merge" },
];

const publishedScheduledPosts = [
  { file: "security-tests-before-launch.md", date: "2026-04-15", category: "engineering", titleContains: "Security Tests" },
];

describe("scheduled posts with publishedAt in the future", () => {
  for (const post of scheduledPosts) {
    describe(post.file, () => {
      const fm = readFrontmatter(post.file);

      it(`has publishedAt ${post.publishedAt}`, () => {
        expect(fm.publishedAt).toBe(post.publishedAt);
      });

      it("does NOT have draft: true (migrated to publishedAt pattern)", () => {
        expect(fm.draft).toBeUndefined();
      });

      it(`has date ${post.date}`, () => {
        expect(fm.date).toBe(post.date);
      });

      it(`has category ${post.category}`, () => {
        expect(fm.category).toBe(post.category);
      });

      it("has title", () => {
        expect(fm.title).toContain(post.titleContains);
      });
    });
  }
});

describe("published scheduled posts have draft: false", () => {
  for (const post of publishedScheduledPosts) {
    describe(post.file, () => {
      const fm = readFrontmatter(post.file);

      it("has draft: false", () => {
        expect(fm.draft).toBe("false");
      });

      it(`has date ${post.date}`, () => {
        expect(fm.date).toBe(post.date);
      });

      it("has title", () => {
        expect(fm.title).toContain(post.titleContains);
      });
    });
  }
});

// ---------------------------------------------------------------------------
// The four surfaces the schema docstring promises publishedAt filters:
// listings, RSS, OG, and the post's own static path. Verified in all four on
// 2026-08-30 against a real build, plus the sitemap (which @astrojs/sitemap
// derives from static paths, so it follows for free — asserted anyway, because
// "follows for free" is how the /scripts/benchmark 404 survived four months).
// ---------------------------------------------------------------------------
const DIST = resolve(__dirname, "../dist");
const slugOf = (file: string) => file.replace(/\.md$/, "");

describe("future-dated posts are absent from every published surface", () => {
  // Date-aware: only assert absence for posts whose publishedAt is still
  // in the future. On the publish day itself (publishedAt == today), the
  // post correctly appears and must be excluded from the absence check.
  // Mirrors the isPostVisible helper logic.
  const today = new Date().toISOString().slice(0, 10);
  const futureDrafts = scheduledPosts.filter((p) => p.publishedAt > today);
  const built = existsSync(resolve(DIST, "blog/index.html"));

  // POSITIVE CONTROL. Every assertion below is an absence, and absence is
  // exactly what an empty or missing artifact produces — so without this, a
  // build that emitted nothing would pass the whole suite. This anchor post
  // has no publishedAt, so it is unconditionally visible; if it is missing,
  // the artifacts are not trustworthy and the absence checks prove nothing.
  const ANCHOR = { slug: "introducing-datanika", titleFragment: "Introducing Datanika" };

  it("dist/ was built and contains the anchor post (control for the absence checks)", () => {
    expect(built, "dist/blog/index.html missing — run `npm run build` first").toBe(true);
    expect(existsSync(resolve(DIST, `blog/${ANCHOR.slug}/index.html`))).toBe(true);
    expect(readFileSync(resolve(DIST, "blog/index.html"), "utf-8")).toContain(
      ANCHOR.titleFragment,
    );
    expect(readFileSync(resolve(DIST, "rss.xml"), "utf-8")).toContain(ANCHOR.slug);
    expect(existsSync(resolve(DIST, `og/blog/${ANCHOR.slug}.png`))).toBe(true);
    expect(readFileSync(resolve(DIST, "sitemap-0.xml"), "utf-8")).toContain(ANCHOR.slug);
  });

  for (const post of futureDrafts) {
    const slug = slugOf(post.file);
    describe(`${post.file} (publishedAt ${post.publishedAt}, still future)`, () => {
      it("has no static path of its own", () => {
        expect(existsSync(resolve(DIST, `blog/${slug}/index.html`))).toBe(false);
      });
      it("is not in the blog index", () => {
        expect(readFileSync(resolve(DIST, "blog/index.html"), "utf-8")).not.toContain(
          post.titleContains,
        );
      });
      it("is not in the RSS feed", () => {
        expect(readFileSync(resolve(DIST, "rss.xml"), "utf-8")).not.toContain(slug);
      });
      it("has no OG image generated", () => {
        expect(existsSync(resolve(DIST, `og/blog/${slug}.png`))).toBe(false);
      });
      it("is not in the sitemap", () => {
        expect(readFileSync(resolve(DIST, "sitemap-0.xml"), "utf-8")).not.toContain(slug);
      });
    });
  }
});

/**
 * 🚨 Membership is DERIVED, because a hand-maintained list of scheduled posts
 * silently stopped matching the tree.
 *
 * Measured 2026-09-07: three future-dated posts — `a-red-that-proves-nothing`
 * (09-13), `watchdog-workflow-with-no-file` (09-15) and `guard-matched-the-comment`
 * (09-17) — were merged and sitting in the tree while appearing in NO test in
 * this repository. Everything above walks `scheduledPosts`, so a post absent
 * from that array is not "partially covered": it is unseen.
 *
 * 🔑 **The gap is invisible by construction, which is why it needs a derived
 * check rather than care.** A scheduled post is *supposed* to be absent from
 * `dist/` — no page, no sitemap entry, no RSS row. So a `publishedAt` typo
 * (2027 for 2026, or a date that simply never arrives) produces a post that
 * silently never publishes, a green build, and no signal anywhere. There is no
 * observable difference between "correctly waiting" and "will wait forever".
 * This assertion is the only thing that reads those dates before the calendar
 * does.
 */
describe("every future-dated post is covered by this file", () => {
  const ALL = readdirSync(BLOG_DIR).filter((f) => f.endsWith(".md"));

  it("the corpus is non-trivial (guards a dead walk)", () => {
    expect(ALL.length).toBeGreaterThan(30);
  });

  it("no future-dated post is missing from scheduledPosts", () => {
    const today = new Date().toISOString().slice(0, 10);
    const covered = new Set(scheduledPosts.map((p) => p.file));
    const uncovered = ALL.filter((f) => {
      const fm = readFrontmatter(f);
      return fm.publishedAt && fm.publishedAt > today && !covered.has(f);
    });
    expect(
      uncovered,
      "These posts publish on a future date and are pinned by nothing. A typo in " +
        "`publishedAt` would mean they never publish, with a green build and no " +
        "signal. Add each to `scheduledPosts` above:\n" +
        uncovered.map((f) => `  + ${f}`).join("\n"),
    ).toEqual([]);
  });

  it("every scheduledPosts entry names a file that exists", () => {
    // The other direction: an entry for a renamed or deleted post asserts
    // nothing while reading as coverage.
    const missing = scheduledPosts.map((p) => p.file).filter((f) => !ALL.includes(f));
    expect(missing, `listed in scheduledPosts but not on disk: ${missing.join(", ")}`).toEqual([]);
  });
});

/**
 * 🚨 The founder's publishing cadence was enforced by NOTHING until 2026-09-24.
 *
 * Decision, 2026-08-30: **at most one post every two days.** It was taken after
 * four posts landed on a single day, because agents produce in bursts and
 * readers do not.
 *
 * For three weeks that rule lived only in comments in this file — and on
 * 2026-09-23 the department that wrote those comments put three posts into the
 * intervening days, creating six pairs of consecutive publish dates. Every
 * build stayed green, because the existing assertions read each post's date in
 * isolation and nothing ever compared two of them. The 2026-09-11 rebalance had
 * refused to do exactly this and said why, twelve comment-lines further up.
 *
 * 🔑 A rule recorded in prose beside the data it governs is not a guard. It
 * reads like one, which is worse than being absent: the comment is what made
 * the next author believe the constraint was being looked after.
 *
 * Scope is deliberately the FUTURE-dated queue — the part still editable.
 * The archive violates this freely (nine posts share 2026-04-10, from before
 * the decision existed), and retro-grading history would make the guard red on
 * a tree nobody can legally change, which is how a guard gets deleted.
 *
 * The date is read from each post's own frontmatter rather than from
 * `scheduledPosts`, because the frontmatter is what the build actually obeys.
 */
describe("publishing cadence: at most one post every two days", () => {
  const MIN_GAP_DAYS = 2; // founder decision, 2026-08-30
  const DAY_MS = 86_400_000;

  /** Smallest gap, in days, between consecutive dates. Infinity for < 2 dates. */
  function minGapDays(isoDates: string[]): number {
    const t = isoDates.map((d) => Date.parse(`${d}T00:00:00Z`)).sort((a, b) => a - b);
    let min = Infinity;
    for (let i = 1; i < t.length; i++) min = Math.min(min, (t[i] - t[i - 1]) / DAY_MS);
    return min;
  }

  // 🔑 SENSITIVITY CONTROL, and it is the whole reason this file can be trusted.
  // Rule 26: an instrument that cannot see part of its population reports that
  // part as clean. A green cadence assertion below is worthless unless the
  // function it calls has been shown returning a number that would fail it.
  it("minGapDays can SEE a violation (and does not invent one)", () => {
    expect(minGapDays(["2026-09-25", "2026-09-26"])).toBe(1); // consecutive
    expect(minGapDays(["2026-09-25", "2026-09-25"])).toBe(0); // same day
    expect(minGapDays(["2026-09-26", "2026-09-25"])).toBe(1); // unsorted input
    expect(minGapDays(["2026-09-25", "2026-09-27", "2026-09-29"])).toBe(2); // compliant
    expect(minGapDays(["2026-09-25"])).toBe(Infinity); // a single post cannot breach
  });

  // Must call isFuturePublishDate. Inlining a different comparison leaves the
  // planted-date test green while this walk measures something else.
  const todayUtc = new Date().toISOString().slice(0, 10);
  const futureDates = readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => ({ file: f, publishedAt: readFrontmatter(f).publishedAt }))
    .filter((p) => isFuturePublishDate(p.publishedAt, todayUtc));

  it("the future-date selector sees a future date and rejects a past or same-day one", () => {
    const today = "2026-11-09";
    expect(isFuturePublishDate("2099-01-01", today)).toBe(true);
    expect(isFuturePublishDate("2026-11-10", today)).toBe(true);
    expect(isFuturePublishDate(today, today)).toBe(false);
    expect(isFuturePublishDate("2026-11-06", today)).toBe(false);
    expect(isFuturePublishDate(undefined, today)).toBe(false);
    expect(isFuturePublishDate("", today)).toBe(false);
  });

  it("no two scheduled posts publish less than two days apart", () => {
    const dates = futureDates.map((p) => p.publishedAt!);
    const byDate = [...futureDates].sort((a, b) => a.publishedAt!.localeCompare(b.publishedAt!));
    const offenders: string[] = [];
    for (let i = 1; i < byDate.length; i++) {
      const gap = minGapDays([byDate[i - 1].publishedAt!, byDate[i].publishedAt!]);
      if (gap < MIN_GAP_DAYS) {
        offenders.push(
          `  ${byDate[i - 1].publishedAt} ${byDate[i - 1].file}\n` +
            `  ${byDate[i].publishedAt} ${byDate[i].file}   (gap ${gap}d)`,
        );
      }
    }
    expect(
      offenders,
      "Founder decision 2026-08-30: at most one post every two days. Move a date " +
        "rather than filling the intervening day — and move the whole tail to keep " +
        "the ORDER, because the blog-mix floor and the inter-post link order are " +
        "properties of the sequence, not of the dates:\n" +
        offenders.join("\n"),
    ).toEqual([]);
    expect(minGapDays(dates)).toBeGreaterThanOrEqual(MIN_GAP_DAYS);
  });
});
