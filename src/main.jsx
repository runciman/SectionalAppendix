import { RegionMap } from "./RegionMap";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import * as Swetrix from "swetrix";
import { editionsForPage, loadPage } from "./pages";
import { editions, editionsForRegion } from "./editions";
import { McpPage } from "./McpPage";
import "./styles.css";

Swetrix.init("A22q3Hfb1XCa", {
  apiURL: "https://stats.sectionalappendix.com/backend/v1/log",
});
Swetrix.trackViews();

const SearchIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 21-4.35-4.35m2.35-5.15a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z" /></svg>;
const selectedEdition = () => new URLSearchParams(window.location.search).get("edition");
const editionPath = (path) => selectedEdition() ? `${path}?edition=${encodeURIComponent(selectedEdition())}` : path;
const regionPath = (region) => editionPath(`/${region}`);
const lorPath = (region, lOR) => editionPath(`/${region}/${lOR}`);
const pagePath = ({ region, lOR, sequence }) => editionPath(`/${region}/${lOR}/${sequence}`);
const collectionKey = (region, lOR) => `${region}:${lOR}`;
const pageKey = (page) => `${collectionKey(page.region, page.lOR)}:${page.sequence}`;
const pageAnchor = (page) => `page-${page.region}-${page.lOR}-${page.sequence}`;
const connectionReference = /\b([A-Z]{2,4}\d{3,4})(?:\s*(?:\/|,?\s*(?:sequence|seq\.?)\s*)(\d{1,3}))?\b/gi;
const regionDefinitions = [
  ["scotland", "Scotland"], ["lnw-north", "London North Western (North)"],
  ["lne", "London North Eastern (NCS)"], ["western-wales", "Western & Wales"],
  ["lnw-south", "London North Western (South)"], ["anglia", "Anglia"], ["ksw", "Kent, Sussex & Wessex"],
].map(([id, name]) => ({ id, name }));
const regionNames = new Map(regionDefinitions.map(({ id, name }) => [id, name]));
const buildCommit = __BUILD_COMMIT__;
const dataVersion = buildCommit === "unknown" ? "" : `?v=${buildCommit}`;
const buildCommitUrl = buildCommit === "unknown" ? undefined : `https://github.com/runciman/SectionalAppendix/commit/${buildCommit}`;

function readRoute() {
  const [region, rawLOR, rawSequence, ...extra] = window.location.pathname.split("/").filter(Boolean);
  if (!region || extra.length) return { edition: selectedEdition() };
  const route = { region, lOR: rawLOR?.toUpperCase(), sequence: rawSequence?.padStart(3, "0"), edition: selectedEdition() };
  // Let old direct links open the last available diagram with its removal notice.
  if (!route.edition && route.sequence) {
    const options = editionsForPage(route);
    if (options[0]?.removed) route.edition = options.find(option => !option.removed)?.id;
  }
  return route;
}

function navigate(path) {
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0 });
}

function App({ route }) {
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState([]);
  const [response, setResponse] = useState(null);
  const [filter, setFilter] = useState("All");
  const [searchPage, setSearchPage] = useState(0);
  const [details, setDetails] = useState(new Map());
  const [loadError, setLoadError] = useState(false);
  const [searchReady, setSearchReady] = useState(false);
  const worker = useRef();
  const hasSearch = query.trim().length > 0;
  const suffix = route.edition ? `-${route.edition}` : "";
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}pages-manifest${suffix}.json${dataVersion}`, { signal: controller.signal })
      .then(response => response.json()).then(setPages)
      .catch(error => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [suffix]);
  useEffect(() => {
    const instance = worker.current = new Worker(new URL("./search-worker.js", import.meta.url), { type: "module" });
    instance.postMessage({ type: "initialise", url: `${import.meta.env.BASE_URL}search-index${suffix}.json${dataVersion}` });
    instance.onmessage = ({ data }) => {
      if (data.type === "ready") setSearchReady(true);
      if (data.type === "results") setResponse(data);
    };
    return () => instance.terminate();
  }, [suffix]);
  useEffect(() => {
    if (searchReady && query.trim()) worker.current?.postMessage({ type: "search", query });
  }, [query, searchReady]);
  const pageById = useMemo(() => new Map(pages.map((page) => [pageKey(page), page])), [pages]);
  const groups = response?.query === query ? response.groups : {};
  const all = Object.values(groups).flat();
  const matches = groups[filter] ?? all;
  const searchTotal = matches.length;
  const results = matches.slice(searchPage * 50, (searchPage + 1) * 50);
  const categories = Object.entries(groups).filter(([, hits]) => hits.length);
  function changeQuery(value) {
    setQuery(value);
    setFilter("All");
    setSearchPage(0);
  }
  const liveRegions = useMemo(() => new Set(pages.map((page) => page.region)), [pages]);
  const sequenceGroups = useMemo(() => pages.reduce((groups, page) => {
    const key = collectionKey(page.region, page.lOR);
    const pages = groups.get(key) || [];
    pages.push(page);
    pages.sort((left, right) => Number(left.sequence) - Number(right.sequence));
    groups.set(key, pages);
    return groups;
  }, new Map()), [pages]);
  const connectionTargets = pageById;
  const connectionLORs = useMemo(() => new Map(pages.map((page) => [page.lOR, page.region])), [pages]);

  const openSearchResult = (page) => {
    window.history.replaceState({ searchQuery: query, searchPage, filter }, "", window.location.href);
    changeQuery("");
    navigate(pagePath(page));
  };

  useEffect(() => {
    const onPopState = (event) => {
      setFilter(event.state?.filter ?? "All");
      setQuery(event.state?.searchQuery ?? "");
      setSearchPage(event.state?.searchPage ?? 0);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const routeIsLive = liveRegions.has(route.region);
  const routePages = route.lOR ? sequenceGroups.get(collectionKey(route.region, route.lOR)) : undefined;
  const selectedPage = routePages?.find((page) => page.sequence === route.sequence);
  useEffect(() => {
    let cancelled = false;
    const wanted = route.sequence ? (selectedPage ? [selectedPage] : []) : (routePages || []);
    setLoadError(false);
    Promise.all(wanted.filter(page => !details.has(pageKey(page))).map(async page => {
      const detail = await loadPage({ ...page, edition: route.edition });
      if (!detail) throw new Error("Missing diagram " + pageKey(page));
      return [pageKey(page), detail];
    })).then(loaded => {
      if (!cancelled && loaded.length) setDetails(current => new Map([...current, ...loaded]));
    }).catch(() => { if (!cancelled) setLoadError(true); });
    return () => { cancelled = true; };
  }, [route.region, route.lOR, route.sequence, route.edition, pages]);
  const loadingSequence = route.sequence && (!pages.length || (selectedPage && !details.has(pageKey(selectedPage))));
  const showLOR = routeIsLive && route.lOR && !route.sequence && routePages;
  const regionPages = routeIsLive ? pages.filter((page) => page.region === route.region) : [];
  const lorIndex = [...new Set(regionPages.map((page) => page.lOR))].map((lOR) => {
    const pages = sequenceGroups.get(collectionKey(route.region, lOR));
    return { lOR, pages, name: pages[0].title };
  }).sort((left, right) => left.lOR.localeCompare(right.lOR));

  return <main>
    <section className="hero"><div className="container">
      <p className="eyebrow">Great Britain Railway Network</p>
      <h1><a className="home-link" href={editionPath("/")} onClick={(event) => { event.preventDefault(); navigate(editionPath("/")); }}>Sectional Appendix</a></h1>
      <p className="intro">Searchable operational reference for indexed Sectional Appendix pages.</p>
      {(editions.length > 1 || route.edition) && (!route.sequence || hasSearch || (pages.length > 0 && !selectedPage)) && <label className="edition-selector">Edition <select value={route.edition || ""} onChange={event => {
        const url = new URL(window.location.href);
        if (event.target.value) url.searchParams.set("edition", event.target.value);
        else url.searchParams.delete("edition");
        window.location.assign(url);
      }}>
        <option value="">Latest by region</option>
        {(route.region ? editionsForRegion(route.region) : editions).map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>}
      <label className="search" htmlFor="appendix-search"><SearchIcon /><input id="appendix-search" aria-describedby="crs-tip" type="search" aria-label="Search the sectional appendix" value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="Search locations, CRS codes, routes, speeds…" autoComplete="off" />{query && <button type="button" onClick={() => changeQuery("")}>Clear</button>}</label>
      <p id="crs-tip">For station matches only, put <strong>crs:</strong> before the code. Try <strong>crs:ECR</strong> for East Croydon.</p>
    </div></section>

    {!routeIsLive && !hasSearch && <RegionMap regions={regionDefinitions} liveRegions={liveRegions} pathFor={regionPath} navigate={navigate} />}
    {routeIsLive && !route.lOR && !hasSearch && <section className="content container">
      <div className="region-heading"><p className="eyebrow">{regionNames.get(route.region) || route.region}</p><h2>Indexed LORs</h2><p>Browse the available line-of-route collections and their sequence entries.</p></div>
      <div className="lor-index">{lorIndex.map(({ lOR, pages, name }) => <a key={lOR} href={lorPath(route.region, lOR)} onClick={(event) => { event.preventDefault(); navigate(lorPath(route.region, lOR)); }}><span className="lor-code">{lOR}</span><strong>{name}</strong><small>{pages.length} indexed {pages.length === 1 ? "entry" : "entries"} <span aria-hidden="true">→</span></small></a>)}</div>
    </section>}
    {pages.length > 0 && route.lOR && (!routePages || (route.sequence && !selectedPage)) && !hasSearch &&
      <section className="content container">This entry is unavailable in this edition. <a href={regionPath(route.region)}>Browse this region</a></section>}
    {!hasSearch && loadError && <p role="alert" className="content container">Couldn’t load this page. <a href={window.location.href}>Try again</a></p>}
    {!hasSearch && !loadError && loadingSequence &&
      <div className="content container"><p className="seq-loading" role="status">Loading {route.lOR} SEQ {route.sequence}…</p></div>}
    {selectedPage && !hasSearch && details.get(pageKey(selectedPage)) && <section className="content container"><PageDetail page={details.get(pageKey(selectedPage))} sequences={routePages} connectionTargets={connectionTargets} connectionLORs={connectionLORs} /></section>}
    {showLOR && !hasSearch && <section className="content container">
      <div className="result-summary"><p>{route.lOR} sequence entries</p><span>{routePages.length} indexed {routePages.length === 1 ? "page" : "pages"}</span></div>
      <div className="lor-collection-layout"><aside className="sequence-sidebar"><p className="section-label">Sequence index</p><nav aria-label={`${route.lOR} sequence index`}>{routePages.map((page) => <a key={pageKey(page)} href={`#${pageAnchor(page)}`}><strong>SEQ {page.sequence}</strong><span>{page.location}</span></a>)}</nav></aside><div className="page-results">{routePages.map(page => details.get(pageKey(page)) && <PageDetail key={pageKey(page)} page={details.get(pageKey(page))} sequences={routePages} connectionTargets={connectionTargets} connectionLORs={connectionLORs} inCollection />)}</div></div>
    </section>}
    {hasSearch && <section className="content container" aria-live="polite">
      {response?.query !== query || !pages.length ? <p>Searching…</p> : <>
      <div className="result-summary"><p>{searchTotal} {searchTotal === 1 ? "page" : "pages"} found</p><span>{pages.length} indexed PDF pages</span></div>
      {categories.length > 1 && <div className="match-filters" role="group" aria-label="Filter by match type">
        {[["All", all], ...categories].map(([kind, hits]) =>
          <button key={kind} aria-pressed={kind === filter} onClick={() => { setFilter(kind); setSearchPage(0); }}>
            {kind} ({hits.length})
          </button>)}
      </div>}
      {results.length ? <><div className="search-results">{results.map(hit =>
        <SearchResult key={hit.id} page={pageById.get(hit.id)} hit={hit} open={openSearchResult} />
      )}</div>{searchTotal > 50 && <nav className="search-pagination" aria-label="Search result pages"><button type="button" disabled={searchPage === 0} onClick={() => setSearchPage((page) => page - 1)}>Previous</button><span>Showing {searchPage * 50 + 1}–{Math.min((searchPage + 1) * 50, searchTotal)} of {searchTotal}</span><button type="button" disabled={(searchPage + 1) * 50 >= searchTotal} onClick={() => setSearchPage((page) => page + 1)}>Next</button></nav>}</> : <EmptyState query={query} />}
      </>}
    </section>}
    <footer className="site-footer"><div className="container"><span>All data provided by <a href="https://www.networkrail.co.uk/industry-and-commercial/information-for-operators/national-electronic-sectional-appendix/" target="_blank" rel="noreferrer">Network Rail's Sectional Appendix</a>.</span><a href="/mcp">Connect your AI</a><span className="build-reference">Build {buildCommitUrl ? <a href={buildCommitUrl} target="_blank" rel="noreferrer"><code>{buildCommit.slice(0, 7)}</code></a> : <code>unknown</code>}</span></div></footer>
  </main>;
}

function SearchResult({ page, hit, open }) {
  if (!page) return null;
  const mileage = /[0-9]/.test(page.mileage) ? page.mileage : "";
  const facts = [page.elr && `ELR ${page.elr}`, mileage, page.pdfPage && `PDF p. ${page.pdfPage}`].filter(Boolean);
  return <a className="search-result" href={pagePath(page)} onClick={event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(page);
  }}>
    <div className="match-heading">
      <span>{regionNames.get(page.region)} · {page.lOR} · SEQ {page.sequence}</span>
      {hit.kind !== "Other" && <span className="match-kind">{hit.kind} match</span>}
    </div>
    <strong>{page.location || page.title}</strong>
    {hit.detail && <div className="match-detail">{hit.detail}</div>}
    {page.location && page.title !== page.location && <span>Route · {page.title}</span>}
    <small>{facts.join(" · ")}</small>
  </a>;
}

function PageEditions({ page }) {
  const { region, lOR, sequence, edition } = page;
  const available = editionsForPage(page);
  if (!available.length) return null;
  const latest = available[0].id;
  const current = available.some(item => item.id === edition) ? edition : "";
  return <label className="edition-selector page-editions">
    Edition
    <select
      aria-label={`Edition for ${lOR} sequence ${sequence}`}
      value={current}
      disabled={available.length === 1 && !!current}
      onChange={event => {
        const target = available.find(item => item.id === event.target.value);
        navigate(`/${target.path}?edition=${target.id}`);
      }}
    >
      {!current && <option value="" disabled>Choose an edition</option>}
      {available.map(({ id, label, removed }) =>
        <option key={id} value={id} disabled={removed}>
          {label}{removed ? " — Page removed" : id === latest ? " (latest)" : ""}
        </option>
      )}
    </select>
  </label>;
}

function PlatformLengths({ rows }) {
  const stations = new Map();
  for (const row of rows) {
    if (!stations.has(row.station)) stations.set(row.station, []);
    stations.get(row.station).push(row);
  }
  const hasMetres = rows.some(row => row.metres != null);
  const hasYards = rows.some(row => row.yards != null);
  return <section className="platform-lengths">
    <div className="operational-table-wrap">
      <table>
        <caption>Platform lengths</caption>
        <thead><tr>
          <th scope="col">Station</th><th scope="col">Platform</th>
          {hasMetres && <th scope="col">Metres</th>}
          {hasYards && <th scope="col">Yards</th>}
        </tr></thead>
        {Array.from(stations, ([station, platforms]) =>
          <tbody key={station}>
            {platforms.map(({ platform, metres, yards }, index) =>
              <tr key={platform}>
                {index === 0 && <th scope="rowgroup" rowSpan={platforms.length}>{station}</th>}
                <td>{platform}</td>
                {hasMetres && <td className="length-value">{metres ?? "—"}</td>}
                {hasYards && <td className="length-value">{yards ?? "—"}</td>}
              </tr>
            )}
          </tbody>
        )}
      </table>
    </div>
    <p>Transcribed from this diagram. Some lengths may be missing. Check the original above for restrictions and notes.</p>
  </section>;
}

function DiagramImage({ page }) {
  const [state, setState] = useState("loading");
  return <>
    {state === "loading" && <p className="seq-loading" role="status">Loading diagram for {page.lOR} SEQ {page.sequence}…</p>}
    {state === "error" && <p role="alert">Couldn’t load the diagram. <a href={page.imageSrc}>Open image</a></p>}
    <img src={page.imageSrc} alt={page.imageAlt} onLoad={() => setState("ready")} onError={() => setState("error")} />
  </>;
}

function SequenceNav({ page, sequences, inCollection }) {
  const active = useRef(null);
  useLayoutEffect(() => {
    const link = active.current;
    if (!link) return;
    const strip = link.parentElement;
    const centre = () => {
      strip.scrollLeft = link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2;
    };
    centre();
    const observer = new ResizeObserver(centre);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [page.sequence, sequences]);

  const href = target => inCollection ? `#${pageAnchor(target)}` : pagePath(target);
  function follow(event, target) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (target.sequence === page.sequence) return;
    if (!inCollection) return navigate(pagePath(target));
    document.getElementById(pageAnchor(target))?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState({}, "", lorPath(page.region, page.lOR) + href(target));
  }

  const index = sequences.findIndex(target => target.sequence === page.sequence);
  function arrow(target, label, symbol) {
    return target ? <a href={href(target)} aria-label={`${label} SEQ ${target.sequence}`}
      onClick={event => follow(event, target)}>{symbol}</a> : <span aria-hidden="true">{symbol}</span>;
  }
  return <nav className="sequence-nav" aria-label={`${page.lOR} sequence navigation`}>
    {arrow(sequences[index - 1], "Previous", "‹")}
    <div className="sequence-strip">
      {sequences.map(target => {
        const current = target.sequence === page.sequence;
        return <a key={target.sequence} ref={current ? active : null} href={href(target)}
          aria-current={current ? "page" : undefined} title={target.location}
          onClick={event => follow(event, target)}>SEQ {target.sequence}</a>;
      })}
    </div>
    {arrow(sequences[index + 1], "Next", "›")}
  </nav>;
}

function PageDetail({ page, sequences, connectionTargets, connectionLORs, inCollection = false }) {
  const issueTitle = `${page.lOR} SEQ ${page.sequence} — ${page.title}`;
  const issueHref = `https://github.com/runciman/SectionalAppendix/issues/new?title=${encodeURIComponent(issueTitle)}`;
  return <article className="page-detail" id={pageAnchor(page)}>
    <header className="page-header"><div><p className="page-label">PDF page {page.pdfPage} · Module {page.module}</p><h2><a className="page-title-link" href={pagePath(page)} onClick={(event) => { event.preventDefault(); navigate(pagePath(page)); }}>{page.title}</a></h2><p className="page-subtitle">{page.location} · {page.mileage}</p></div><a className="route-badge" href={lorPath(page.region, page.lOR)} onClick={(event) => { event.preventDefault(); navigate(lorPath(page.region, page.lOR)); }}><span>LOR</span><strong>{page.lOR}</strong></a></header>
    <PageEditions page={page} />
    <dl className="facts"><div><dt>Sequence</dt><dd>{page.sequence}</dd></div><div><dt>ELR</dt><dd>{page.elr}</dd></div><div><dt>Route</dt><dd>{page.route}</dd></div>{["scotland", "western-wales", "ksw", "lnw-north", "lnw-south", "lne"].includes(page.region) && <div><dt>Route availability</dt><dd>{page.routeAvailability.length ? page.routeAvailability.map((value) => `RA ${value}`).join(" / ") : "Not published"}</dd></div>}<div><dt>Last updated</dt><dd>{page.lastUpdated}</dd></div></dl>
    <a className="report-issue-link" href={issueHref} target="_blank" rel="noreferrer">Something wrong? Report it on GitHub <span aria-hidden="true">↗</span></a>
    <SequenceNav page={page} sequences={sequences} inCollection={inCollection} />
    <section className="schematic-section" aria-label={`PDF page ${page.pdfPage} image extract`}><div className="schematic-heading"><div><p className="section-label">Page {page.pdfPage} extract</p><h3>Location, mileage & running lines</h3></div><p>Direct image crop from the source PDF.</p></div><figure className="pdf-extract"><DiagramImage key={page.imageSrc} page={page} /><figcaption>Source: Network Rail Sectional Appendix, PDF page {page.pdfPage}.</figcaption></figure></section>
    {page.platforms?.length > 0 && <PlatformLengths rows={page.platforms} />}
    {page.connections?.length > 0 && (
      <section className="connections-section">
        <DetailList title="Connections" items={page.connections} connectionTargets={connectionTargets} connectionLORs={connectionLORs} region={page.region} />
      </section>
    )}
    {page.operationalInformation?.length > 0 && <OperationalInformation items={page.operationalInformation} />}
    {page.routeClearance?.length > 0 && <RouteClearance segments={page.routeClearance} region={page.region} />}
    <details className="textual-details"><summary><span><span className="section-label">Textual representation</span><strong>Operational details and page transcription</strong></span><span className="textual-details-toggle">Show</span></summary><div className="detail-grid">{page.locations && <DetailList title="Locations & mileages" items={page.locations} />}<DetailList title="Signalling & communications" items={page.signalling} /><DetailList title="Running lines & speed restrictions" items={page.speeds} /><section className="detail-card equipment"><h3>Equipment</h3><p>{page.equipment}</p></section></div><section className="transcription"><div><p className="section-label">Textual representation</p><h3>Page transcription</h3></div><p>{page.transcription}</p></section></details>
  </article>;
}

function OperationalInformation({ items }) {
  const categories = new Map();
  for (const item of items) {
    const category = categories.get(item.category) || [];
    category.push(item);
    categories.set(item.category, category);
  }
  return <details className="operational-information"><summary><span><span className="section-label">Operational information</span></span><span className="textual-details-toggle">Show</span></summary><div className="operational-information-body"><p className="operational-information-intro">LOR-specific supplementary information from the Sectional Appendix, including operational restrictions and local instructions.</p>{[...categories].map(([category, categoryItems]) => <section className="operational-category" key={category}><h3>{category}</h3>{categoryItems.map((item, index) => <details className="operational-entry" key={`${item.module}-${item.pdfPage}-${index}`}><summary><span><strong>{item.title}</strong><small>Module {item.module} · PDF page {item.pdfPage}</small></span><span aria-hidden="true">+</span></summary>{item.tables?.length ? item.tables.map((table, tableIndex) => <div className="operational-table-wrap" key={tableIndex}><table><thead><tr>{table.headers.map((header, headerIndex) => <th key={headerIndex} scope="col">{header}</th>)}</tr></thead><tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>) : <p>{item.text}</p>}</details>)}</section>)}</div></details>;
}

const clearanceMeanings = { Y: "Permitted", N: "Not cleared", E: "ECS/transit: self-powered", EH: "ECS/transit: dead hauled", H: "Hauled", B: "Restricted possession/emergency use", T: "Tilt permitted" };
const loadingGaugeMeanings = { unmarked: "No result shown", Y: "Valid", N: "Invalid", R: "Valid with restrictions", S: "Specific traffic only", "*": "W6A lower-gauge restrictions apply" };

function RouteClearance({ segments, region }) {
  const routes = new Map();
  for (const segment of segments) {
    if (segment.category === "Locomotive gauge") continue;
    const route = routes.get(segment.scope) || { scope: segment.scope, categories: new Map() };
    const category = route.categories.get(segment.category) || { name: segment.category, clearances: [], notes: [], routeAvailability: [] };
    category.clearances.push(...segment.clearances);
    if (segment.notes && !category.notes.includes(segment.notes)) category.notes.push(segment.notes);
    if (segment.routeAvailability) {
      const key = `${segment.routeAvailability}:${JSON.stringify(segment.routeAvailabilityRestrictions || [])}`;
      if (!category.routeAvailability.some((item) => item.key === key)) category.routeAvailability.push({ key, value: segment.routeAvailability, restrictions: segment.routeAvailabilityRestrictions || [] });
    }
    route.categories.set(segment.category, category);
    routes.set(segment.scope, route);
  }
  if (!routes.size) return null;
  const clearanceTitle = "Route clearance";
  return <details className="route-clearance"><summary><span><span className="section-label">{clearanceTitle}</span></span><span className="textual-details-toggle">Show</span></summary><div className="route-clearance-body"><p className="route-clearance-intro">Clearance data is taken from Route Clearance tables D1-D5. <b>N</b> means no published clearance; restriction codes retain their source Notes-column text.</p>{[...routes.values()].map((route) => <article className="clearance-segment" key={route.scope}><header><h3>{route.scope}</h3></header>{[...route.categories.values()].map((category) => <section className="clearance-category" key={category.name}><div className="clearance-category-heading"><h4>{category.name}</h4>{category.routeAvailability.map((availability) => <div className="route-availability" key={availability.key}><span>Route availability</span><strong>RA {availability.value}</strong>{availability.restrictions.map(({ code, note }) => <em key={code}>{code}{note ? `: ${note}` : ""}</em>)}</div>)}</div><ul className="clearance-statuses">{category.clearances.map((clearance, index) => { const hasDisplayedNote = clearance.restrictions.some((code) => clearance.restrictionNotes[code]) || (clearance.restrictions.length > 0 && category.notes.length > 0); const meaning = category.name === "Loading gauge" && clearance.raw.includes("*") ? "Valid; W6A lower-gauge restrictions apply" : category.name === "Loading gauge" ? loadingGaugeMeanings[clearance.status] || loadingGaugeMeanings[clearance.status[0]] : clearanceMeanings[clearance.status]; return <li key={`${clearance.type}-${index}`} className={`clearance-status clearance-${clearance.status.toLowerCase().replace(/[^a-z0-9]/g, "")}`}><span className="clearance-type">{category.name === "Locomotives" ? `Class ${clearance.type}` : category.name === "Loading gauge" ? `Loading gauge ${clearance.type}` : clearance.type}</span><strong>{clearance.raw}</strong>{clearance.status !== "RA" && !hasDisplayedNote && <span>{meaning || "Restricted"}</span>}{clearance.restrictions.map((code) => <em key={code}>{code}{clearance.restrictionNotes[code] ? `: ${clearance.restrictionNotes[code]}` : ""}</em>)}</li>; })}</ul>{category.notes.map((note) => <p className="clearance-notes" key={note}><b>Notes:</b> {note}</p>)}</section>)}</article>)}</div></details>;
}

function DetailList({ title, items = [], connectionTargets, connectionLORs, region }) {
  return <section className="detail-card"><h3>{title}</h3><ul>{items.map((item) => <li key={item}>{title === "Connections" ? <ConnectionText text={item} targets={connectionTargets} lORs={connectionLORs} region={region} /> : item}</li>)}</ul></section>;
}

function ConnectionText({ text, targets, lORs, region }) {
  const fragments = [];
  let end = 0;
  connectionReference.lastIndex = 0;
  for (const match of text.matchAll(connectionReference)) {
    const [reference, lOR, rawSequence] = match;
    const targetRegion = lORs.get(lOR) || region;
    const target = rawSequence && targets.get(`${collectionKey(targetRegion, lOR)}:${rawSequence.padStart(3, "0")}`);
    const href = target ? pagePath(target) : !rawSequence && lORs.has(lOR) ? lorPath(targetRegion, lOR) : undefined;
    fragments.push(text.slice(end, match.index));
    fragments.push(href ? <a key={`${match.index}-${reference}`} className="connection-link" href={href} onClick={(event) => { event.preventDefault(); navigate(href); }}>{reference}</a> : reference);
    end = match.index + reference.length;
  }
  fragments.push(text.slice(end));
  return fragments;
}

function EmptyState({ query }) {
  return <div className="empty-state"><p className="page-label">No match</p><h2>No indexed page contains “{query}”.</h2><p>Try a location, route code, signalling term, or speed.</p></div>;
}

function EditionApp() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const update = () => setRoute(readRoute());
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  if (route.region === "mcp" && !route.lOR) return <McpPage />;
  const available = route.region ? editionsForRegion(route.region) : editions;
  if (route.edition && !available.some(item => item.id === route.edition)) {
    return <main className="container">
      <p>Edition unavailable. <a href={window.location.pathname}>Browse latest editions</a></p>
      {route.sequence && <PageEditions page={route} />}
    </main>;
  }
  return <App key={route.edition || "latest"} route={route} />;
}

createRoot(document.getElementById("root")).render(<EditionApp />);
