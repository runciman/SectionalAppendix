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
  for (const file of ["station-codes.mjs", "station-codes.json"]) {
    await copyFile("scripts/" + file, join(root, "scripts", file));
  }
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
  assert.deepEqual(options("lne/LN852/001", () => true), [["2026-12", false], ["2026-09", false]]);
  assert.deepEqual(options("scotland/SC001/001"), removed);
  assert.deepEqual(options("scotland/SC001/002", id => id === "2026-12"), [["2026-12", false]]);
  assert.deepEqual(options("scotland/SC001/003", () => false), []);
});

test("December is available in every region and its maps agree with the review logs", async () => {
  const read = async name => JSON.parse(await readFile(name, "utf8"));
  const pages = await read("public/pages-manifest-2026-12.json");
  const regions = new Set(pages.map(page => page.region));
  assert.equal(regions.size, 7);
  assert.equal(new Set(pages.map(page => page.id)).size, 3119);
  for (const region of regions) {
    if (region === "scotland") continue;
    const review = await read(`src/edition-data/2026-12/review/${region}.json`);
    const regional = pages.filter(page => page.region === region);
    assert.equal(regional.length + Object.keys(review.excluded).length, review.throughPage);
    for (const page of regional) {
      assert.equal(review.included[page.pdfPage], page.lOR + "/" + page.sequence);
      assert.ok(page.lastUpdated && page.title && page.route, page.id);
    }
  }
});

test("December additions, removals, corrected identifiers and clearance spans", async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
  t.after(() => server.close());
  const { loadPage, editionsForPage } = await server.ssrLoadModule("/src/pages.js");
  const get = (region, lOR, sequence, edition = "2026-12") => loadPage({ region, lOR, sequence, edition });
  for (const [region, lOR] of [["lnw-south", "MD350"], ["lne", "LN850"]]) {
    assert.equal(await get(region, lOR, "001"), undefined);
    const page = await get(region, lOR, "001", "2026-09");
    assert.equal(editionsForPage(page)[0].removed, true);
  }
  for (const [region, lOR, sequence, pdfPage] of [
    ["lnw-north", "NW7001", "013", 696], ["lnw-north", "NW7019", "002", 723], ["lnw-south", "MD710", "002", 430],
  ]) {
    const page = await get(region, lOR, sequence);
    assert.equal(page.pdfPage, pdfPage);
    assert.equal(editionsForPage(page).length, 1);
  }
  const salford = await get("lnw-north", "NW6005", "004");
  assert.equal(editionsForPage(salford)[1].path, "lnw-north/NW6005/006");
  const derby = await get("lne", "LN320", "038", "2026-09");
  assert.equal(editionsForPage(derby)[0].path, "lne/LN3201/038");
  for (const seq of ["009", "015", "021"]) {
    const page = await get("lnw-south", "MD101", seq);
    assert.ok(page.routeClearance.some(row => row.pdfPage === 634 && row.scope === "Watford South Jn – Bletchley South Jn" &&
      row.clearances.some(c => c.type === "387" && c.status === "Y")), seq);
  }
  const acton = await get("anglia", "EA1310", "005");
  assert.ok(acton.routeClearance.some(row => row.pdfPage === 420 && row.scope.includes("Acton East Jn") &&
    row.clearances.some(c => c.type === "387" && c.status === "EH")));
  for (const [edition, length] of [["2026-09", 114], ["2026-12", 103]]) {
    const slough = await get("western-wales", "GW103", "023", edition);
    assert.equal(slough.platforms[0].metres, length);
  }
});

test("December clearance preserves the regional gauge columns and excludes ambiguous rows", async () => {
  const widths = { anglia: 11, ksw: 8, lne: 10, "lnw-north": 5, "lnw-south": 5, "western-wales": 8 };
  for (const [region, width] of Object.entries(widths)) {
    const { default: routes } = await import(`../src/edition-data/2026-12/route-clearance/${region}.js`);
    const rows = Object.values(routes).flat();
    assert.ok(rows.every(row => row.clearances.length > 0), region);
    const gauges = rows.filter(row => row.category === "Loading gauge");
    assert.ok(gauges.length > 0);
    for (const row of gauges) {
      const types = new Set(row.clearances.map(cell => cell.type));
      assert.equal(types.size, width, region + " " + row.pdfPage);
      assert.ok([...types].every(type => /^(W\d|GB1)/.test(type)));
      if (region === "lne") assert.notEqual(row.pdfPage, 1334);
    }
  }
});
