---
title: "A Downstream Node Keeps Its Own Schedule"
description: "A schedule fires one upload, transformation, or pipeline on a cron expression. A dependency can skip that run. It does not start the next node."
date: 2026-12-17
publishedAt: 2026-12-17
author: "Datanika Team"
category: "tutorial"
tags: ["scheduling", "pipelines", "uploads", "tutorial"]
---

A [schedule](/docs/scheduling/) runs one target: an upload, a transformation, or a pipeline. The cron expression and the timezone decide when. The timezone defaults to UTC. The schedule is active as soon as you create it. **Pause** and **Resume** turn it off and back on without deleting it.

Open **Schedules**, choose **New Schedule**, and start typing the target name. The field suggests uploads, transformations, and pipelines that already exist.

## What a dependency checks

A dependency names an upstream node and a downstream node. You can set a check timeframe, such as two hours. When the downstream node's own schedule fires, Datanika looks at the upstream runs. If an upstream has not completed successfully inside that timeframe, this run is skipped. If every upstream has, the run proceeds.

The graph is a DAG. A circular dependency is rejected, and the dashboard draws the graph.

The downstream node does not start because the upstream finished. Each node that should run on a clock needs its own schedule. An [upload](/docs/uploads/) can be the upstream of a [pipeline](/docs/pipelines/). The pipeline still waits for its own cron.
