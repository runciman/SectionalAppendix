import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { groupedResults, searchIndex } from "../src/search.js";

test("Station results distinguish location, connection and route without losing hits", async () => {
  const index = JSON.parse(await readFile("public/search-index-2026-12.json", "utf8"));
  const groups = groupedResults(index, "Euston");
  assert.deepEqual(groups.Location.map(hit => hit.id), ["lnw-south:MD101:001", "lnw-south:MD101:002"]);
  assert.match(groups.Connection.find(hit => hit.id === "lnw-south:MD710:002").detail, /London Euston/);
  assert.ok(groups["Route title"].some(hit => hit.id === "lnw-south:MD101:003"));
  assert.deepEqual(Object.values(groups).flat().map(hit => hit.id).sort(), searchIndex(index, "Euston").map(hit => hit.id).sort());
  assert.equal(groupedResults(index, "balgray").Location[0].detail, "Balgray 106m51ch");
});
