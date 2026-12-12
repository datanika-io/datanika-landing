---
title: "The Catalog Lists a Table After the Load That Wrote It"
description: "Open Models and the catalog lists each destination table an upload wrote, and each dbt model a transformation or pipeline run produced. Column names and types come from the manifest."
date: 2026-12-13
publishedAt: 2026-12-13
author: "Datanika Team"
category: "product"
tags: ["catalog", "dbt", "uploads", "product"]
---

Open **Models**. The catalog lists the tables and models the organization has already produced. An [upload](/docs/uploads/) that has loaded data adds a `source_table` entry for each destination table. A [transformation](/docs/transformations/) or a pipeline run adds a `dbt_model` entry for each model.

The row shows the table name, the schema, the origin, and the last run status. The origin is the upload, transformation, or pipeline that created the entry. The connection is the one the table lives in.

## What the detail page keeps

Open an entry. The detail page shows column metadata: names, types, and descriptions. That column metadata is captured from the dbt manifest after the run.

On the same page you can add a description, an alias, or tags. You can also attach a data quality test to a column, such as `not_null`, `unique`, or `accepted_values`. Those tests run with the transformations.

## Finding an entry

Search by table name or by schema. Filter the list to source tables or to dbt models. The same page is described in [Data Catalog](/docs/catalog/).
