---
title: "Four Roles, and an Invitation Does Not Need an Account Yet"
description: "Owner, Admin, Editor, and Viewer are the four roles. An invitation goes out by email. A person without an account follows the link, registers, and joins. A pending invitation can be cancelled."
date: 2026-12-25
publishedAt: 2026-12-25
author: "Datanika Team"
category: "product"
tags: ["organizations", "roles", "teams", "product"]
---

Everything in a workspace belongs to one [organization](/docs/organizations/): connections, uploads, transformations, pipelines, and schedules. Data in one organization is not visible in another. A user can be a member of more than one organization.

## Who can do what

A restricted action returns "Permission denied."

**Owner** has full access, including organization settings and member management. **Admin** can manage members, delete resources, import configurations, and manage API keys. Admin cannot change organization settings. **Editor** can create and edit connections, uploads, pipelines, transformations, and schedules, and can trigger runs. An editor cannot delete a resource and cannot manage members. **Viewer** can read resources, runs, logs, and the [data catalog](/docs/catalog/). A viewer cannot create, edit, or delete.

Change a member's role from the dropdown on the members table. **Remove** takes the member off the organization.

## The invitation

In **Settings**, under **Invitations**, enter an email and a role, then **Send Invitation**. The person does not need an account yet. The mail carries a link. If the address already has an account, they are added immediately. If it does not, the link opens registration and the new account joins the organization after that registration. A pending invitation can be cancelled before it is accepted.

The same membership rows are what an [audit log](/docs/audit-log/) entry stores when a member or an invitation changes: the email and the role.
