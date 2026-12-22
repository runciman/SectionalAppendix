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
