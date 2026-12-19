# 0033 — Subscription connections and model choices

Accepted. Amends 0020 and 0024.

## Context

The owner wants to use existing ChatGPT and Claude subscriptions for everyday work. A desktop login, a model catalog, an API key and a successful inference are different things. Background reviews can use far more requests than a conversation.

## Decision

Alongra owns orchestration, context, validation and approvals. A provider adapter receives a bounded request and returns data. The signed-in provider runs through its own client. Alongra never imports subscription credentials. Use Codex app-server with isolated ephemeral turns and Claude Code print mode with tools disabled for personal subscription access. Use Antigravity headless and OpenCode standalone with restrictive tool policies. The CLI route replaces the proposed Agent SDK for Claude plan access in this desktop implementation.

Choose a provider and model per role. Ask and Tasks inherit the orchestrator unless overridden. Direct Crew requests use the member model, Crew setting or orchestrator in that order. Scheduled and triggered work needs an explicit Crew or member choice. Quick and Deep may use a subscription only when explicitly selected. Both start off. This replaces the earlier API-only rule. Search starts with keywords. Ollama remains an explicit option for existing installations and offline evaluations.

## Consequences

The application can run without Ollama or API keys. Only explicit API connections use keys in Windows Credential Manager. A failed request never selects a different provider or billing route. Job approvals continue to bind the model that will compose reports. Changing settings affects new work. Provider session retention, model aliases and quotas are provider-specific. See [model setup](../models.md).
