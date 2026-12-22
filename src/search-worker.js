import { searchIndex } from "./search.js";
let index = [];
const pageSize = 50;
self.onmessage = async ({ data }) => {
  if (data.type === "initialise") { index = await fetch(data.url).then((response) => response.json()); self.postMessage({ type: "ready" }); return; }
  if (data.type !== "search") return;
  const matches = searchIndex(index, data.query);
  const page = Math.max(0, Number(data.page) || 0);
  const ids = matches.slice(page * pageSize, (page + 1) * pageSize).map((entry) => entry.id);
  self.postMessage({ type: "results", requestId: data.requestId, ids, total: matches.length, page });
};
