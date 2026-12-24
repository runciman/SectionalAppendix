import { readFileSync } from "node:fs";

const names = JSON.parse(readFileSync(new URL("./station-codes.json", import.meta.url), "utf8"));
const key = value => value.toLowerCase().normalize("NFKD").replaceAll("&", "and").replace(/[^a-z0-9]/g, "");
const byName = new Map();
for (const [code, name] of Object.entries(names)) {
  const short = name.replace(/ *\([^)]*\)/g, "").replace(/^London (?!Bridge|Fields|Road)/, "");
  for (const label of [name, short]) {
    const k = key(label);
    if (!byName.has(k)) byName.set(k, new Set());
    byName.get(k).add(code);
  }
}

// Resolve unqualified labels only on known lines. Full CSV names take precedence.
const lines = {
  CHC:"SC123", CHX:"SO130", WAT:"SW100", WLO:"NW8001", HWW:"MD130", HOZ:"SC059",
  ADC:"NW5009", ADL:"NW6001", BTY:"SW120", BYK:"LN766 LN836", BMY:"SW125", BLE:"LN852",
  BMP:"LN682", BRP:"EA1430", ELD:"SO500", EWD:"MD425", GMG:"GW874", GTH:"GW910",
  GIL:"SW115", GLM:"SO110", HOP:"NW9001 LN808", HPE:"NW3007", LRB:"SO620", LRD:"SW200",
  MST:"GW874", MLB:"MD140", MBK:"SW105", MTN:"SW105", MRT:"NW8011", NWE:"EA1161",
  NWP:"GW784 GW900", QPK:"SC051", QPW:"MD101 MD102", RNM:"EA1390", RAI:"SO110",
  RHM:"SO660", REE:"EA1470", SMT:"EA1210", SMG:"SW210", SNN:"NW6009", SWN:"LN804 LN826",
  WHT:"GW828", WCH:"SW115", WTC:"GW735", AFK:"SO130 SO220 SO600", AFS:"SW210",
};
byName.set("ashford", new Set(["AFK", "AFS"]));
// Alternative wording used in the indexed diagrams.
for (const [label, code] of Object.entries({
  stpancras: "STP", actonbridgecheshire: "ACB", alloatown: "ALO", bentleysouthyorks: "BYK",
  carkandcartmel: "CAK", hartfordcheshire: "HTF", liverpooljamesstreet: "LVJ",
  millbrookhampshire: "MBK", penrithnorthlakes: "PNR", northfleet: "NFL", swanscombe: "SWM",
})) byName.set(label, new Set([code]));

export function stationCodes({ location, lOR, title }, { locations, stations }) {
  const found = new Map();
  // Some older records repeat both route endpoints on every diagram.
  const endpoints = location === title && / to /i.test(title) ? title.split(/ to /i).map(key) : [];
  const local = endpoints.length ? locations.filter(value => !endpoints.includes(key(value))) : [location, ...locations];
  for (const field of [...stations, ...local, ...endpoints]) {
    const routeOnly = endpoints.includes(field) && !stations.includes(field);
    for (const part of (field || "").split(/ to |[;,/–—]/i)) {
      const label = key(part).replace(/(?:\d+m\d+(?:ch|c)?|\d+km)$/, "").replace(/(?:station|stn|tep)$/, "");
      const codes = byName.get(label);
      if (!codes) continue;
      for (const code of codes) {
        if (!found.has(code) && (codes.size === 1 || lines[code]?.split(" ").includes(lOR))) {
          found.set(code, routeOnly ? { code, name: names[code], routeOnly } : { code, name: names[code] });
        }
      }
    }
  }
  return [...found.values()];
}
