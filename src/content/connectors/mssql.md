---
title: "Connect SQL Server (MSSQL) to Datanika"
description: "Step-by-step guide to use Microsoft SQL Server as a source or destination in Datanika — extract data from SQL Server into your warehouse, or load data into SQL Server tables."
source: "mssql"
source_name: "SQL Server"
category: "database"
verified_by: "growth-ui"
verified_date: "2026-09-15"
related_use_cases: []
related_comparisons:
  - "airbyte"
  - "fivetran"
draft: false
---

Microsoft SQL Server works as both a **source** (extract data from SQL Server into your warehouse) and a **destination** (load data from any source into SQL Server). Datanika auto-detects the direction based on how you use the connection in your pipeline. This guide covers both — source first, then destination.

> **Looking for the connector spec?** This is the hands-on setup guide. For the full field-by-field reference — supported versions, data types, schema handling — see the [SQL Server connector page](/connectors/mssql).

---

## Part A — SQL Server as a Source

Extract data from SQL Server into a cloud warehouse (BigQuery, Snowflake, PostgreSQL, ClickHouse, etc.) or a local destination (DuckDB, CSV).

### Prerequisites

- A **Datanika account** with permission to create connections (Admin or Editor role).
- A **destination warehouse** already connected in Datanika. If you don't have one yet, follow the [Getting Started guide](/docs/getting-started) first.
- **SQL Server 2016 or newer** (or Azure SQL Database, Amazon RDS for SQL Server, Azure SQL Managed Instance).
- Access to SQL Server as a user that can `CREATE LOGIN` and `GRANT SELECT` — usually a DBA or the `sysadmin` login.
- **Network reachability** from Datanika to your SQL Server host on port `1433`. For Datanika Cloud, expose the instance on a public endpoint with TLS, or allowlist Datanika's egress IPs. Self-hosted Datanika just needs the container to reach the host.

### Step 1 — Create credentials in SQL Server

Create a **dedicated read-only login** rather than reusing an existing account. This keeps blast radius low and makes audit logs readable.

1. Connect to your SQL Server instance using SSMS, Azure Data Studio, or `sqlcmd`.
2. Create a login and database user:
   ```sql
   CREATE LOGIN datanika_readonly WITH PASSWORD = '<strong-password>';
   USE <your_database>;
   CREATE USER datanika_readonly FOR LOGIN datanika_readonly;
   ```
3. Grant the minimum privileges needed to read data:
   ```sql
   GRANT SELECT ON SCHEMA::dbo TO datanika_readonly;
   ```
   Repeat for any additional schemas you want to sync (e.g., `GRANT SELECT ON SCHEMA::sales TO datanika_readonly;`).
4. If you want Datanika to introspect table metadata (recommended for auto-discovery):
   ```sql
   GRANT VIEW DEFINITION ON SCHEMA::dbo TO datanika_readonly;
   ```

> **Least privilege.** Datanika never needs `INSERT`, `UPDATE`, `DELETE`, or DDL on your source. If you're asked for higher privileges, something is wrong.

> **Windows Authentication caveat.** Datanika connects via `pymssql` which uses SQL Server Authentication (username + password). Windows Authentication / Integrated Security is not supported. Make sure your SQL Server instance has **Mixed Mode authentication** enabled (Server Properties → Security → SQL Server and Windows Authentication mode).

### Step 2 — Add the connection in Datanika

1. In Datanika, open **`/connections`**. The New Connection form is already rendered on the page.
2. From the **type dropdown** at the top, pick `mssql`.
3. Fill in:
   - **Connection Name** — letters, digits, and spaces. Anything else is removed, so `mssql-erp-readonly` is saved as `mssqlerpreadonly` and `sqlserver-prod` is saved as `sqlserverprod`.
   - **Host** — the hostname or IP address. For Azure SQL, use `<server>.database.windows.net`.
   - **Port** — default `1433`. Change only if your instance uses a non-standard port.
   - **Database** — the database to extract from, e.g. `erp_prod` or `sales`.
   - **User** — `datanika_readonly` (from Step 1).
   - **Password** — the password for the login. Stored encrypted at rest with Fernet.
4. Click **Test Connection**. You should see a green success message.
5. Click **Create Connection**.

![Adding SQL Server in Datanika](/docs/connectors/mssql/02-add-connection.png)

> 🔒 **Reads are encrypted, but the server's certificate is not verified.** Datanika requires an encrypted connection when it reads from SQL Server, for **Test Connection** and for uploads. It does **not** verify the server's certificate, so a self-signed certificate, which is what SQL Server uses unless you install one, needs no setting. That keeps the data from being read in transit, but nothing confirms that the server at the other end is yours. It does not protect against someone on the network path between Datanika and SQL Server who can pose as your server.

### Step 3 — Configure the upload

Extract-load is configured at **`/uploads`**, not on the connection. There is no "Configure pipeline" button — connection rows offer only Test / Edit / Copy / Delete, and `/pipelines` is the **dbt** builder, which is a different thing.

1. Open **`/uploads`**. The **New Upload** form is rendered inline on the page.
2. Fill in **Upload name** (letters, digits and spaces — anything else is stripped as you type, so `sales-daily-sync` becomes `salesdailysync`) and an optional **Description**.
3. Pick the **Source connection** — the SQL Server connection from Step 2 — and the **Destination connection**. Each picker opens a dialog listing entries as `16 — myconnection (mssql)`, i.e. id, name, type.
4. Because the source is a SQL database, you also get:
   - **Load Mode** — `full_database` (the default) or `single_table`.
   - **Write Disposition** — `append` (the default), `replace`, or `merge`.
   - **Source schema** *(optional)* — set it to the owning schema, `dbo` unless you have moved things.
   - **Table names** *(optional, comma-separated)* — restrict the sync to specific tables. Blank means every table the login can read.
5. Click **Create Upload**. It appears in the table below with status `draft`.

> **These four controls exist only because the source is a SQL database.** They are hidden for every non-SQL source — files, SaaS APIs, MongoDB, Google Sheets, REST and Kafka.

> **Tip.** Start with one or two small tables via **Table names** to validate the flow end-to-end before syncing everything. A failed 8-hour run is much more expensive to debug than a failed 30-second one.

### Step 4 — First run

1. On the **`/uploads`** row for your upload, click **Run**. There is no "Run now" on a pipeline page — the trigger lives on the upload's own row.
2. Watch **`/runs`**. The run shows a status badge, start and finish timestamps and a **Rows** count; the **Logs** icon on the row opens the detail.
3. When it finishes, open **Models** (`/models`) and browse the landed tables. The upload lands them in a schema **derived from the upload's name**: spaces become underscores and the whole thing is lower-cased. So `salesdailysync` creates schema `salesdailysync`, and an upload named `Sales Daily Sync` creates schema `sales_daily_sync` — worth knowing, since the name field accepts spaces. dlt also creates its own `_dlt_loads` / `_dlt_pipeline_state` / `_dlt_version` bookkeeping tables in that schema, but **Models does not list them** — seeing only your own tables there is correct, not a partial load. There is no target-schema field to choose.
4. Spot-check the row count against the source (`SELECT COUNT(*) FROM <schema>.<table>`). **Verify in the destination rather than trusting the status badge** — a green run means the load finished, not that it moved what you expected.

![The Data preview of a table loaded from SQL Server, after its first run in Datanika](/docs/connectors/mssql/04-first-run.png)

### Step 5 — Schedule it

Schedules live on their own page and reference the upload **by name**.

1. Open **`/schedules`**. The **New Schedule** form is rendered inline.
2. Fill in:
   - **Target type** — `upload` (the dropdown also offers pipelines and transformations).
   - **Target name** — the upload's name exactly as it was saved, e.g. `salesdailysync`.
   - **Cron expression** — a real five-field cron string. There is no cadence picker and no "manual only" option: leaving the upload unscheduled *is* manual-only. `0 * * * *` hourly for operational dashboards and Power BI DirectQuery, `0 */6 * * *` for standard reporting, `0 3 * * *` for batch warehouse loads.
   - **Timezone** — defaults to `UTC`. The cron is evaluated in this zone.
3. Click **Create Schedule**. The row lands as **Active**, with **Pause** available per row.
4. Wire up failure alerts in **Settings → Notifications** so you hear about broken runs before your stakeholders do.

**What a scheduled run does to your tables:** A **Single table** upload with **Enable incremental loading** ticked continues from the cursor the previous successful run reached, so a later run reads rows at or past that cursor rather than the whole table again ([Uploads → Incremental cursor](/docs/uploads#incremental-cursor)). A failed run does not move the cursor. **Full database** mode, and a Single table upload with the checkbox off, start each run without the previous run's state and read the selected tables from the start. **Write Disposition** decides what the rows that were read leave behind. Under `append`, the default, those rows are added: over an unchanged database with no cursor, a second run adds another copy of every row. Choose `merge` with a primary key to keep one row per key, or `replace` to keep only the latest run's rows. Changing the write disposition does not restart the cursor.

---

## Part B — SQL Server as a Destination

Load data from any source (SaaS APIs, other databases, files) into SQL Server tables.

> 🔒 **Encrypted, but the server's certificate is not verified.** Datanika loads into SQL Server through the open-source FreeTDS driver, and it requires an encrypted connection for those loads and for transformations that run against the connection. It does **not** verify the server's certificate. That keeps the data from being read in transit, but nothing confirms that the server at the other end is yours. It does not protect against someone on the network path between Datanika and SQL Server who can pose as your server.

> **Same connection, different direction.** The connection you created in Part A works as a destination too. You just select it as the **Destination connection** on an upload. If you're only using SQL Server as a destination, create the connection with a **write-capable** login instead.

### Destination-specific credentials

If your SQL Server connection is for destination use only, the login needs write permissions:

```sql
CREATE LOGIN datanika_writer WITH PASSWORD = '<strong-password>';
USE <your_database>;
CREATE USER datanika_writer FOR LOGIN datanika_writer;
GRANT CREATE TABLE TO datanika_writer;
GRANT ALTER ON SCHEMA::dbo TO datanika_writer;
GRANT INSERT ON SCHEMA::dbo TO datanika_writer;
GRANT SELECT ON SCHEMA::dbo TO datanika_writer;
-- If you want Datanika to create its own schema:
GRANT CREATE SCHEMA TO datanika_writer;
```

### Using SQL Server as a destination

1. Open **`/uploads`** and fill in the **New Upload** form, picking any source (e.g. Stripe, PostgreSQL, CSV).
2. Set the **Destination connection** to the SQL Server connection.
3. **You do not choose a target schema.** The upload lands in a schema **derived from the upload's name**: spaces become underscores and the whole thing is lower-cased. So an upload called `stripedailysync` creates schema `stripedailysync`, and one called `Stripe Daily Sync` creates schema `stripe_daily_sync`. Datanika creates it if it doesn't exist, which is why the login needs `CREATE SCHEMA`.
4. **Write Disposition** is a single form-level dropdown (`append` / `replace` / `merge`), not a per-table setting — and it appears **only when the source is a SQL database**. For a SaaS, file, MongoDB, Google Sheets, REST or Kafka source it is hidden, and the load takes whatever shape the source produces. SQL Server honours what it is handed either way.
5. Run and schedule as described in Steps 4–5 above.

---

## Troubleshooting

> **Read the beginning of the message, not the whole of it.** Datanika connects with `pymssql`, so the red callout carries DB-Lib's wording rather than the sentences SSMS and the .NET client produce — and Datanika truncates it after 300 characters, so the end of a long driver message never reaches the screen. Measured against SQL Server 2022:
>
> | what was wrong | how the message starts |
> |---|---|
> | the password | `(18456, b'DB-Lib error message 20018 … General SQL Server error … Adaptive Server connection failed (mssql)')` |
> | the database name | `(18456, b"Login failed for user '<user>'. …")` |
> | the host or port | `(20009 … Unable to connect: Adaptive Server is unavailable or does not exist (mssql) Net-Lib error during Connection refused (111))` |
>
> So `Login failed for user` appears when the **database** is wrong as well as when the credentials are, and the phrases `Cannot open database … requested by the login` and `A network-related or instance-specific error` — which SQL Server's own tools do produce — never appear here.

### `Login failed for user`, or any `18456`
**Cause.** A wrong password, a disabled login, SQL Server authentication mode set to "Windows only" — **or a database the login cannot open**, which reports the same `18456` rather than a message about the database.
**Fix.** Check the password, then check the database name; the same error covers both. Ensure SQL Server is configured for **SQL Server and Windows Authentication mode** (mixed mode) in Server Properties → Security, and run `USE <database>; CREATE USER <user> FOR LOGIN <user>;` if the login has no user mapping in that database.

### `Unable to connect: Adaptive Server is unavailable or does not exist`
**Cause.** SQL Server is unreachable — wrong host or port, a firewall in the way, or the SQL Server Browser service not running (for named instances). A trailing `Net-Lib error during Connection refused` means the host answered and nothing was listening on that port.
**Fix.** Test connectivity with `telnet <host> 1433` or `Test-NetConnection -ComputerName <host> -Port 1433`. For Azure SQL, ensure the client IP is in the server's firewall rules.

### Connection test times out
**Cause.** Datanika uses `login_timeout=5` for SQL Server connections. If the server doesn't respond within 5 seconds, the test fails.
**Fix.** Check network latency. For Azure SQL, ensure the server's firewall allows connections from your Datanika instance's IP.

### `permission denied for table <name>`
**Cause.** The login doesn't have `SELECT` (source) or `INSERT`/`CREATE TABLE` (destination) permission.
**Fix.** Grant the appropriate permissions — see Step 1 (source) or Destination-specific credentials above.

### Collation mismatch errors
**Cause.** Source tables use different collations (e.g., `Latin1_General_CI_AS` vs `SQL_Latin1_General_CP1_CI_AS`). This can cause comparison and join errors in the destination.
**Fix.** This is a SQL Server-specific issue. Most destination warehouses (BigQuery, Snowflake, PostgreSQL) handle string data without collation constraints. If loading into another SQL Server, ensure the target database collation matches the source, or use `COLLATE DATABASE_DEFAULT` in downstream queries.

### `rowversion` / `timestamp` columns
**Cause.** SQL Server's `rowversion` (formerly `timestamp`) columns are auto-generated binary values that change on every row update, so they cannot serve as a primary key: an updated row would arrive under a new key.
**Fix.** With `merge`, set the table's real key (e.g., its `INT` identity column) as the **primary key**. A `rowversion` cursor on a **Single table** upload with **Enable incremental loading** ticked does continue: the next successful run reads rows at or past the cursor the previous successful run reached. It does not restart because the column is `rowversion`. **Full database** mode has no such cursor ([Uploads → Incremental cursor](/docs/uploads#incremental-cursor)).

### Bulk insert is slow (destination)
**Cause.** SQL Server's default transaction isolation and logging can slow down large inserts.
**Fix.** Ensure the target database is in **Simple** recovery model for the initial load, or use a dedicated filegroup with minimal logging. Switch back to Full after the backfill if needed.

## Related

- **Comparisons:** [Datanika vs Airbyte](/compare/airbyte), [Datanika vs Fivetran](/compare/fivetran)
- **dbt tips:** staging models for SQL Server in the [Transformations guide](/docs/transformations-guide)
- **Connector reference:** full field-by-field [SQL Server connector spec](/connectors/mssql)
- **Scheduling deep-dive:** [Scheduling guide](/docs/scheduling-guide)
