---
title: "An Audit Log Entry Records the Action and Is Not Edited"
description: "The audit log stores who did what, the resource, the old and new values, the IP address, and the time. Entries are not edited or deleted for the life of the organization."
date: 2026-12-15
publishedAt: 2026-12-15
author: "Datanika Team"
category: "product"
tags: ["audit", "organizations", "security", "product"]
---

The [audit log](/docs/audit-log/) records significant actions in the organization. An entry is immutable. It is not edited, and it is not deleted.

Each entry stores the user, the action, the resource type, the resource id, the previous values, the new values, the IP address, and the time.

## The actions it records

The action is one of `create`, `update`, `delete`, `login`, `logout`, or `run`. A `run` entry is a triggered run. An update stores the previous state in `old_values` and the new state in `new_values`.

The resources that keep old and new values are the connection (name and connection type), the upload (name, source, destination), the pipeline (name and command), the transformation (name and materialization), the schedule (name and whether it is active), the run (target type and target id), the member and the invitation (email and role), the API key (name), the organization (name and slug), and an import (the counts of connections, uploads, pipelines, and transformations imported). Login and logout events record the user email.

## How long it stays

Entries stay for the life of the organization. They are included in database backups and can be exported on request. Membership and roles are described in [Organizations](/docs/organizations/). A connection change is one of the rows this log keeps, and connections themselves are described in [Connections](/docs/connections/).
