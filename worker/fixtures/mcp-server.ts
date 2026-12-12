import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
const app = new McpServer({ name: "fixture", version: "1" });
for (const [name, annotations] of Object.entries({
  inspect: { readOnlyHint: true },
  unknown: {},
  mutate: { readOnlyHint: false },
  conflict: { readOnlyHint: true, destructiveHint: true },
})) {
  app.registerTool(name, { annotations, inputSchema: { topic: z.string() } }, async ({ topic }) => ({
    content: [{ type: "text", text: "fixture " + topic }],
  }));
}
await app.connect(new StdioServerTransport());
