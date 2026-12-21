import { cp, readdir } from "node:fs/promises";
import { join } from "node:path";
import { editionLabel, editionRoot, editionsForRegion } from "../src/editions.js";

const [id, region] = process.argv.slice(2);
editionLabel(id);
const previous = editionsForRegion(region)[0];
if (!previous || previous.id >= id) throw new Error("Supply a live region and a newer quarterly edition");
const source = join("src", editionRoot(previous.id));
const target = join("tmp", "edition-data", id);
const paths = [`data/${region}`, `assets/${region}`, `operational-info/${region}.js`];
for (const [folder, extension] of [["route-clearance", "js"], ["platforms", "json"]]) {
  const file = region + "." + extension;
  if ((await readdir(join(source, folder))).includes(file)) paths.push(join(folder, file));
}
for (const path of paths) {
  await cp(join(source, path), join(target, path), { recursive: true, force: false, errorOnExist: true });
}
console.log(`Prepared ${region} from ${previous.id} in ${target}. Review before publishing.`);
