---
title: "Source Freshness Warns, Then Errors, on a Timestamp Column"
description: "A source connection can carry a freshness check: a loaded-at column, a warn-after interval, and an error-after interval. The check is dbt source freshness on that connection."
date: 2026-12-31
publishedAt: 2026-12-31
author: "Datanika Team"
category: "product"
tags: ["connections", "dbt", "freshness", "product"]
---

A source [connection](/docs/connections/) can carry a freshness check. The check uses dbt's source freshness. Three fields define it.

`loaded_at_field` is the timestamp column, such as `updated_at`. `warn_after` is how long that timestamp may sit before the check warns, such as 12 hours. `error_after` is the longer interval that turns the same check into an error, such as 24 hours.

The check answers whether rows on that source are arriving inside those windows. It does not load the table. Loading is an [upload](/docs/uploads/). The freshness configuration sits on the connection the upload reads.

A [pipeline](/docs/pipelines/) whose command is `test` or `build` is a different check: those commands run model tests. Source freshness is the connection's own intervals.
