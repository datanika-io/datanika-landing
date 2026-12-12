---
title: "Preview SQL Compiles the Model Before the Run"
description: "A transformation has a materialization, a SQL editor, and Preview SQL. Preview compiles the model, with ref and Jinja resolved, and does not execute it. Tests on a column run after the transformation."
date: 2027-01-02
publishedAt: 2027-01-02
author: "Datanika Team"
category: "tutorial"
tags: ["transformations", "dbt", "sql", "tutorial"]
---

A [transformation](/docs/transformations/) is one dbt model. The name allows letters, digits, underscores, and hyphens. You pick a destination connection, a materialization, an optional schema, and optional tags.

The materialization is `view`, `table`, `incremental`, or `ephemeral`. A view is a database view. A table is rebuilt on each run. An ephemeral model is inlined as a CTE and is not created as its own relation.

## What Preview SQL shows

Write the SQL in the editor. `ref('model_name')` names another model. **Preview SQL** compiles that model so you can read the SQL dbt will execute, with Jinja and `ref()` resolved, before you run it. **SQL Editor** opens the same editing surface full screen, with autocomplete. **Compile** on a [pipeline](/docs/pipelines/) is the same idea for the models that pipeline selected: compiled SQL, not an execution.

## Tests on a column

A transformation can carry `not_null`, `unique`, `accepted_values`, and `relationships`. The tests run after the transformation and flag rows that fail. The same test names can be attached to a column from the [catalog](/docs/catalog/) detail page, and those run with the transformations as well.

Packages such as `dbt_utils` are installed from the UI. Datanika writes `packages.yml` and runs `dbt deps`. That is the package install. It is not an import of an existing dbt project.
