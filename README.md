# Sectional Appendix

A searchable React/Vite reference for indexed regional Sectional Appendix pages. Scotland is the first live region.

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
python3 -m pip install pypdf Pillow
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
