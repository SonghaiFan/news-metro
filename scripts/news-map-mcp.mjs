#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { NEWS_MAP_TOOLS, callNewsMapTool } from "../src/server/map-service.mjs";

// Reserve stdout exclusively for the MCP protocol. Existing service diagnostics go to stderr.
console.log = (...args) => console.error(...args);
const server = new Server({ name: "news_metro", version: "4.0.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: NEWS_MAP_TOOLS }));
server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
  try {
    const result = await callNewsMapTool(params.name, params.arguments);
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  } catch (error) {
    return { isError: true, content: [{ type: "text", text: error.message }] };
  }
});
await server.connect(new StdioServerTransport());
