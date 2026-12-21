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
  "2026-12": ["scotland"],
  [baselineEdition]: ["scotland", "western-wales", "ksw", "lnw-north", "lnw-south", "lne", "anglia"],
});
export const editionsForRegion = (region) => editions.filter(edition => edition.regions.includes(region));

// Reviewed omissions can be known before the whole regional edition goes live.
// LN850 is missing from December's maps despite its contents entry (PDF p754).
const removedPages = {
  "2026-12": new Set(["lne/LN850/001"]),
};

export function pageEditionOptions(path, region, hasPage) {
  const options = [];
  for (const edition of editions.slice().reverse()) {
    const published = edition.regions.includes(region);
    if (published && hasPage(edition.id)) {
      options.push(edition);
    } else if (options.length && (published || removedPages[edition.id]?.has(path))) {
      options.push({ ...edition, removed: true });
    }
  }
  return options.reverse();
}
export const editionRoot = id => id === baselineEdition ? "." : `./edition-data/${id}`;
