import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

async function connect(t, transport) {
  const client = new Client({ name: "test", version: "1" });
  t.after(() => client.close());
  await client.connect(transport);
  return async (name, args = {}, expectError = false) => {
    const result = await client.callTool({ name, arguments: args });
    if (expectError) return assert.equal(result.isError, true);
    assert.ok(!result.isError, result.content[0].text.slice(0, 200));
    return { ...result.structuredContent, image: result.content[1]?.data };
  };
}

test("stdio tools return edition-specific data and original scan", async t => {
  const call = await connect(t, new StdioClientTransport({ command: process.execPath, args: ["mcp/server.mjs"] }));
  const from = "2026-09", to = "2026-12";
  const page = { region: "scotland", lOR: "SC053", sequence: "001" };
  await call("get_page", { ...page, sequence: "999" }, true);
  await call("get_source_scan", { ...page, region: "../" }, true);
  await call("compare_editions", { ...page, from, to: from }, true);
  const matches = await call("search_appendix", { query: "crs:ecr", edition: to });
  assert.equal(matches.results[0].id, "ksw:SO500:009");
  assert.deepEqual(matches.results[0].matchedStation, { code: "ECR", name: "East Croydon" });
  const query = "Balgray";
  assert.equal((await call("search_appendix", { query, edition: from })).total, 0);
  assert.equal((await call("search_appendix", { query, edition: to })).results[0].id, "scotland:SC053:001");
  assert.match((await call("get_page", { ...page, edition: to })).transcription, /Balgray/);
  assert.deepEqual((await call("get_connections", { ...page, edition: to })).connections, []);
  const scan = await call("get_source_scan", { ...page, edition: to });
  assert.equal(scan.image === await readFile("src/edition-data/2026-12/assets/scotland/SC053/001.png", "base64"), true);
  const diff = await call("compare_editions", { ...page, from, to });
  assert.match(diff.changes.transcription.after, /Balgray/);
  const moved = await call("compare_editions", { ...page, region: "lne", lOR: "LN706", sequence: "002", from, to });
  assert.match(moved.to, /LN708\/001/);
  assert.ok((await call("get_route_clearance", { ...page, lOR: "SC001", sequence: "008" })).routeClearance.length);
  assert.equal((await call("get_platform_lengths", { ...page, region: "western-wales", lOR: "GW770" })).platforms.length, 6);
});

test("stateless HTTP accepts MCP requests on loopback", async t => {
  const child = spawn(process.execPath, ["mcp/server.mjs", "--http"], { env: { ...process.env, NODE_ENV: "test", PORT: "0", MCP_TOKEN: undefined } });
  t.after(() => child.kill());
  const [line] = await once(child.stderr, "data");
  assert.match(line.toString(), /^Listening on /, line.toString());
  const url = new URL(line.toString().match(/http:\/\/\S+/)[0]);
  const call = await connect(t, new StreamableHTTPClientTransport(url));
  assert.ok((await call("list_editions")).editions.length >= 2);
  assert.ok((await call("search_appendix", { query: "Balgray" })).total);
  assert.equal((await fetch(url, { method: "POST", headers: { Origin: "https://example.org" } })).status, 403);
});

test("production allows anonymous lookup even with the old unit environment", async t => {
  const child = spawn(process.execPath, ["mcp/server.mjs", "--http"], {
    env: { ...process.env, PORT: "0", NODE_ENV: "production", MCP_TOKEN: "a".repeat(64) }
  });
  t.after(() => child.kill());
  const [line] = await once(child.stderr, "data");
  const url = new URL(line.toString().match(/http:\/\/\S+/)[0]);
  const headers = { Origin: "https://mcp.sectionalappendix.com" };
  assert.equal((await fetch(url)).status, 405);
  const status = await fetch(url + "?status=1", { headers: { Origin: "https://sectionalappendix.com" } });
  assert.equal(status.headers.get("access-control-allow-origin"), "*");
  assert.deepEqual(await status.json(), { status: "ok" });
  const anonymous = await connect(t, new StreamableHTTPClientTransport(url));
  assert.ok((await anonymous("search_appendix", { query: "Balgray" })).total);
  assert.equal((await fetch(url, { method: "POST", headers: { ...headers, Origin: "https://example.org" } })).status, 403);
  const call = await connect(t, new StreamableHTTPClientTransport(url, { requestInit: { headers } }));
  assert.ok((await call("list_editions")).editions.length);
});
