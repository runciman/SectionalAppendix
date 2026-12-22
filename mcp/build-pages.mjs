// Resolve the website's page modules and clearance spans once on the build runner.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";
import { editions } from "../src/editions.js";

// Vite retains loaded modules for the lifetime of a process. Release them between editions.
const id = process.argv[2];
if (!id) {
  for (const edition of editions) {
    execFileSync(process.execPath, ["--max-old-space-size=4096", process.argv[1], edition.id], { stdio: "inherit" });
  }
  process.exit(0);
}
if (!editions.some(e => e.id === id)) throw new Error("Unknown edition");
const vite = await createServer({
  configFile: false, logLevel: "error", optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});
try {
  const { loadPage } = await vite.ssrLoadModule("/src/pages.js");
  const pages = JSON.parse(await readFile(`public/pages-manifest-${id}.json`, "utf8"));
  const dir = `tmp/mcp-pages/${id}`;
  await mkdir(dir, { recursive: true });
  for (const { region, lOR, sequence } of pages) {
    const page = await loadPage({ region, lOR, sequence, edition: id });
    const { operationalInformation, ...data } = page;
    await writeFile(`${dir}/${region}-${lOR}-${sequence}.json`, JSON.stringify(data));
  }
  console.log(id, pages.length, "MCP pages prepared");
} finally {
  await vite.close();
}
