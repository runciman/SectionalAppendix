# Sectional Appendix MCP server

The server reads the same regional records, source PNGs and search indexes as the website. OCR can omit or misread information. Check the official Network Rail publication before any operational use.

## Setup

Use Node.js 22.12+ and run these commands from the repository root.

```sh
npm ci
npm run build:mcp
node --test mcp/server.test.mjs
```

Run npm run build:mcp and restart after each data update. This generates the search indexes and resolves page records in tmp/mcp-pages so the serving process only reads individual JSON files. Keep the full checkout available. The static website deployment only publishes dist/ and does not start this server.

## Connect a client

For stdio, let the client launch Node directly. Adjust the absolute path for your checkout. Use an absolute Node executable path too if your client cannot find Node.

```json
{
  "mcpServers": {
    "sectional-appendix": {
      "command": "node",
      "args": ["/Users/scotty/Developer/SectionalAppendix/mcp/server.mjs"]
    }
  }
}
```

For Streamable HTTP, run `npm run mcp:http` and connect a local MCP client to `http://127.0.0.1:8787/mcp`. Set PORT to change the port. This stateless endpoint binds only to loopback and has no authentication. Keep this development listener private. Connect anonymously at `https://mcp.sectionalappendix.com/mcp`. For production hosting see the [Ubuntu deployment guide](../deploy/README.md).

## Example session

1. Call `list_editions` for region slugs and available quarters.
2. Call `search_appendix` with `{"query":"Balgray","edition":"2026-12"}`. Optional filters include region, offset and limit (1–50). Omitting edition selects the latest publication per region.
3. Pass `{"region":"scotland","lOR":"SC053","sequence":"001","edition":"2026-12"}` to `get_page`, `get_connections`, `get_platform_lengths`, `get_route_clearance` or `get_source_scan`. The scan tool returns PNG image content. Empty arrays mean no data was captured. Page results include a physical PDF page number and an edition-specific website link.
4. Call `compare_editions` with `{"region":"scotland","lOR":"SC053","sequence":"001","from":"2026-09","to":"2026-12"}`. Supply the starting edition's identifiers. The tool follows known renumberings and compares indexed fields, including clearance and platforms. Differences can reflect transcription corrections. It excludes page numbering, image pixels and supplementary operational instructions.
