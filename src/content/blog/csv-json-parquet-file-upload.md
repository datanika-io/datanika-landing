---
title: "A File Upload Takes CSV, JSON, or Parquet"
description: "Drop a CSV, JSON, or Parquet file, pick a destination table, and choose append, replace, or merge. The file is hashed with SHA-256. Merge strategy appears on a SQL source only after merge is selected."
date: 2026-12-19
publishedAt: 2026-12-19
author: "Datanika Team"
category: "tutorial"
tags: ["uploads", "files", "csv", "tutorial"]
---

A [file upload](/docs/file-uploads/) takes a file you drop in, with no source connection for that file. The formats are CSV (`.csv`), JSON (`.json`), and Parquet (`.parquet`). CSV detection covers the delimiter, the encoding, and the header row. JSON may be an array of objects, including nested objects. Parquet is the columnar file.

Datanika stores the original filename, the MIME type, the size in bytes, and a SHA-256 hash of the file.

## Where the rows go

After the preview, choose a destination [connection](/docs/connections/) and the schema and table name. Then choose a write disposition: `append`, `replace`, or `merge`.

When the disposition is `merge` and the source is SQL, a **Merge strategy** control appears: `delete-insert`, `scd2`, `upsert`, or `insert-only`. Leaving the strategy empty means `delete-insert`. `cdc` is refused. That control is on SQL sources only, and only after the write disposition is merge. A file drop does not gain it by itself.

The same write dispositions are described on [Uploads](/docs/uploads/).
