# Sectional Appendix

A searchable React/Vite reference for indexed regional Sectional Appendix pages. Scotland is the first live region.

## Connect your AI with MCP

[![MCP supported](https://img.shields.io/badge/MCP-supported-167344)](https://sectionalappendix.com/mcp)

Use the [connection guide](https://sectionalappendix.com/mcp) to connect a compatible assistant to the public, read-only server. Choose **Streamable HTTP**, enter `https://mcp.sectionalappendix.com/mcp` and select **None** for authentication. No local installation or API key is required.

Try asking “Which diagram shows Balgray? Show me the source scan and compare the September and December 2026 editions.”

- Find records with `search_appendix` and `list_editions`.
- Inspect diagrams with `get_page`, `get_source_scan` and `get_connections`.
- Check indexed data with `get_platform_lengths`, `get_route_clearance` and `compare_editions`.

### Codex

Add this entry to [your Codex configuration](https://developers.openai.com/codex/mcp/) in `~/.codex/config.toml`.

```toml
[mcp_servers.sectional_appendix]
url = "https://mcp.sectionalappendix.com/mcp"
```

### VS Code

Merge this server into your [VS Code MCP configuration](https://code.visualstudio.com/docs/agent-customization/mcp-servers) in `.vscode/mcp.json`.

```json
{
  "servers": {
    "sectional_appendix": {
      "type": "http",
      "url": "https://mcp.sectionalappendix.com/mcp"
    }
  }
}
```

See the [MCP tool examples and local setup](mcp/README.md). OCR may contain errors or omissions. Verify information against the official Network Rail publication before operational use.

## Run locally

Install a current LTS release of [Node.js](https://nodejs.org/), then from the project directory run:

```bash
npm install
npm run dev
```

Vite will print the local address, normally `http://127.0.0.1:5173/`.

## Production build

Create an optimised production build with:

```bash
npm run build
```

Preview that build locally with:

```bash
npm run preview
```

## URLs

- `/` — search page
- `/scotland` — indexed Scotland LOR collections
- `/scotland/SC001` — all indexed sequences for an LOR
- `/scotland/SC001/001` — one sequence entry

When deploying to a static host, configure an SPA fallback so these paths serve `index.html`.

## Entry layout

Each indexed entry follows the same hierarchy as its public URL:

```text
src/data/scotland/SC031/021.js
src/assets/scotland/SC031/021.png
```

The first segment is the region, followed by LOR and sequence. New regions can
use the same pattern, for example `src/data/wales/WA001/001.js`.

## Batch-indexing workflow

Use the preparation script before adding a large run of PDF pages. It screens
instruction-heavy pages using the embedded text layer, then optionally renders,
OCRs and crops only the remaining candidates. It never publishes page records
automatically: every candidate remains subject to review.

```bash
python3 scripts/prepare_index_batch.py \
  "/path/to/Scotland Sectional Appendix June 2026.pdf" \
  --pages 331-450 \
  --prepare
```

Results are written to `tmp/batch-index/manifest.json`, with direct source
renders, OCR drafts and candidate crops alongside it. Review only entries whose
status is `candidate_map`; treat `visual_review_required` as ambiguous and
ignore `exclude_text_heavy` entries unless there is a reason to override the
filter.

The script requires Python packages `pypdf` and `Pillow`, plus `pdftoppm` and
Tesseract. The Codex workspace already provides these dependencies; on another
machine install them with your usual package manager, for example:

```bash
python3 -m pip install pypdf Pillow numpy
# macOS with Homebrew
brew install poppler tesseract
```

### Crop audit

To check that all published crops include the complete source-PDF table, run:

```bash
python3 scripts/audit_table_crops.py \
  "/path/to/Scotland Sectional Appendix June 2026.pdf" \
  --fix
```

The auditor compares each crop's dimensions with the table bounds detected in
the original PDF and replaces only mismatched crops.

## Quarterly editions

Use the publication month (`YYYY-03`, `YYYY-06`, `YYYY-09` or `YYYY-12`) independently
of each diagram's Last Updated date. September 2026 stays in the original
`src` directories. Later editions contain complete regional snapshots under
`src/edition-data/YYYY-MM/`, with the same relative paths for records, PNGs,
route clearance and operational information.

1. Run `node scripts/prepare-edition.mjs 2027-03 scotland` from the project root.
   This copies the region's latest publication into ignored
   `tmp/edition-data/2027-03/` and refuses to overwrite existing files.
2. Review the draft against the new PDF. Update page numbers, maps, clearance
   and instructions, and remove obsolete entries. Keep original relative imports.
   Run tools that assume a fixed `src` directory in a separate working copy
   with the draft as its source tree to protect the baseline.
3. Copy the reviewed region's data and assets directories and supplementary
   modules into the matching paths under `src/edition-data/2027-03/`.
   Add `"2027-03": ["scotland"],` to the registry in `src/editions.js`, adding
   other regions to that list as each is verified. Keep drafts outside `src`.
4. Run `node --test scripts/editions.test.mjs`, `npm run build` and
   `git diff --check`. Check both the current and historical routes locally.

Unqualified URLs use each region's newest publication. A URL such as
`/scotland/SC001/001?edition=2026-09` pins navigation and search to that
quarter. Only regions published for that quarter are included. Missing
entries never fall back to a different edition.

## Local OCR and quarterly map comparison

Use Python 3.10+ with Pillow, NumPy and pypdf, plus Poppler's
`pdftoppm` and Tesseract with English data on PATH. Run from the project
root. This workflow stages map drafts separately from the website and the
snapshot copier above. It never stages Git files, commits or deploys.

For a quarterly update, supply the last **reviewed** regional edition.
For an initial capture, omit `--previous`. Omit `--pages` to inventory
the entire physical PDF, including exclusions.

```sh
python3 scripts/process_edition.py --region scotland --edition 2027-03 \
  --previous 2026-12 --pdf "/path/to/Scotland Sectional Appendix March 2027.pdf" \
  --pages 168-192 --jobs 4
```

The command prints its workspace under `tmp/edition-review/`. It processes up
to 25 selected pages per queue and defaults to four local workers. Rerun the
same command to resume. The PDF hash, OCR and comparison code, tool versions
and edition pair identify the workspace. Keep the workspace until review is
complete. Changing the PDF or tools can create a fresh workspace. Never
transfer decisions from another PDF without reviewing the source again.

### Review a batch

1. Start with `queues/168-192.txt` or the corresponding JSON. Assign disjoint
   page ranges to reviewers. Give them the queue, workspace path and review
   rules. Have them save decisions locally and return only counts, uncertain
   pages and blockers. One parent process should run the CLI per workspace.
   `progress.json` tracks the current run and `reports/` retains batch summaries.
2. Under each physical page number, inspect `preview.png`, the full
   `page-*.png` render and `table.png` as applicable. Check `text.txt` for
   text-heavy exclusions. Use `--force-render --pages N` for an ambiguous
   text-heavy page. A failed table detection requires visual review. Resolve
   missed tables with the existing manual crop workflow before publication.
3. Read `source.json` for header confidence and reference context. Only open
   `words.json` when needed for individual OCR boxes and column assignments.
   Column boundaries and OCR are suggestions. Verify the full header,
   diagram, speeds, remarks, connections and crop margins against the PDF.
4. Copy `proposal.json` to `review.json` in that page's directory. The script
   refreshes proposals and preserves reviews. Retain the source identifier.
   Set `action` to `skip` or `uncertain` with a nonempty `reason`, or to
   `map` with corrected `fields`. Record a genuinely blank ELR in
   `blankElrReason`. Leave ambiguous dates for review. Set each flag in
   `checks` to true only after its visual check, including the second
   connection check. Resolve every OCR reference in `fields.connections`
   or explain a confirmed false positive in `dismissed`, keyed by e.g.
   `SC031/001`. Never rely on an empty candidate list as proof.
5. Rerun with `--generate`. Pending or uncertain pages block their batch.
   Each validated batch gets a separate draft project under `drafts/`
   containing route-aligned JS and PNG files, exclusions and validation logs.
   Follow the current `validatedDraft` path in the batch report. Older draft
   folders are historical. The script runs the crop audit with `--fix` and
   the batch validator. Inspect repaired crops and a sample of passing ones.
6. Review and install the approved maps, crops and exclusions into the
   matching quarterly snapshot using the publication procedure above.
   Reconcile all pages in a full run to detect duplicate routes and removals.
   Rerun the same command with `--generate --check-site` to check installed
   routes, physical pages and crop hashes, run the edition validator, build
   and check the diff. Verify the site in the browser and follow the normal
   parent-owned commit gate. Supplementary tables use their separate builders.

### Interpreting comparisons

Only matching PNG bytes or exact decoded RGB pixels at the original dimensions
allow a previous transcription to populate a proposal. Historical connections
remain separate in `prior-connections.json`. Review them against the new source.
All comparisons use the new edition's original crop for the draft.

For differing images, inspect `comparison.json`, the highlighted
`changes.png` and up to six `detail-*.png` pairs (previous on the left).
When registration is required, `raw-delta.png` retains the unthresholded
aligned differences. A low-contrast or alignment-only result may have no
highlighted detail. Inspect both originals. A header candidate, minor change
or low-contrast comparison can still contain an operational change. No
classification approves a page. Removed routes are reported only after a
complete reviewed inventory, or by comparing two existing snapshots.

```sh
python3 scripts/process_edition.py --region scotland --edition 2026-12 \
  --previous 2026-09 --benchmark
python3 -m unittest scripts.test_process_edition scripts.test_prepare_index_batch
```

The benchmark writes per-route results under the target region's workspace.
It measures image matches and review categories. Actual model token use
depends on the review material opened.
