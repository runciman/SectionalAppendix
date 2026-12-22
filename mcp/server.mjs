import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { z } from "zod";
import { editions, editionsForRegion, editionPagePath } from "../src/editions.js";
import { searchIndex } from "../src/search.js";

const root = new URL("../", import.meta.url);
const warning = "OCR may contain errors or omissions. Verify against the official Network Rail publication before operational use.";
const edition = z.enum(editions.map(e => e.id));
const region = z.enum([...new Set(editions.flatMap(e => e.regions))]);
const key = {
  region,
  lOR: z.string().trim().toUpperCase().regex(/^[A-Z]+\d+$/),
  sequence: z.string().regex(/^\d{1,3}$/).transform(s => s.padStart(3, "0")),
};
const pageInput = { ...key, edition: edition.optional() };
const latest = region => editionsForRegion(region)[0].id;
const pathOf = p => [p.region, p.lOR, p.sequence].join("/");
const link = p => `https://sectionalappendix.com/${pathOf(p)}?edition=${p.edition}`;
const indexes = new Map();
function indexFor(id) {
  if (!indexes.has(id)) {
    const suffix = id ? "-" + id : "";
    const json = async name => JSON.parse(await readFile(new URL(`public/${name}${suffix}.json`, root), "utf8"));
    indexes.set(id, Promise.all([json("pages-manifest"), json("search-index")])
      .then(([pages, rows]) => ({ pages: new Map(pages.map(p => [p.id, p])), rows })));
  }
  return indexes.get(id);
}

async function search({ query, edition, region, offset, limit }) {
  const { pages, rows } = await indexFor(edition);
  const matches = searchIndex(region ? rows.filter(r => pages.get(r.id).region === region) : rows, query);
  const results = matches.slice(offset, offset + limit).map(({ id }) => {
    const p = pages.get(id);
    const record = { ...p, edition: edition ?? latest(p.region) };
    return { ...record, url: link(record) };
  });
  return { total: matches.length, offset, results };
}

// Use the site's glob imports and clearance matcher without opening a Vite listener.
let loader;
async function createLoader() {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root: fileURLToPath(root), configFile: false, logLevel: "silent",
    optimizeDeps: { noDiscovery: true },
    cacheDir: process.env.MCP_CACHE_DIR,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  const { loadPage } = await vite.ssrLoadModule("/src/pages.js");
  return { vite, loadPage };
}
async function lookup(input) {
  loader ??= createLoader();
  const { loadPage } = await loader;
  const page = await loadPage(input);
  if (!page) return;
  const { imageSrc, operationalInformation, routeClearance, ...record } = page;
  return { record: { ...record, url: link(page) }, imageSrc, routeClearance };
}

class InputError extends Error {}

async function compare({ from, to, ...input }) {
  const available = editionsForRegion(input.region).map(e => e.id);
  if (!available.includes(from) || !available.includes(to) || from === to) {
    throw new InputError("Choose two distinct published editions for this region.");
  }
  const path = editionPagePath(pathOf(input), from, to);
  const [region, lOR, sequence] = path.split("/");
  const before = await lookup({ ...input, edition: from });
  const after = await lookup({ region, lOR, sequence, edition: to });
  if (!before && !after) throw new InputError("Diagram absent in both editions.");
  const snapshot = page => page && { ...page.record, routeClearance: page.routeClearance };
  const a = snapshot(before), b = snapshot(after);
  if (!a || !b) return { from, to, status: a ? "removed" : "added", page: a ?? b };
  const changes = {};
  for (const field of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (["edition", "url", "imageAlt", "pdfPage"].includes(field)) continue;
    if (!isDeepStrictEqual(a[field], b[field])) changes[field] = { before: a[field] ?? null, after: b[field] ?? null };
  }
  return { from: a.url, to: b.url, status: Object.keys(changes).length ? "changed" : "unchanged", changes };
}

function makeServer() {
  const server = new McpServer({ name: "sectional-appendix", version: "1.0.0" }, { instructions: warning });
  function tool(name, description, inputSchema, run) {
    server.registerTool(name, {
      description, inputSchema, annotations: { readOnlyHint: true, openWorldHint: false },
    }, async input => {
      try {
        const { image, ...data } = await run(input);
        const structuredContent = { warning, ...data };
        const content = [{ type: "text", text: JSON.stringify(structuredContent) }];
        if (image) content.push({ type: "image", mimeType: "image/png", data: image });
        return { structuredContent, content };
      } catch (error) {
        if (error instanceof InputError) return { isError: true, content: [{ type: "text", text: error.message }] };
        console.error(error);
        return { isError: true, content: [{ type: "text", text: error.code === "ENOENT"
          ? "Missing data. Run node scripts/generate-manifests.mjs and restart." : "Unable to load data. Check server logs." }] };
      }
    });
  }
  tool("list_editions", "List quarterly publications and region slugs, newest first.", {}, () => ({ editions }));
  tool("search_appendix", "Search map records. Defaults to the latest edition per region. Use the returned lOR and sequence for page tools.", {
    query: z.string().trim().min(1).max(200), region: region.optional(), edition: edition.optional(),
    offset: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(50).default(10),
  }, search);
  tool("compare_editions", "Compare indexed diagram fields, platforms and clearance. Use identifiers from the 'from' edition. Does not compare pixels.", {
    ...key, from: edition, to: edition,
  }, compare);
  function diagram(name, description, select) {
    tool(name, description + " Omit edition for latest.", pageInput, async input => {
      const page = await lookup(input);
      if (!page) throw new InputError("Diagram not found in this edition. Check search_appendix and list_editions.");
      const { region, lOR, sequence, edition, pdfPage, url } = page.record;
      return { region, lOR, sequence, edition, pdfPage, url, ...await select(page) };
    });
  }
  diagram("get_page", "Read the indexed map transcription and page facts.", p => p.record);
  diagram("get_platform_lengths", "List recorded platform lengths. Missing lengths may be unindexed.", p => ({ platforms: p.record.platforms }));
  diagram("get_connections", "List transcribed inter-page references.", p => ({ connections: p.record.connections ?? [] }));
  diagram("get_route_clearance", "Read applicable clearance spans and route availability.", p => ({
    routeAvailability: p.record.routeAvailability, routeClearance: p.routeClearance,
  }));
  diagram("get_source_scan", "Return the original map crop as a PNG.", async p => {
    const file = new URL(p.imageSrc.slice(1), root);
    if (!file.href.startsWith(new URL("src/", root).href) || !file.pathname.endsWith(".png")) throw new Error("Scan unavailable.");
    return { image: await readFile(file, "base64") };
  });
  return server;
}

if (process.argv.includes("--http")) {
  const production = process.env.NODE_ENV === "production";
  const token = process.env.MCP_TOKEN;
  if ((production || token !== undefined) && !/^[a-f0-9]{64}$/.test(token ?? "")) {
    throw new Error("HTTP production mode requires MCP_TOKEN (32 random bytes in lowercase hex).");
  }
  const expected = token && Buffer.from("Bearer " + token);
  const app = createMcpExpressApp();
  app.disable("x-powered-by");
  app.use("/mcp", (req, res, next) => {
    if (!production && req.headers["x-sectional-proxy"]) return res.sendStatus(403);
    const origin = production ? "https://mcp.sectionalappendix.com" : "http://" + req.headers.host;
    if (req.headers.origin !== undefined && req.headers.origin !== origin) return res.sendStatus(403);
    if (expected) {
      const supplied = Buffer.from(req.headers.authorization ?? "");
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
        return res.set("WWW-Authenticate", 'Bearer realm="sectional-appendix"').sendStatus(401);
      }
    }
    next();
  });
  app.post("/mcp", async (req, res) => {
    const server = makeServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => void server.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  app.all("/mcp", (_, res) => res.set("Allow", "POST").sendStatus(405));
  const listener = app.listen(Number(process.env.PORT ?? 8787), "127.0.0.1", error => {
    if (error) throw error;
    console.error(`Listening on http://127.0.0.1:${listener.address().port}/mcp`);
  });
} else {
  const server = makeServer();
  await server.connect(new StdioServerTransport());
  process.stdin.on("end", async () => (await loader)?.vite.close());
}
