---
title: "Lineage Lists Each Stored Load, Then the Models That Read It"
description: "Open Lineage and the page lists each DLT load already stored for the organization, then the dbt models that read it. A load card is the upload, plus the relation the catalog recorded."
date: 2026-12-07
publishedAt: 2026-12-07
author: "Datanika Team"
category: "product"
tags: ["lineage", "dbt", "dlt", "pipelines", "product"]
---

Open **Lineage**. The page lists a card for every DLT load and every dbt transform already stored for the organization. Load cards come first. Transform cards come after them. Inside each kind, the cards are ordered by name.

## A load, then a transform

A **load** card is an [upload](/docs/uploads/) the organization already stored. The name on the card is the upload's name. When the catalog already recorded the relation that upload wrote, the card carries that relation, as `schema.table`. A stored upload is listed even when no transform has been compiled yet.

A **transform** card is a dbt model from the stored manifest. Those models are the ones a [transformation](/docs/transformations/) compiles. An ephemeral model is included. The materialization on the card is that model's `materialized` setting.

The manifest's sources are kept. They are how a load is matched to the models that read it. They are not cards. `depends_on` edges are kept as well.

The page reads those stored uploads and that stored manifest. Reading it does not open a warehouse connection.

## The edge between them

A load is tied to a transform when the load's stored relation matches a manifest source, and a model's `depends_on` names that source. The page writes that edge as the load's name, an arrow, and the model's name. An edge between two models is written the same way when the manifest recorded that dependency.

A pipeline is not a third card.

## Selecting a card

Select a card and the page shows its name, relation, schema, and materialization, and the names of the models downstream of it. The selected card is not listed as downstream of itself.

## When nothing is stored

When the organization has no stored graph and no load, the page says: "This organization has no stored graph and no load yet. Compile a transformation or store a load."

The same page is described in [Lineage](/docs/lineage/).
