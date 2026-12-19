# Model setup on Windows

Use the picker beside **Ask** for one question or **Model for this task** above **Plan it** for one task. Each picker lists saved text models and models from cloud catalogs refreshed during this session. Each picker returns to its saved default when you submit. Choosing a specific model for a task sends the goal directly to that planner and keeps the model on the resulting plan. The default route can check existing Crew work first. Choose **Model settings…** in the picker or open **Settings → Models** to change defaults. Start with **ChatGPT · Codex** for the orchestrator and **Claude Code** for Tasks. Ask follows the orchestrator unless you set an override. Search works with keywords without a model.

1. Choose a connection and select **Refresh models**. Existing sign-ins work. If needed, **Sign in** opens the provider’s login command. Complete sign-in there, then refresh.
2. Select the provider and model for each role. Choose **Enter model ID** for an exact name. The catalog can list models your account cannot use.
3. Choose **Test** on the row. This sends synthetic input and may use quota. Choose **Save models**. A test does not save changes.
4. To change only the model that answers questions, set **Ask**. To return to the orchestrator, choose **Use default**.

| Connection | Setup | What Alongra uses |
| --- | --- | --- |
| ChatGPT · Codex | [Codex](https://developers.openai.com/codex/app-server/) with ChatGPT sign-in | Isolated ephemeral app-server turns. Tested with Codex 0.179.0. |
| Claude Code | [Claude Code](https://code.claude.com/docs/en/cli-reference) with a Claude account | Print mode, no built-in tools or saved session. The picker offers Sonnet, Opus and Haiku aliases. |
| Antigravity | [Google’s agy CLI](https://antigravity.google/docs/cli/headless/) and Google sign-in | Headless structured output. The IDE alone does not provide the CLI. |
| OpenCode | [OpenCode 2](https://opencode.ai/docs/cli/) with your chosen provider | Standalone runs with an archived session. Choose a full provider/model ID. |
| Optional APIs | OpenAI, Anthropic or [OpenCode Console](https://opencode.ai/docs/console/models) | Separate API keys in Windows Credential Manager. OpenCode API lists text models with Responses support. |
| Optional offline tools | Ollama and cached faster-whisper models | Existing Ollama names still work. Listening uses the offline setup in [M4](m4.md). |

## Automatic task delegation

In **Settings → Models**, refresh the providers you want to use, then use **Automatic task delegation → Add planner**. Save the list. When it contains multiple eligible planners, the orchestrator gets the redacted task, tool names and approved model IDs. It chooses one planner and the task shows the reason. A single eligible planner is used directly. A one-time Tasks selection bypasses automatic delegation. Remove all planners to use the Tasks default again.

A selected planner can receive eligible source excerpts and registered project metadata. The pool applies to task plans and reports. Ask, background review, Crew and the provider used inside a T3 thread keep their own settings. Changing the pool leaves existing approved jobs bound to their original model.

## What uses quota

- **Orchestrator** handles routing and Crew setup. **Ask** sends a redacted question and eligible evidence. It may make more calls to check support or refine a search.
- **Tasks** plans work, checks predictions and composes reports from task results. Existing plans retain their model. A failed model does not authorize another provider or change an approval.
- **Crew** uses a member override first. Without a Crew model, direct requests use the orchestrator. Schedules and triggers need a Crew model or a member override.
- **Quick** and **Deep** are off until selected. Suggestions need both. When enabled, they can process incoming records, including watched screen text. Deep also reviews memory during idle time. Choose these deliberately, especially with a subscription or usage-based API. For example, choose **ChatGPT · Codex** and **gpt-6-luna** for Quick if your account offers it. You can change this at any time. A quota error leaves your choice in place.
- **Search** defaults to keywords. With Ollama embeddings enabled, the worker indexes eligible records and queries on this device. **Listening** is separate from text generation.

Owner-written notes, saved journal entries and scoped lessons stay on the device. Cloud answers can cite eligible original records. Cloud task planning cannot use a local-only lesson or tool result.

A local client can send data to a remote provider. Do not select a provider for content it should not receive. Alongra excludes local-only records from cloud answers and reviews and blocks remote work that requires private inputs. Provider session history, retention, extra usage settings and charges are controlled by that provider. OpenCode and Antigravity may retain sessions outside Alongra. Removing a key from Alongra does not revoke it at the provider.

## Troubleshooting

If a model returns HTTP 429, check its usage window or select another model explicitly. Free availability can change. If a provider cannot be found, install its official CLI, restart Alongra and refresh. Check the client’s own sign-in status if the model list appears but testing fails. API keys do not belong in model IDs or settings files.
