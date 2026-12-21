import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile, rm, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "vite";
import { editionLabel, publicationList, pageEditionOptions } from "../src/editions.js";

test("quarterly publications sort across year boundaries", () => {
  assert.deepEqual(publicationList({ "2026-12": ["a"], "2027-03": ["a"] }).map(e => e.label),
    ["March 2027", "December 2026"]);
  assert.throws(() => editionLabel("2026-10"));
  assert.throws(() => publicationList({ "2026-06": ["a", "a"] }));
});

test("partial publication isolates search, map records, clearance and operations", async t => {
  const root = await mkdtemp(join(tmpdir(), "appendix-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const put = async (path, text) => {
    await mkdir(join(root, path, ".."), { recursive: true });
    await writeFile(join(root, path), text);
  };
  const registry = await readFile("src/editions.js", "utf8");
  await put("src/editions.js", registry.replace(/export const editions = publicationList\([^;]+;/,
    'export const editions = publicationList({"2026-09":["a","b"],"2026-12":["a"]});'));
  await put("scripts/generate-manifests.mjs", await readFile("scripts/generate-manifests.mjs"));
  await copyFile("src/pages.js", join(root, "src/pages.js"));
  for (const [base, region, name] of [["src","a","old"], ["src","b","other"], ["src/edition-data/2026-12","a","new"]]) {
    await put(`${base}/data/${region}/AA001/001.js`, `export default { location: "${name} Station", sequence: "001" };`);
    await put(`${base}/route-clearance/${region}.js`, `export default { AA001: [{ scope: "${name} Station", routeAvailability: "${name}" }] };`);
    await put(`${base}/operational-info/${region}.js`, `export default { AA001: ["${name}"] };`);
  }
  execFileSync(process.execPath, ["scripts/generate-manifests.mjs"], { cwd: root });
  for (const file of ["search-index", "pages-manifest"]) {
    for (const [suffix, expected] of [["", ["new","other"]], ["-2026-09", ["old","other"]], ["-2026-12", ["new"]]]) {
      const rows = JSON.parse(await readFile(join(root, "public", file + suffix + ".json")));
      assert.deepEqual(rows.map(row => row.location.split(" ")[0]), expected);
    }
  }
  const server = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, configFile: false });
  t.after(() => server.close());
  const { loadPage, editionsForPage } = await server.ssrLoadModule("/src/pages.js");
  const route = { region: "a", lOR: "AA001", sequence: "001" };
  assert.deepEqual(editionsForPage(route).map(item => item.id), ["2026-12", "2026-09"]);
  assert.deepEqual(editionsForPage({ ...route, region: "b" }).map(item => item.id), ["2026-09"]);
  assert.deepEqual(editionsForPage({ ...route, sequence: "999" }), []);
  for (const [edition, name] of [[undefined,"new"], ["2026-09","old"]]) {
    const page = await loadPage({ ...route, edition });
    assert.equal(page.location, name + " Station");
    assert.deepEqual(page.operationalInformation, [name]);
    assert.deepEqual(page.routeAvailability, [name]);
  }
  assert.equal(await loadPage({ ...route, region: "b", edition: "2026-12" }), undefined);
});

test("December Scotland maps match the reviewed inventory and retain clearance across SC001", async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
  t.after(() => server.close());
  const { loadPage } = await server.ssrLoadModule("/src/pages.js");
  const { pages, edition, region } = JSON.parse(await readFile("public/edition-data/2026-12/headers/scotland.json", "utf8"));
  const maps = pages.filter(header => header.lOR);
  assert.equal(maps.length, 498);
  for (const { lOR, sequence, pdfPage } of maps) {
    const page = await loadPage({ region, edition, lOR, sequence });
    assert.equal(page?.pdfPage, pdfPage, lOR + "/" + sequence);
    assert.ok(page.imageSrc.includes(`/edition-data/${edition}/assets/${region}/${lOR}/${sequence}.png`));
    assert.ok(page.lastUpdated);
    if (lOR === "SC001" && ["001", "008", "015"].includes(sequence)) {
      assert.ok(page.routeAvailability.map(String).includes("10"));
      assert.ok(page.routeClearance.some(row => row.table === "D5A" && row.clearances.length === 8));
      assert.ok(page.operationalInformation.length);
    }
  }
});

test("page picker distinguishes removals from pending regions and new pages", () => {
  const septemberOnly = id => id === "2026-09";
  const options = (path, hasPage = septemberOnly) =>
    pageEditionOptions(path, path.split("/")[0], hasPage).map(e => [e.id, !!e.removed]);
  const removed = [["2026-12", true], ["2026-09", false]];
  assert.deepEqual(options("lne/LN850/001"), removed);
  assert.deepEqual(options("lne/LN852/001"), [["2026-09", false]]);
  assert.deepEqual(options("scotland/SC001/001"), removed);
  assert.deepEqual(options("scotland/SC001/002", id => id === "2026-12"), [["2026-12", false]]);
  assert.deepEqual(options("scotland/SC001/003", () => false), []);
});
