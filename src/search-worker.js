import { groupedResults } from "./search.js";

let index = [];
self.onmessage = async ({ data }) => {
  if (data.type === "initialise") {
    index = await fetch(data.url).then(response => response.json());
    self.postMessage({ type: "ready" });
  } else if (data.type === "search") {
    self.postMessage({ type: "results", query: data.query, groups: groupedResults(index, data.query) });
  }
};
