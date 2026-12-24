function searchTerms(query) {
  return query
    .trim()
    .toLowerCase()
    .replace(/(\d)(mph|mps|kmh)\b/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function matchesElr(entry, terms) {
  if (!entry.elr || terms.length !== 1) return false;
  return searchTerms(entry.elr).includes(terms[0]);
}

export function searchIndex(index, query) {
  const terms = searchTerms(query);
  const matches = textMatches(index, query);
  if (terms.length !== 1) return matches;
  const stations = [], elrs = [], rest = [];
  for (const entry of matches) {
    if (entry.matchedStation && !entry.matchedStation.routeOnly) stations.push(entry);
    else if (matchesElr(entry, terms)) elrs.push(entry);
    else rest.push(entry);
  }
  return stations.concat(elrs, rest);
}

function textMatches(index, query) {
  const code = /^(crs:\s*)?([a-z]{3})$/i.exec(query.trim());
  if (code) {
    const target = code[2].toUpperCase();
    const direct = [];
    const routes = [];
    const other = [];
    for (const entry of index) {
      const station = entry.crs?.find(item => item.code === target);
      if (station && !station.routeOnly) direct.push({ ...entry, matchedStation: station });
      else if (station && !code[1]) routes.push({ ...entry, matchedStation: station });
      else if (!code[1] && entry.searchText.includes(target.toLowerCase())) other.push(entry);
    }
    return direct.concat(routes, other);
  }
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
  const groups = { Location: [], ELR: [], Connection: [], "Route title": [], Other: [] };
  for (const entry of searchIndex(index, query)) {
    const { id, location, locations = [], stations = [], connections = [], title } = entry;
    if (matchesElr(entry, terms) && (!entry.matchedStation || entry.matchedStation.routeOnly)) {
      groups.ELR.push({ id, kind: "ELR" });
      continue;
    }
    if (entry.matchedStation) {
      const { name, code } = entry.matchedStation;
      const kind = entry.matchedStation.routeOnly ? "Route title" : "Location";
      groups[kind].push({ id, kind, detail: `${name} (${code})` });
      continue;
    }
    const place = [location, ...locations, ...stations].find(matches);
    const reference = !place && connections.find(matches);
    const kind = place ? "Location" : reference ? "Connection" : matches(title) ? "Route title" : "Other";
    const detail = place === location ? undefined : place || reference || undefined;
    groups[kind].push({ id, kind, detail });
  }
  return groups;
}
