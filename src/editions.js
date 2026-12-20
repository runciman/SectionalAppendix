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
export const editionRoot = id => id === baselineEdition ? "." : `./edition-data/${id}`;
