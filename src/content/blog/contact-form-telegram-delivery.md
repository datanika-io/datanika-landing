---
title: "A Contact Form Sends a Message to the Operator Chat"
description: "The Datanika contact form sends a name, email and message to the operator's Telegram chat. The form reports delivery failures so visitors can try the email link."
date: 2027-01-04
publishedAt: 2027-01-04
author: "Datanika Team"
category: "product"
tags: ["telegram", "api", "product", "dataengineering"]
---

The [Datanika contact page](https://datanika.io/contact/) offers an email link and a short form. A visitor can enter a name, email address and message. The application forwards the message to the operator's Telegram chat.

## What happens on submission

The browser submits the form to the application. The server validates the fields and applies a per-address rate limit. The Telegram bot credentials stay on the server.

A successful response means Telegram accepted the message. If delivery is unavailable, the form can report a failure. The visitor can use the email link to contact the team directly.

## For self-hosters

The contact route uses the server's Telegram bot token and chat ID. Configure both on the application server to enable delivery. The form does not create an upload or record a pipeline run.

See the [API reference](/api/reference/) and [self-hosting guide](/docs/self-hosting/) for the application context.

The [connections guide](/docs/connections/) covers configuring data sources.
