Read the [product memo](docs/product-memo.md) before making product, design, or implementation decisions. It describes the intended end state. Use the [spec](docs/spec.md) and [decision records](docs/adr/README.md) for current scope and technical decisions.

## Give the model room to decide

The LLM is Alongra's decision-maker. Give it as much freedom as possible to decide what to do next, where to work, and how to accomplish the user's goal. Code supplies context, memory, reusable tools, and reliable feedback. The model chooses the plan, combines tools, delegates work, and changes course as it learns.

Build for jobs nobody here anticipated. Keep memo examples and test fixtures out of runtime prompts, routing rules and tool selection. Give the orchestrator ways to discover capabilities, inspect results, write code and combine tools when a dedicated integration is missing. Learned procedures are optional context. Preserve the user's explicit boundaries.

Keep the system prompt minimal. Load relevant context and tool details on demand. When a task fails, check what the model could see and do before adding instructions. Test whether removing guidance improves outcomes on unfamiliar tasks. See [ADR 0032](docs/adr/0032-general-capabilities.md).

Before adding a restriction, ask whether a more capable model could take a better approach without changing the code. If the code would get in its way, expose the underlying capability and let the model decide how to use it.
