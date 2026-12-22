import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { setTimeout as delay } from "node:timers/promises";

const url = new URL("http://127.0.0.1:8787/mcp");
const headers = { Authorization: "Bearer " + process.env.MCP_TOKEN };
const client = new Client({ name: "deployment-check", version: "1" });
try {
  // systemd starts this check concurrently with Node startup.
  for (let i = 0; i < 30; i++) {
    const response = await fetch(url).catch(() => null);
    if (response?.status === 401) break;
    if (response || i === 29) throw new Error("Expected a protected MCP listener");
    await delay(500);
  }
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }));
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    if (result.isError) throw new Error(name + " failed");
    return result.structuredContent;
  };
  const { results: [page] } = await call("search_appendix", { query: "Neilston", limit: 1 });
  const { region, lOR, sequence, edition } = page;
  const record = await call("get_page", { region, lOR, sequence, edition });
  if (!record.transcription || record.pdfPage !== page.pdfPage) throw new Error("Map and index disagree");
  console.log("MCP search and page lookup passed");
} finally {
  await client.close();
}
