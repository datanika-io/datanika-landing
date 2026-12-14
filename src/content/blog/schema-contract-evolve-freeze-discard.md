---
title: "A Schema Contract Chooses Evolve, Freeze, or Discard"
description: "When a source gains a column, the upload's schema contract decides. Evolve adds it. Freeze rejects the run. Discard ignores the new column. Evolve is the default."
date: 2026-12-23
publishedAt: 2026-12-23
author: "Datanika Team"
category: "product"
tags: ["uploads", "schema", "sql", "product"]
---

An [upload](/docs/uploads/) has a schema contract for columns that show up in the source and are not in the destination table yet. Three modes are on the form.

`evolve` adds the new columns. It is the default. `freeze` rejects the run when a schema change is detected. `discard` ignores the new columns and continues with the columns the table already has.

The contract is about the shape of the table. It is not the write disposition. `append`, `replace`, and `merge` decide what happens to rows that were read. The contract decides what happens when the source's columns change.

The source you point at is a [connection](/docs/connections/). After a load that evolves the table, the [catalog](/docs/catalog/) entry for that destination table is the inventory of the columns the run recorded.
