// Publication dates are independent of a diagram's Last Updated field.
export const baselineEdition = "2026-09";
const months = { "03": "March", "06": "June", "09": "September", "12": "December" };

export function editionLabel(id) {
  const match = /^(\d{4})-(03|06|09|12)$/.exec(id);
  if (!match) throw new Error(`Invalid quarterly edition: ${id}`);
  return `${months[match[2]]} ${match[1]}`;
}

export function publicationList(registry) {
  return Object.entries(registry).sort(([a], [b]) => b.localeCompare(a)).map(([id, regions]) => {
    if (!regions.length || new Set(regions).size !== regions.length ||
        regions.some(region => !/^[a-z]+(?:-[a-z]+)*$/.test(region))) {
      throw new Error(`Invalid regions for ${id}`);
    }
    return { id, label: editionLabel(id), regions };
  });
}

// Register only reviewed regional snapshots. Newest publication wins per region.
export const editions = publicationList({
  "2026-12": ["scotland", "western-wales", "ksw", "lnw-north", "lnw-south", "lne", "anglia"],
  [baselineEdition]: ["scotland", "western-wales", "ksw", "lnw-north", "lnw-south", "lne", "anglia"],
});
export const editionsForRegion = (region) => editions.filter(edition => edition.regions.includes(region));

// The September index used different identifiers for these same diagrams.
// Translate in both directions since NW6005/004 refers to two distinct pages.
const correctedKeys = new Map([
  ["lne/LN706/002", "lne/LN708/001"],
  ["lnw-north/NW6003/009", "lnw-north/NW6004/001"],
  ["lnw-north/NW6005/004", "lnw-north/NW6005/002"],
  ["lnw-north/NW6005/005", "lnw-north/NW6005/003"],
  ["lnw-north/NW6005/006", "lnw-north/NW6005/004"],
]);
const historicalKeys = new Map([...correctedKeys].map(([old, current]) => [current, old]));

export function editionPagePath(path, from, to) {
  if (from === to) return path;
  if (from === baselineEdition) return correctedKeys.get(path) ?? path.replace("lne/LN320/", "lne/LN3201/");
  if (to === baselineEdition) return historicalKeys.get(path) ?? path.replace("lne/LN3201/", "lne/LN320/");
  return path;
}

export function pageEditionOptions(path, region, hasPage) {
  const options = [];
  for (const edition of editions.slice().reverse()) {
    const published = edition.regions.includes(region);
    if (published && hasPage(edition.id)) {
      options.push(edition);
    } else if (options.length && published) {
      options.push({ ...edition, removed: true });
    }
  }
  return options.reverse();
}
export const editionRoot = id => id === baselineEdition ? "." : `./edition-data/${id}`;
