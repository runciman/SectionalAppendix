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

test("station corrections are location matches in both editions", async () => {
  for (const edition of ["2026-09", "2026-12"]) {
    const index = JSON.parse(await readFile(`public/search-index-${edition}.json`, "utf8"));
    for (const [name, id] of [
      ["East Croydon", "ksw:SO500:009"],
      ["Bethnal Green", "anglia:EA1010:003"],
      ["Waltham Cross", "anglia:EA1160:007"],
      ["Whatstandwell", "lne:LN3246:002"],
      ["London Euston", "lnw-south:MD101:001"],
    ]) {
      assert.ok(groupedResults(index, name).Location.some(hit => hit.id === id), edition + " " + name);
    }
    const croydon = index.find(row => row.id === "ksw:SO500:009");
    assert.deepEqual(croydon.locations, ["East Croydon", "East Croydon Substation"]);
  }
});

test("CRS lookup ranks station diagrams ahead of route endpoints and unrelated text", async () => {
  for (const edition of ["2026-09", "2026-12"]) {
    const rows = JSON.parse(await readFile(`public/search-index-${edition}.json`, "utf8"));
    assert.deepEqual(groupedResults(rows, " eCr ").Location[0], {
      id: "ksw:SO500:009", kind: "Location", detail: "East Croydon (ECR)",
    });
    assert.equal(searchIndex(rows, "EUS")[0].id, "lnw-south:MD101:001");
    assert.equal(searchIndex(rows, "GLM")[0].lOR, "SO110");
    assert.equal(searchIndex(rows, "GIL")[0].lOR, "SW115");
    assert.equal(searchIndex(rows, "LST")[0].id, "anglia:EA1010:001");
    assert.ok(groupedResults(rows, "LST")["Route title"].some(hit => hit.id === "anglia:EA1010:011"));
    assert.ok(!searchIndex(rows, "crs:lst").some(row => row.id === "anglia:EA1010:011"));
  }
  const text = { searchText: "secret" };
  assert.deepEqual(searchIndex([text], "ecr"), [text]);
  assert.deepEqual(searchIndex([text], "crs:ECR"), []);
});

test("a whole ELR takes priority over a connection, including on multi-ELR pages", () => {
  const rows = [
    { id: "connection", searchText: "to abc", connections: ["To ABC"], elr: "ABC1" },
    { id: "line", searchText: "xyz abc", elr: "XYZ / ABC", connections: ["To ABC"] },
  ];
  assert.deepEqual(searchIndex(rows, "abc").map(row => row.id), ["line", "connection"]);
  assert.deepEqual(Object.values(groupedResults(rows, "AbC")).flat().map(hit => hit.kind), ["ELR", "Connection"]);
});
