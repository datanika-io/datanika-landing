---
title: "A File Source Merge Needs the Single Table Mode"
description: "For a file upload with merge disposition, select single table mode and a primary key. The file resource cannot supply the full database merge shape."
date: 2027-01-06
publishedAt: 2027-01-06
author: "Datanika Team"
category: "tutorial"
tags: ["tutorial", "dlt", "dataengineering", "sql"]
---

A file [upload](/docs/uploads/) reads a file resource. When you want to merge its rows into a destination table, choose **single table** mode and supply the table name and primary key.

## Example with a CSV

Suppose a CSV contains `id` and `name`. Configure a file source and a destination connection. In the upload, select merge, use `id` as the primary key and choose the destination table.

Run the upload and inspect the destination rows. A later file with the same id can update the matching row. Check the run result and the destination together to confirm the change.

## Why the mode matters

A full database merge expects a source with multiple resources. A file source supplies a resource directly. The loader handles the single table merge shape for this source.

For an append, repeated ids can produce duplicate rows. Use a merge with a suitable key when the intended result is one row per id.

The [file upload guide](/docs/file-uploads/) describes the form. See also [connections](/docs/connections/) and [run history](/docs/runs/).
