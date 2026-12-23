# S3 setup-guide screenshots

Referenced from `src/content/connectors/s3.md` (source-only connector).

## Captured

| Filename | Step | Notes |
|---|---|---|
| `02-add-connection.png` | Step 2 | The **New Connection** form with `s3` selected. Captured 2026-07-19 from a real `app.datanika.io` session in light theme (the app default for a new account). Demo values only; the AWS Secret Access Key field is empty. |

## Verification

<!-- evidence: blocked core#863 -->

<!-- ^ landing#671. The machine-readable half of the paragraph below, for
     `scripts/connector-evidence-report.mjs`: this guide is out of §5's `reachable` denominator.
     The prose is the record and stays authoritative; the marker is what a script can read, and
     it must cite an issue for the same reason §2.3 requires one — an exception nobody can follow
     up is indistinguishable from neglect. The report REFUSES to print a number if this marker
     and `verified_by: verification-blocked` ever disagree, rather than preferring one of them. -->

> **`verified_date` is `null`, and `verified_by` stays `verification-blocked`.**
> Recorded 2026-09-11 under `docs/specs/SPEC_CONNECTOR_GUIDE_VERIFICATION.md` (Product, 2026-09-10),
> which defines *verified* as **a named person having completed a real connection and a run** using
> this guide. That walk has not happened. There is no screenshot here that shows data landed.
> `02-add-connection.png` is field parity from 2026-07-19, and a picture of empty inputs is not
> that walk. The guide is not marked verified without one.
>
> Re-checked 2026-12-23 against the Arrow listing on core PR 1770 (`853ce3ba`). The steps in
> `s3.md` describe that listing: the five fields, prefix plus one extension, what Test Connection
> lists (`*`), and the three readable failures (wrong key, missing bucket, empty or missing
> prefix) with no credential in the message. The picker change that lets a reader select `s3`
> is a later core change on [core#863]. This file does not claim that walk has been done.
>
> ✅ **The value stays `verified_by: verification-blocked`.**
> `draft-pending-verification` would read as *queued for a walk that can be done now*. The
> blocker is the missing walk. Product added this value for exactly that state
> (`docs/specs/SPEC_CONNECTOR_GUIDE_VERIFICATION.md` §2.3).
>
> 🔑 **This README is what makes the value valid**: §2.3 requires one that names the blocker AND
> what would lift it. The blocker is the absence of a walked-through screenshot proving data
> landed. The lift is that screenshot, after a named person completes a real connection and a
> run with this guide.
>
> **Un-defer trigger:** `verification-blocked` → `draft-pending-verification` when a reader can
> select `s3` and walk this guide ([core#863] Step 3, then promotion). Verified is a later
> state and needs the screenshot. Do not mark the guide verified in the change that only
> refreshes the steps.
>
> [core#863]: https://github.com/datanika-io/datanika-core/issues/863

**What was actually checked on 2026-07-19 — preserved, because it was real work and is still true
of the shipped form.** It was **field parity against the UI source**, not a connection and not a
run, which is precisely the distinction the contract now draws:

`verified_by: product-ui` / `verified_date: 2026-07-19` — Step-2 field labels verified against the live shipped UI (`s3_fields()` in `connection_config_fields.py` + `en.json` on `origin/master`). Shipped form: **Connection Name**, **Bucket URL**, **AWS Access Key ID**, **AWS Secret Access Key**, **Region**, **Endpoint URL (optional)**. The type dropdown shows the lowercase key **`s3`**. Both **Test Connection** and **Create Connection** buttons render. The draft's field text was accurate; fixed: dropdown key, added the **Connection Name** field + a **Test Connection** step.

## Not yet captured (deferred, not embedded in the guide)

- `01-credentials.png` (AWS IAM user) and `04-first-run.png` — need an end-to-end pipeline run to a destination warehouse.
