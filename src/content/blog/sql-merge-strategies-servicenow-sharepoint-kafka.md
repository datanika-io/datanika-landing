---
title: "SQL Merge Strategies, ServiceNow, SharePoint, and a Kafka Schema Registry"
description: "A SQL source set to merge shows delete-insert, scd2, upsert, or insert-only. ServiceNow loads one table and a later run removes a deleted row. SharePoint loads a list delta or csv, jsonl, parquet, and excel. Kafka's schema registry is three fields beside the broker count."
date: 2026-12-03
publishedAt: 2026-12-03
author: "Datanika Team"
category: "tutorial"
tags: ["tutorial", "connectors", "uploads", "kafka", "servicenow"]
---

The setup guides describe four loader controls, and they do not share a form. A SQL upload can pick a merge strategy. ServiceNow and SharePoint are sources with their own fields, and the upload form does not offer them a write disposition. Kafka's schema registry is three optional fields on the connection, counted separately from broker authentication. This post says what each guide says. The walkthroughs are linked at the end.

## Write disposition, and the strategies under merge

On [File uploads](/docs/file-uploads), the load step is: select write disposition **append**, **replace**, or **merge**.

When the disposition is **merge**, a SQL source also shows **Merge strategy**: `delete-insert`, `scd2`, `upsert`, or `insert-only`. Omitting the strategy means `delete-insert`. `cdc` is refused. The Merge strategy control is on SQL sources only, and only after write disposition is merge.

That is the whole control. The page does not add a fifth strategy, and it does not put this dropdown on a source that is not SQL.

## ServiceNow: one table, and a row that was deleted

ServiceNow is a source. One connection names one table. The warehouse is a separate connection.

The connection form shows **Connection Name**, **Instance**, **Username**, **Password**, and **Table**. Instance is a subdomain such as `dev12345`, which is sent to `https://dev12345.service-now.com`, or a full `https://` host. The username and password are basic auth for the Table API. The user needs to read the table you name and `sys_audit_delete`. The password is stored encrypted.

The run calls the Table API for that table and merges on `sys_id`. Each live row is the record ServiceNow returned, with `_servicenow_deleted` false. Reference fields come back as values, not as display-value links.

The query asks for `sys_updated_on` from the cursor up to now, ordered by `sys_id`, and pages on `sys_id`. On a Datanika upload each run is its own pipeline, so that cursor starts at `1970-01-01` and the run reads the table.

The same run reads `sys_audit_delete` filtered to this table. A deleted record is sent as `sys_id` equal to that audit row's `documentkey`, with `_servicenow_deleted` true. That column removes the destination row with the same `sys_id`. A later run does both reads again. A row deleted in ServiceNow after the previous load is named in `sys_audit_delete`, and the later run removes it from the destination. An audit row for this table with no `documentkey` stops the load rather than guessing which destination row to remove.

The upload form has no write disposition, load mode, source schema, or table-name field for a SaaS source. The table name is the **Table** field on the connection. **Test Connection** does not call ServiceNow. The button returns a neutral grey verdict, and the Table API is checked on the first run.

The field list, the first run, and the error strings are in [Connect ServiceNow to Datanika](/docs/connectors/servicenow).

## SharePoint: one connection, a list or files

SharePoint is one connection type. **Mode** chooses the load. `list` follows a Microsoft Graph delta for one list. `files` reads `csv`, `jsonl`, `parquet`, and `excel` from a document library. SharePoint is a source. The warehouse is a separate connection.

The connection form shows **Connection Name**, **Directory ID**, **Application ID**, **Client secret**, **Site ID**, **Mode**, **List title**, **Document library**, **Folder path**, **File type**, and **Table name**. The token request is client credentials against `https://login.microsoftonline.com/{directory-id}/oauth2/v2.0/token` with scope `https://graph.microsoft.com/.default`. The site id has the shape `host,site-collection-id,web-id`. The client secret is stored encrypted.

Mode `list` calls `GET /sites/{site-id}/lists/{list-title}/items/delta?$expand=fields`. The run follows `@odata.nextLink` until the response carries `@odata.deltaLink`. Each item becomes a row: the item's fields, skipping names that start with `@`, plus `id`. The load merges on `id`. The destination table name is the list title in snake case, so `Tasks` lands as `tasks`. A list load refuses a blank title.

The delta link is stored for that run. Each upload run is its own pipeline and calls the list delta from the start of the list again. A Graph response of HTTP 410 stops the run with *SharePoint delta link expired. Run the list again to refresh it.*

Mode `files` reads one file type from one folder. The extensions are `.csv`, `.jsonl`, `.parquet`, and `.xlsx` for `excel`. The run lists that folder, keeps files with the chosen extension, downloads each file, and skips an empty file. Rows merge on `_dlt_file_url`. Each row keeps the columns parsed from the file, plus `_dlt_file_url`, `_dlt_file_name`, and `_dlt_file_modified_at`. The file URL has the shape `sharepoint://{library}/{path}`, and a blank library uses `default`.

- **csv** — UTF-8, with a BOM ignored. The first row is the header. An empty row is skipped.
- **jsonl** — one JSON object per line. A blank line is skipped. A line that is not a JSON object stops the run.
- **parquet** — a Parquet file. A file that is not Parquet stops the run.
- **excel** — an `.xlsx` workbook. The first row of each sheet is the header. A blank header cell is skipped. The form has no separate sheet-name field. An `.xls` workbook is not the `excel` type.

**Table name** is snake-cased and becomes the destination table for a file load. A file load refuses a blank name, and it refuses a file type other than those four words. A blank **Document library** uses the site's default library. A blank **Folder path** is the library root.

The upload form has no write disposition, load mode, source schema, or table-name field for a SaaS source. Mode, the list title, and the file settings are on the connection. **Test Connection** does not call Microsoft Graph. The button returns a neutral grey verdict, and Graph is checked on the first run.

The registration steps and the error strings are in [Connect SharePoint to Datanika](/docs/connectors/sharepoint).

## Kafka: the registry is not part of the broker count

Broker authentication on a Kafka connection is still the four fields in [Your Kafka password does not go in the pipeline config](/blog/kafka-credentials-on-the-connection/). Open `/connections`, pick `kafka`, and count those fields the way that post says: three means the build predates broker authentication, seven means you have it.

**Schema Registry URL**, **Schema Registry Username**, and **Schema Registry Password** sit under those seven. They are not part of the three-or-seven count. The config keys are `schema_registry_url`, `schema_registry_username`, and `schema_registry_password`.

Leave **Schema Registry URL** blank when the topic has no registry. That connection still loads. A JSON object becomes a column per field. Any other payload stays a raw value: text, and JSON that is not an object, land in `_kafka_value`; bytes that are not UTF-8 land in `_kafka_value_raw` as hexadecimal. The row still carries `_kafka_topic`, `_kafka_partition`, `_kafka_offset`, `_kafka_timestamp`, and `_kafka_key`.

With a URL, a Confluent-framed value — a leading zero byte, then a four-byte schema id — is decoded from `{url}/schemas/ids/{id}`. JSON Schema and Avro become columns. A schema document with no type is read as Avro. Any other schema type stops the run with *The Kafka connector reads JSON Schema and Avro.* A value that is not in that frame is loaded by the same rule as a connection with no registry.

**Schema Registry Username** and **Schema Registry Password** belong with the URL. The password is masked and stored encrypted. A username or password while the URL is blank stops the run with *schema_registry_username and schema_registry_password need schema_registry_url on the Kafka connection.*

`schema_registry_url`, `schema_registry_username`, and `schema_registry_password` inside **Use raw JSON config** are refused. The run stops with *Kafka Schema Registry settings belong on the connection, not in the pipeline config.* The pipeline config is a plain JSON column. The connection stores the password encrypted and keeps it out of error messages and backups.

The upload form has no write disposition, load mode, source schema, or table-name field for a Kafka source. Topics are set on the connection.

The registry section, the broker fields, and the run checks are in [Connect Apache Kafka to Datanika](/docs/connectors/kafka).

## Where to go next

Create the connection on `/connections`, create the upload on `/uploads`, run it from that row, and check the destination. A green run means the load finished. It does not mean the warehouse holds the rows you expected.

- Write disposition and Merge strategy: [File uploads](/docs/file-uploads).
- One ServiceNow table, and a later run that removes a deleted row: [Connect ServiceNow to Datanika](/docs/connectors/servicenow).
- A SharePoint list delta, or csv, jsonl, parquet, and excel: [Connect SharePoint to Datanika](/docs/connectors/sharepoint).
- Kafka broker fields, and the schema registry beside them: [Connect Apache Kafka to Datanika](/docs/connectors/kafka).
