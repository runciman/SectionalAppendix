import { stationCodes } from "./station-codes.mjs";
import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { editions, editionRoot, editionsForRegion } from "../src/editions.js";

const root = process.cwd();

const outputRoot = join(root, "public");
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => entry.isDirectory() ? files(join(directory, entry.name)) : entry.name.endsWith(".js") ? [join(directory, entry.name)] : []))).flat();
}
function fieldName(name) { return `(?:${name}|["']${name}["'])`; }
function stringField(source, name) {
  // Match the opening quote so apostrophes in names such as King's Park survive.
  const match = source.match(new RegExp(String.raw`\b${name}["']?\s*:\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')`));
  if (!match) return "";
  const literal = match[1];
  return literal.startsWith('"') ? JSON.parse(literal) : literal.slice(1, -1).replace(/\\(['\\])/g, "$1");
}
// Read the quoted entries in a literal string array without executing the data module.
function stringList(source, name) {
  const start = source.match(new RegExp(fieldName(name) + "\\s*:\\s*\\["));
  if (!start) return [];
  const item = /\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')\s*,?/y;
  item.lastIndex = start.index + start[0].length;
  const values = [];
  let match;
  while ((match = item.exec(source))) values.push((match[1] ?? match[2]).replace(/\\(['"\\])/g, "$1"));
  return values;
}
function numberField(source, name) { const match = source.match(new RegExp(`${fieldName(name)}\\s*:\\s*(\\d+)`)); return match ? Number(match[1]) : undefined; }
async function readPlatforms(source, region) {
  try {
    return JSON.parse(await readFile(join(source, "platforms", region + ".json"), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}
async function makeRecords(sourceRoot, region, platforms) { return Promise.all((await files(sourceRoot)).map(async (file) => {
  const source = await readFile(file, "utf8");
  const [lOR, filename] = relative(sourceRoot, file).split(sep);
  const sequence = filename.replace(/\.js$/, "");
  const record = { id: `${region}:${lOR}:${sequence}`, region, lOR, sequence, pdfPage: numberField(source, "pdfPage"), title: stringField(source, "title"), location: stringField(source, "location"), mileage: stringField(source, "mileage"), route: stringField(source, "route"), elr: stringField(source, "elr"), lastUpdated: stringField(source, "lastUpdated") };
  const lengths = platforms[`${lOR}/${sequence}`] ?? [];
  const terms = lengths.map(({ station, platform, metres, yards }) => [
    station, platform, "platform length",
    metres != null && `${metres}m ${metres} metres ${metres} m`,
    yards != null && `${yards}yd ${yards}yds ${yards} yards ${yards} yd`,
  ].filter(Boolean).join(" ")).join(" ");
  const text = terms ? source + " " + terms : source;
  const context = {
    locations: stringList(source, "locations").filter(value => value !== record.location),
    connections: stringList(source, "connections"),
    stations: [...new Set([...lengths.map(row => row.station), ...stringList(source, "stationAliases")])],
  };
  const crs = stationCodes(record, context);
  if (crs.length) context.crs = crs;
  return { ...record, context, searchText: `${record.id} ${text.replace(/[^a-z0-9]+/gi, " ")}`.toLowerCase() };
})); }
async function writeIndexes(suffix, records) {
  records.sort((a, b) => a.region.localeCompare(b.region) || (a.pdfPage ?? 0) - (b.pdfPage ?? 0));
  const pages = records.map(({ searchText, context, ...record }) => record);
  const search = records.map(({ id, searchText, elr, title, location, lOR, sequence, region, context }) =>
    ({ id, searchText, elr, title, location, lOR, sequence, region, ...context }));
  await writeFile(join(outputRoot, `pages-manifest${suffix}.json`), JSON.stringify(pages));
  await writeFile(join(outputRoot, `search-index${suffix}.json`), JSON.stringify(search));
}

await mkdir(outputRoot, { recursive: true });
const latest = [];
for (const { id, regions } of editions) {
  const snapshot = [];
  for (const region of regions) {
    const source = join(root, "src", editionRoot(id));
    const records = await makeRecords(join(source, "data", region), region, await readPlatforms(source, region));
    if (!records.length) throw new Error(`Empty snapshot: ${id}/${region}`);
    await access(join(source, "operational-info", region + ".js"));
    if (region !== "anglia") await access(join(source, "route-clearance", region + ".js"));
    snapshot.push(...records);
    if (editionsForRegion(region)[0].id === id) latest.push(...records);
  }
  await writeIndexes(`-${id}`, snapshot);
}
await writeIndexes("", latest);
