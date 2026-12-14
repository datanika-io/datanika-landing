---
title: "The Cursor Moves After a Successful Run"
description: "On a single-table SQL upload, Enable incremental loading stores a cursor column. The next successful run continues from the cursor the previous successful run reached. A failed run leaves it where it was."
date: 2026-12-21
publishedAt: 2026-12-21
author: "Datanika Team"
category: "product"
tags: ["uploads", "sql", "cursor", "product"]
---

A **Single table** upload from a SQL database offers **Enable incremental loading**. The form asks for a cursor column, such as `updated_at`, an optional initial value, and a row order. [Uploads](/docs/uploads/) describes the control.

With that control ticked, the next successful run continues from the cursor the previous successful run reached. It reads rows at or past that cursor. A failed run does not move the cursor.

## What starts the next run from the initial value

Changing the source connection, the source schema, the table, the cursor column, the initial value, the destination connection, or the destination schema starts the next run from the initial value. Changing or clearing the initial value is how you re-extract. There is no separate reset control.

Changing the write disposition does not restart the cursor. `append` adds the rows that were read. `merge` keeps one row per primary key. `replace` keeps only the latest run's rows. What was read is the cursor's question. What those rows leave behind is the disposition's.

## Uploads that have no cursor

An upload with no cursor starts each run without the previous run's state. That includes **Full database** mode, a SQL upload with the checkbox off, and the SaaS, OpenAPI, and file paths. Those runs read their selection from the start again.

A [schedule](/docs/scheduling/) can fire the same upload later. It uses the cursor the last successful run stored. The connection fields themselves are on [Connections](/docs/connections/).
