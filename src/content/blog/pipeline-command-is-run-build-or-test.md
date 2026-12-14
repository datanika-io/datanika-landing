---
title: "A Pipeline Command Is Run, Build, Test, Seed, Snapshot, or Compile"
description: "A pipeline runs selected dbt models with one command against one destination. Build runs models and tests. Compile previews SQL and does not execute it. Full Refresh rebuilds incremental models from scratch."
date: 2026-12-29
publishedAt: 2026-12-29
author: "Datanika Team"
category: "tutorial"
tags: ["pipelines", "dbt", "transformations", "tutorial"]
---

A [pipeline](/docs/pipelines/) runs one or more dbt models in one go, against one destination connection. A single [transformation](/docs/transformations/) can still be run on its own. The pipeline is the place that picks a dbt command and a set of models.

The command is one of:

- `run` builds the selected models. It is the default.
- `build` runs the models and their tests, in dependency order.
- `test` runs the data quality tests and does not build the models.
- `seed` loads CSV seed files into the warehouse.
- `snapshot` executes the SCD Type 2 snapshots.
- `compile` compiles the SQL and does not execute it.

## Which models

**Add Model** picks transformations you already have. You can include upstream or downstream dependencies with the plus marker. A custom selector accepts a dbt selector expression, such as `tag:nightly`, `stg_*`, or `+dim_customers`.

**Full Refresh**, when it is on, rebuilds incremental models from scratch for that run. The pipeline's own status is `draft`, `active`, `paused`, or `error`.

The graph of those models, once a run has stored the manifest, is what [Lineage](/docs/lineage/) draws.
