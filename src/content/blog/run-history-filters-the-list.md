---
title: "Run History Filters by Status, Target, and Date"
description: "Every manual run and every scheduled run gets a row: status, start, finish, rows loaded, logs, and an error message when it failed. The list filters by status, target type, and date."
date: 2026-12-27
publishedAt: 2026-12-27
author: "Datanika Team"
category: "tutorial"
tags: ["runs", "logs", "uploads", "tutorial"]
---

A [run](/docs/runs/) is one execution of an upload, a transformation, or a pipeline. A manual **Run** creates one. A [schedule](/docs/scheduling/) creates one. The row stores the target, the status, when it started, when it finished, the rows loaded for an upload, the logs, and an error message when the run failed.

## The statuses on the row

`pending` means the run is queued. `running` means a worker is in it. `success` means it finished without an error. `failed` means it hit an error. `cancelling` means a stop was requested. `cancelled` means the run was cancelled. What a stop does to rows already written is the subject of [the cancel post](/blog/cancel-keeps-the-loaded-chunk/).

## What the list can narrow to

Open **Runs**. Filter by status, by target type (upload, transformation, or pipeline), and by a date range. Open a row for the logs. Logs for a run that is still going stream while it runs. A failed row has the error summary on the row and the stack trace in the logs.

To run that job again, open the [upload](/docs/uploads/), the transformation, or the pipeline and click **Run**. That creates a new run. It does not rewrite the failed row.
