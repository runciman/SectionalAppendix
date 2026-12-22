import { useEffect, useState } from "react";

const endpoint = "https://mcp.sectionalappendix.com/mcp";
const tools = [
  ["search_appendix", "Find diagrams by station, junction, route code or keyword."],
  ["get_page", "Read a diagram’s transcription, locations and mileages."],
  ["get_source_scan", "View the original diagram as a PNG."],
  ["get_platform_lengths", "Look up recorded platform lengths for a diagram."],
  ["get_connections", "Find references to adjoining diagrams."],
  ["get_route_clearance", "Check published clearance data for the relevant route spans."],
  ["list_editions", "See which quarterly editions cover each region."],
  ["compare_editions", "Compare a diagram’s indexed data across two editions."],
];

function ServerStatus() {
  const [status, setStatus] = useState("Checking server…");
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetch(endpoint + "?status=1", { signal: controller.signal })
      .then(response => response.ok && response.json())
      .then(data => setStatus(data.status === "ok" ? "Server online" : "Status unavailable"))
      .catch(() => setStatus("Status unavailable"))
      .finally(() => clearTimeout(timeout));
    return () => controller.abort();
  }, []);
  return <span role="status" className="mcp-status" data-online={status === "Server online"}>{status}</span>;
}

export function McpPage() {
  const [label, setLabel] = useState("Copy endpoint");
  useEffect(() => { document.title = "Connect your AI · Sectional Appendix"; }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(endpoint);
      setLabel("Copied");
    } catch {
      setLabel("Select and copy the URL manually");
    }
  }
  return <main className="mcp container">
    <a href="/">← Sectional Appendix</a>
    <h1>Connect your AI</h1>
    <p>Ask your AI assistant about Britain’s railways. The Model Context Protocol (MCP) lets it search the Sectional Appendix, compare editions and bring back the original diagram.</p>
    <section className="mcp-box">
      <div className="mcp-row"><h2>Server URL</h2><ServerStatus /></div>
      <div className="mcp-row"><code>{endpoint}</code><button onClick={copy} aria-live="polite">{label}</button></div>
      <div>Streamable HTTP · Free · Read-only · No account or API key required</div>
    </section>
    <h2>Set up your assistant</h2>
    <p>Add a remote MCP server named <strong>Sectional Appendix</strong>. Paste the URL above, choose <strong>Streamable HTTP</strong> and set authentication to <strong>None</strong>. Enable the server’s tools when prompted.</p>
    <details><summary>Codex</summary><p>Add this entry to <code>~/.codex/config.toml</code> and restart Codex.</p>
      <pre>{`[mcp_servers.sectional_appendix]
url = "${endpoint}"`}</pre></details>
    <details><summary>VS Code</summary><p>Open or create <code>.vscode/mcp.json</code> in your workspace. Merge the entry into <code>servers</code> and start the server.</p>
      <pre>{JSON.stringify({ servers: { sectional_appendix: { type: "http", url: endpoint } } }, null, 2)}</pre></details>
    <h2>Try asking</h2>
    <ul>
      <li>Which diagram shows Balgray? Show me the original scan.</li>
      <li>How long are the platforms at Newbridge on GW770?</li>
      <li>What changed on SC053 SEQ 001 between September and December 2026?</li>
    </ul>
    <aside><strong>Check the source.</strong> OCR can misread or miss information. Verify any operational information against the <a href="https://www.networkrail.co.uk/industry-and-commercial/information-for-operators/national-electronic-sectional-appendix/">official Network Rail publication</a>.</aside>
    <h2>Available tools</h2>
    <dl>{tools.map(([name, description]) => <div key={name}><dt><code>{name}</code></dt><dd>{description}</dd></div>)}</dl>
  </main>;
}
