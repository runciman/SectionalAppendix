function searchTerms(query) {
  return query
    .trim()
    .toLowerCase()
    .replace(/(\d)(mph|mps|kmh)\b/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function searchIndex(index, query) {
  const terms = searchTerms(query);
  if (!terms.length) { return []; }
  const phrase = terms.join(" ");
  const phraseMatches = terms.length > 1 ? index.filter((entry) => entry.searchText.includes(phrase)) : [];
  return phraseMatches.length ? phraseMatches : index.filter((entry) => terms.every((term) => entry.searchText.includes(term)));
}

// Group before pagination so a direct station hit never hides behind route titles.
export function groupedResults(index, query) {
  const terms = searchTerms(query);
  const matches = value => {
    const text = searchTerms(value || "").join(" ");
    return terms.every(term => text.includes(term));
  };
  const groups = { Location: [], Connection: [], "Route title": [], Other: [] };
  for (const entry of searchIndex(index, query)) {
    const { id, location, locations = [], stations = [], connections = [], title } = entry;
    const place = [location, ...locations, ...stations].find(matches);
    const reference = !place && connections.find(matches);
    const kind = place ? "Location" : reference ? "Connection" : matches(title) ? "Route title" : "Other";
    const detail = place === location ? undefined : place || reference || undefined;
    groups[kind].push({ id, kind, detail });
  }
  return groups;
}
