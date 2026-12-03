---
title: "Connect SharePoint to Datanika"
description: "Step-by-step guide to load a SharePoint list or document-library files into your warehouse with Datanika — one connection type, a Microsoft Graph list delta, and csv, jsonl, parquet, and excel files."
source: "sharepoint"
source_name: "SharePoint"
category: "saas"
verified_by: "draft-pending-verification"
verified_date: null
related_use_cases: []
related_comparisons: []
draft: false
---

SharePoint holds lists and files for a site. Datanika has one SharePoint connection type. **Mode** chooses the load: `list` follows a Microsoft Graph delta for one list, and `files` reads csv, jsonl, parquet, and excel from a document library. Add the app registration, add the connection, run, and schedule.

> **SharePoint is a source, not a destination.** The warehouse you load into is a separate connection.

## Prerequisites

- A **Datanika account** with permission to create connections (Admin or Editor role).
- A **destination warehouse** already connected in Datanika. SharePoint is **source-only**.
- An **Entra ID app registration** that can sign in with a client secret and read the site through Microsoft Graph. The token request is client credentials against `https://login.microsoftonline.com/{directory-id}/oauth2/v2.0/token` with scope `https://graph.microsoft.com/.default`.
- The **directory (tenant) id**, the **application (client) id**, the **client secret**, and the **site id**. The site id has the shape `host,site-collection-id,web-id`.

## Step 1 — Register the app and copy the site id

1. In Entra ID, register an application and create a client secret. Copy the secret when it is shown.
2. Grant that app permission to read the SharePoint site's lists and files, and complete admin consent.
3. Copy the directory id and the application id.
4. Copy the site id from Graph or from the site's admin details. It is three comma-separated parts: host, site-collection id, web id.

## Step 2 — Add the connection in Datanika

1. In Datanika, open **`/connections`**. The New Connection form is already rendered on the page — there's no separate "New Connection" button to click.
2. From the **type dropdown** at the top of the form, pick `sharepoint`. There is one type for both modes.
3. Fill in the form. These are the fields it shows:
   - **Connection Name** — e.g. `sharepointprod`. Letters, digits and spaces only: anything else is stripped as you type.
   - **Directory ID** *(required)* — the tenant id. Placeholder `directory-id`.
   - **Application ID** *(required)* — the client id. Placeholder `application-id`.
   - **Client secret** *(required)* — masked, stored encrypted.
   - **Site ID** *(required)* — placeholder `host,site-collection-id,web-id`.
   - **Mode** *(required)* — `list` or `files`. Placeholder `list`.
   - **List title** — the list to sync when Mode is `list`. Placeholder `Tasks`. A list load refuses a blank title.
   - **Document library** — the library when Mode is `files`. Placeholder `Documents`. Blank uses the site's default library.
   - **Folder path** — a folder inside that library. Placeholder `reports`. Blank is the library root.
   - **File type** — `csv`, `jsonl`, `parquet`, or `excel` when Mode is `files`. Placeholder `csv`. A file load refuses a blank or any other value.
   - **Table name** — the destination table when Mode is `files`. Placeholder `rows`. A file load refuses a blank name.
4. Click **Create Connection**.

> ⚠️ **Test Connection does not call Microsoft Graph.** The button returns a neutral grey verdict — *Not tested. A SharePoint connection is checked against Microsoft Graph on the first run, not from this button.* The first real check is the first pipeline run (Step 4).

## Step 3 — Configure the upload

Extract-load is configured at **`/uploads`**, not on the connection. There is no "Configure pipeline" button — connection rows offer only Test / Edit / Copy / Delete, and `/pipelines` is the **dbt** builder, which is a different thing.

1. Open **`/uploads`**. The **New Upload** form is rendered inline on the page.
2. Fill in **Upload name** (letters, digits and spaces — anything else is stripped as you type) and an optional **Description**.
3. Pick the **Source connection** and the **Destination connection**. The SharePoint connection from Step 2 is the source. Each picker opens a dialog listing entries as `16 — myconnection (postgres)`, i.e. id, name, type.
4. Click **Create Upload**. It appears in the table below with status `draft`.

> **There is no write disposition, load mode, source schema or table-name field for a SaaS source, and that is deliberate.** Those controls are rendered only when the source is a SQL database. Mode, the list title, and the file settings are on the **connection**.

> **Batch size** (default 10000) and the optional **Schema Contract** dropdowns — **Tables** / **Columns** / **Data Type** — are on every upload regardless of source. The contract decides whether a changed incoming shape evolves the destination or fails the run.

## List sync

Mode `list` calls Microsoft Graph `GET /sites/{site-id}/lists/{list-title}/items/delta?$expand=fields`. The run follows `@odata.nextLink` until the response carries `@odata.deltaLink`. Each item becomes a row: the item's fields, skipping names that start with `@`, plus `id`. The load merges on `id`. The destination table name is the list title in snake case, so `Tasks` lands as `tasks`.

The delta link is stored for that run. Each upload run is its own pipeline and calls the list delta from the start of the list again. A Graph response of HTTP 410 stops the run with *SharePoint delta link expired. Run the list again to refresh it.*

## File sync

Mode `files` reads one file type from one folder. The extensions are `.csv`, `.jsonl`, `.parquet`, and `.xlsx` for `excel`. The run lists that folder, keeps files with the chosen extension, downloads each file, and skips an empty file. Rows merge on `_dlt_file_url`.

Each row keeps the columns parsed from the file, plus `_dlt_file_url`, `_dlt_file_name`, and `_dlt_file_modified_at`. The file URL has the shape `sharepoint://{library}/{path}`, and a blank library uses `default`.

- **csv** — UTF-8, with a BOM ignored. The first row is the header. An empty row is skipped.
- **jsonl** — one JSON object per line. A blank line is skipped. A line that is not a JSON object stops the run.
- **parquet** — a Parquet file. A file that is not Parquet stops the run.
- **excel** — an `.xlsx` workbook. The first row of each sheet is the header. A blank header cell is skipped.

**Table name** is snake-cased and becomes the destination table. `rows` stays `rows`.

## Step 4 — First run

1. On the **`/uploads`** row for your upload, click **Run**. There is no "Run now" on a pipeline page — the trigger lives on the upload's own row.
2. Watch **`/runs`**. The run shows a status badge, start and finish timestamps and a **Rows** count; the **Logs** icon on the row opens the detail.
3. When it finishes, open **Models** (`/models`) and browse the landed table. The upload lands it in a schema **derived from the upload's name**: spaces become underscores and the whole thing is lower-cased. A list lands under the snake-cased list title. A file load lands under **Table name**. dlt also creates its own `_dlt_loads` / `_dlt_pipeline_state` / `_dlt_version` bookkeeping tables in that schema, but **Models does not list them** — seeing only your own table there is correct, not a partial load. There is no target-schema field to choose.
4. Spot-check a row against the list or the file. **Verify in the destination rather than trusting the status badge** — a green run means the load finished, not that it moved what you expected.

## Step 5 — Schedule it

Schedules live on their own page and reference the upload **by name**.

1. Open **`/schedules`**. The **New Schedule** form is rendered inline.
2. Fill in:
   - **Target type** — `upload` (the dropdown also offers pipelines and transformations).
   - **Target name** — the upload's name exactly as it was saved.
   - **Cron expression** — a real five-field cron string. There is no cadence picker. `0 * * * *` hourly, `0 3 * * *` nightly at 03:00.
   - **Timezone** — defaults to `UTC`.
3. Click **Create Schedule**. The row lands as **Active**, with **Pause** available per row.
4. Wire up failure alerts in **Settings → Notifications** so you hear about broken runs.

## Troubleshooting

Failures surface on the **run**, not on Test Connection.

### `SharePoint did not return an access token`
**Cause.** The directory id, application id, or client secret was rejected, or admin consent is missing.
**Fix.** Re-copy the three values. Confirm the app is allowed to request `https://graph.microsoft.com/.default`.

### `SharePoint mode must be list or files`
**Cause.** **Mode** is something other than `list` or `files`.
**Fix.** Set one of those two words.

### `SharePoint source requires 'list_title'`
**Cause.** Mode is `list` and **List title** is blank.
**Fix.** Enter the list's title as Graph knows it.

### `SharePoint file_type must be csv, jsonl, parquet, or excel`
**Cause.** Mode is `files` and **File type** is blank or not one of those four words.
**Fix.** Use `excel` for `.xlsx`. The form has no separate sheet-name field; every sheet in the workbook is read.

### `SharePoint document library was not found`
**Cause.** **Document library** matches neither the drive name nor its display name.
**Fix.** Leave the field blank to use the site's default library, or copy the library name from the site.

### `SharePoint delta link expired. Run the list again to refresh it.`
**Cause.** Graph answered HTTP 410 for the delta request.
**Fix.** Run the upload again. The next run calls the list delta from the start of the list.

### `SharePoint list delta did not end` or `SharePoint folder listing did not end`
**Cause.** Graph kept returning a next link for more than 100 pages.
**Fix.** Narrow the list or the folder, then run again.

### `SharePoint could not read the parquet file` or `SharePoint could not read the excel file`
**Cause.** A file with that extension was not a readable Parquet file or `.xlsx` workbook.
**Fix.** Open the file outside Datanika. An `.xls` workbook is not the `excel` type.

### `SharePoint jsonl row is not JSON` or `SharePoint jsonl row is not an object`
**Cause.** A line in a `.jsonl` file is not one JSON object.
**Fix.** Put one object on each line.

## Related

- **Scheduling:** cron syntax and timezones in the [Scheduling guide](/docs/scheduling-guide)
- **Transforms:** shape the landed table in the [Transformations guide](/docs/transformations-guide)
