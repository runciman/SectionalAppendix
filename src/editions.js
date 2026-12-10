// Edition identifiers are publication dates (YYYY-MM), not map update dates.
// Keep this registry ordered newest first. A region becomes available in an
// edition only after all of its source data has been reviewed and published.
export const editions = [{ id: "2026-09", label: "September 2026", regions: ["scotland", "western-wales", "ksw", "lnw-north", "lnw-south", "lne", "anglia"] }];
export const editionsForRegion = (region) => editions.filter((edition) => edition.regions.includes(region));
export const baselineEdition = "2026-09";
