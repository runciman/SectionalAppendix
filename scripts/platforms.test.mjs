import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { createServer } from "vite";
import { editions, editionRoot } from "../src/editions.js";

const json = async path => JSON.parse(await readFile(path, "utf8"));

test("platform rows belong to a published map and its edition's search index", async () => {
  for (const { id, regions } of editions) {
    const directory = `src/${editionRoot(id)}/platforms`;
    const files = await readdir(directory).catch(error => {
      if (error.code === "ENOENT") return [];
      throw error;
    });
    const index = new Map((await json(`public/search-index-${id}.json`)).map(row => [row.id, row.searchText]));
    for (const file of files) {
      const region = file.replace(/\.json$/, "");
      assert.ok(regions.includes(region));
      for (const [key, rows] of Object.entries(await json(directory + "/" + file))) {
        const text = index.get(region + ":" + key.replace("/", ":"));
        assert.ok(text && rows.length, key);
        const seen = new Set();
        for (const { station, platform, metres, yards } of rows) {
          const label = station + " " + platform;
          assert.ok(station.trim() && platform.trim() && !seen.has(label), key + " " + label);
          seen.add(label);
          if (metres == null) {
            assert.equal(station, "Ashley Down");
            assert.equal(yards, 137);
            assert.match(platform, /126 printed without unit/);
          } else assert.ok(Number.isFinite(metres) && metres > 0 && text.includes((metres + "m").replace(".", " ")), key);
          if (yards != null) {
            assert.ok(Number.isFinite(yards) && yards > 0);
            assert.ok(text.includes((yards + "yd").replace(".", " ")), key);
          }
        }
      }
    }
  }
});

test("map loads retain platform directions, printed units and edition boundaries", async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
  t.after(() => server.close());
  const { loadPage } = await server.ssrLoadModule("/src/pages.js");
  const page = await loadPage({ region: "western-wales", lOR: "GW770", sequence: "001" });
  assert.equal(page.platforms.length, 6);
  assert.deepEqual(page.platforms.filter(row => row.station === "Newbridge"), [
    { station: "Newbridge", platform: "Down Platform", metres: 171, yards: 187 },
    { station: "Newbridge", platform: "Up Platform", metres: 150, yards: 164 },
  ]);
  for (const edition of ["2026-09", "2026-12"]) {
    const reston = await loadPage({ region: "scotland", lOR: "SC147", sequence: "002", edition });
    assert.deepEqual(reston.platforms, [{ station: "Reston", platform: "Platforms", metres: 270 }]);
    const empty = await loadPage({ region: "scotland", lOR: "SC001", sequence: "001", edition });
    assert.deepEqual(empty.platforms, []);
  }
});

test("named, repeated and wrapped platform lengths survive in both editions", async () => {
  for (const id of ["2026-09", "2026-12"]) {
    const directory = `src/${editionRoot(id)}/platforms`;
    const anglia = await json(directory + "/anglia.json");
    assert.deepEqual(anglia["EA1160/005"].find(row => row.platform === "Lea Valley Reversible"),
      { station: "Tottenham Hale", platform: "Lea Valley Reversible", metres: 180, yards: 197 });
    assert.deepEqual(anglia["EA1160/006"].filter(row => row.station === "Meridian Water")
      .map(row => [row.platform, row.metres]), [["Up Platform", 160], ["Down Platform", 160], ["Lea Valley Reversible", 160]]);
    const north = await json(directory + "/lnw-north.json");
    assert.deepEqual(north["NW5021/003"].map(row => row.metres), [224, 121, 224, 249]);
    const index = await json(`public/search-index-${id}.json`);
    assert.match(index.find(row => row.id === "anglia:EA1160:005").searchText, /lea valley reversible platform length 180m/);
  }
});
