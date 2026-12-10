import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { editions, baselineEdition } from "../src/editions.js";

const root = process.cwd();
const dataRoot = join(root, "src", "data");
const outputRoot = join(root, "public");
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => entry.isDirectory() ? files(join(directory, entry.name)) : entry.name.endsWith(".js") ? [join(directory, entry.name)] : []))).flat();
}
function fieldName(name) { return `(?:${name}|["']${name}["'])`; }
function stringField(source, name) { return source.match(new RegExp(`${fieldName(name)}\\s*:\\s*["']([^"']*)["']`))?.[1] ?? ""; }
function numberField(source, name) { const match = source.match(new RegExp(`${fieldName(name)}\\s*:\\s*(\\d+)`)); return match ? Number(match[1]) : undefined; }
async function makeRecords(sourceRoot) { return Promise.all((await files(sourceRoot)).map(async (file) => {
  const source = await readFile(file, "utf8");
  const [region, lOR, filename] = relative(sourceRoot, file).split(sep);
  const sequence = filename.replace(/\.js$/, "");
  const record = { id: `${region}:${lOR}:${sequence}`, region, lOR, sequence, pdfPage: numberField(source, "pdfPage"), title: stringField(source, "title"), location: stringField(source, "location"), mileage: stringField(source, "mileage"), route: stringField(source, "route"), elr: stringField(source, "elr"), lastUpdated: stringField(source, "lastUpdated") };
  return { ...record, searchText: `${record.id} ${source.replace(/[^a-z0-9]+/gi, " ")}`.toLowerCase() };
})); }
const baseline = await makeRecords(dataRoot);
const byEdition = new Map([[baselineEdition, baseline]]);
for (const edition of editions) {
  if (edition.id === baselineEdition) continue;
  const rootForEdition = join(root, "src", "edition-data", edition.id, "data");
  byEdition.set(edition.id, await makeRecords(rootForEdition));
}
const records = editions.flatMap((edition) => byEdition.get(edition.id).filter((record) => edition.regions.includes(record.region) && editions.find((candidate) => candidate.regions.includes(record.region)).id === edition.id));
records.sort((a, b) => a.region.localeCompare(b.region) || (a.pdfPage ?? 0) - (b.pdfPage ?? 0));
await mkdir(outputRoot, { recursive: true });
for (const [edition, entries] of byEdition) await writeFile(join(outputRoot, `pages-manifest-${edition}.json`), JSON.stringify(entries.map(({ searchText, ...record }) => record)));
await writeFile(join(outputRoot, "pages-manifest.json"), JSON.stringify(records.map(({ searchText, ...record }) => record)));
await writeFile(join(outputRoot, "search-index.json"), JSON.stringify(records.map(({ id, searchText, title, location, lOR, sequence, region }) => ({ id, searchText, title, location, lOR, sequence, region }))));
