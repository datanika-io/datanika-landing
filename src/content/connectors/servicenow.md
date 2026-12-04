---
title: "Connect ServiceNow to Datanika"
description: "Step-by-step guide to load one ServiceNow table into your warehouse with Datanika — basic auth against the Table API, one table per connection, and a later run that removes a deleted row."
source: "servicenow"
source_name: "ServiceNow"
category: "saas"
verified_by: "draft-pending-verification"
verified_date: null
related_use_cases: []
related_comparisons: []
draft: false
---

ServiceNow is where operations, incidents, and CMDB records live. This guide loads one table into your warehouse through the Table API. One connection names one table. A later run removes a row that ServiceNow has deleted. Create the user, add the connection, run, and schedule.

> **ServiceNow is a source, not a destination.** The warehouse you load into is a separate connection.

## Prerequisites

- A **Datanika account** with permission to create connections (Admin or Editor role).
- A **destination warehouse** already connected in Datanika. ServiceNow is **source-only**.
- A **ServiceNow instance**. The form accepts a subdomain such as `dev12345`, which becomes `https://dev12345.service-now.com`, or a full `https://` host.
- A **username and password** that can read the table you name, and that can read `sys_audit_delete`. The delete half of the load uses that audit table. The password is stored encrypted.

## Step 1 — Choose the table

1. Pick one table name, for example `incident`. The connection loads that table and no other.
2. Confirm the user can read that table and `sys_audit_delete` through the Table API. Basic auth is the username and password on the connection.
3. Copy the instance subdomain or the full host. A bare subdomain is sent to `https://{subdomain}.service-now.com`.

## Step 2 — Add the connection in Datanika

1. In Datanika, open **`/connections`**. The New Connection form is already rendered on the page — there's no separate "New Connection" button to click.
2. From the **type dropdown** at the top of the form, pick `servicenow`.
3. Fill in the form. These are the fields it shows:
   - **Connection Name** — e.g. `servicenowprod`. Letters, digits and spaces only: anything else is stripped as you type.
   - **Instance** *(required)* — subdomain or host. Placeholder `dev12345`.
   - **Username** *(required)* — the Table API user. Placeholder `loader`.
   - **Password** *(required)* — masked, stored encrypted.
   - **Table** *(required)* — the table this connection loads. Placeholder `incident`.
4. Click **Create Connection**.

> ⚠️ **Test Connection does not call ServiceNow.** The button returns a neutral grey verdict — *Not tested. A ServiceNow connection is checked against the Table API on the first run, not from this button.* The first real check is the first pipeline run (Step 4).

## Step 3 — Configure the upload

Extract-load is configured at **`/uploads`**, not on the connection. There is no "Configure pipeline" button — connection rows offer only Test / Edit / Copy / Delete, and `/pipelines` is the **dbt** builder, which is a different thing.

1. Open **`/uploads`**. The **New Upload** form is rendered inline on the page.
2. Fill in **Upload name** (letters, digits and spaces — anything else is stripped as you type, so `incident-load` becomes `incidentload`) and an optional **Description**.
3. Pick the **Source connection** and the **Destination connection**. The ServiceNow connection from Step 2 is the source. Each picker opens a dialog listing entries as `16 — myconnection (postgres)`, i.e. id, name, type.
4. Click **Create Upload**. It appears in the table below with status `draft`.

> **There is no write disposition, load mode, source schema or table-name field for a SaaS source, and that is deliberate.** Those controls are rendered only when the source is a SQL database. The table name is the **Table** field on the connection.

> **Batch size** (default 10000) and the optional **Schema Contract** dropdowns — **Tables** / **Columns** / **Data Type** — are on every upload regardless of source. The contract decides whether a changed incoming shape evolves the destination or fails the run.

## How a table load lands

The run calls the Table API for the connection's table and merges on `sys_id`. Each live row is the record ServiceNow returned, with `_servicenow_deleted` false. Reference fields come back as values, not as display-value links.

The query asks for `sys_updated_on` from the cursor up to now, ordered by `sys_id`, and pages on `sys_id`. On a Datanika upload each run is its own pipeline, so that cursor starts at `1970-01-01` and the run reads the table.

The same run also reads `sys_audit_delete` filtered to this table. A deleted record is sent as `sys_id` equal to that audit row's `documentkey`, with `_servicenow_deleted` true. That column removes the destination row with the same `sys_id`.

A later run does both reads again. A row deleted in ServiceNow after the previous load is named in `sys_audit_delete`, and the later run removes it from the destination.

## Step 4 — First run

1. On the **`/uploads`** row for your upload, click **Run**. There is no "Run now" on a pipeline page — the trigger lives on the upload's own row.
2. Watch **`/runs`**. The run shows a status badge, start and finish timestamps and a **Rows** count; the **Logs** icon on the row opens the detail.
3. When it finishes, open **Models** (`/models`) and browse the landed table. The upload lands it in a schema **derived from the upload's name**: spaces become underscores and the whole thing is lower-cased. The table name is the ServiceNow table, for example `incident`. dlt also creates its own `_dlt_loads` / `_dlt_pipeline_state` / `_dlt_version` bookkeeping tables in that schema, but **Models does not list them** — seeing only your own table there is correct, not a partial load. There is no target-schema field to choose.
4. Spot-check a `sys_id` against the instance. **Verify in the destination rather than trusting the status badge** — a green run means the load finished, not that it moved what you expected.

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

### `ServiceNow Table API could not be reached`
**Cause.** The instance host did not answer.
**Fix.** Check the Instance value. A subdomain must be the part before `.service-now.com`. A full URL must be `http` or `https` and must name a host.

### `ServiceNow instance must be an https host or a subdomain`
**Cause.** The Instance value contains a path, a query, or a scheme other than `http` or `https`.
**Fix.** Enter `dev12345` or `https://dev12345.service-now.com`.

### `ServiceNow Table API returned 401` or `403`
**Cause.** The username or password is wrong, or the user cannot read the table or `sys_audit_delete`.
**Fix.** Confirm both reads in ServiceNow. The delete audit is a separate table from the one you named.

### `ServiceNow source requires 'table'`
**Cause.** **Table** was blank.
**Fix.** Set the table name on the connection.

### `ServiceNow delete audit is missing documentkey`
**Cause.** An `sys_audit_delete` row for this table arrived without `documentkey`, so the load cannot name the `sys_id` to remove.
**Fix.** Read that audit row in ServiceNow. The load stops rather than guessing which destination row to remove.

## Related

- **Scheduling:** cron syntax and timezones in the [Scheduling guide](/docs/scheduling-guide)
- **Transforms:** shape the landed table in the [Transformations guide](/docs/transformations-guide)
