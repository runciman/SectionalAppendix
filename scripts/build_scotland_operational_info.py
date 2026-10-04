#!/usr/bin/env python3
"""Build LOR-specific supplementary operational information for Scotland.

The map entries remain the primary source representation.  This builder keeps
verbatim-derived text from the LOR-specific SC1 operational tables and the
SC2-SC15 local-instruction pages, with the physical source page on every item.
"""

from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

from pypdf import PdfReader


LOCAL_RANGES = [
    ("SC2", 230, 250), ("SC3", 307, 318), ("SC4", 388, 413),
    ("SC5", 440, 441), ("SC6", 489, 510), ("SC7", 544, 547),
    ("SC8", 591, 595), ("SC9", 648, 657), ("SC10", 709, 731),
    ("SC11", 792, 808), ("SC12", 841, 844), ("SC13", 881, 885),
    ("SC14", 918, 922), ("SC15", 980, 992),
]


def compact(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def source_pages():
    for page in range(24, 117):
        yield "SC1", page, "Operational reference"
    for module, start, end in LOCAL_RANGES:
        for page in range(start, end + 1):
            yield module, page, "Local instructions"


def title_for(chunk: str, lor: str, category: str) -> str:
    lines = [compact(line) for line in chunk.splitlines() if compact(line)]
    for line in lines:
        # The first line normally repeats the LOR's route description.  The
        # following source line is the useful local heading (for example,
        # Dundee, Haymarket South Tunnel, or a restriction type).
        if re.search(rf"(?<![A-Z0-9]){lor}(?![A-Z0-9])", line, re.I):
            continue
        candidate = re.sub(rf"^{lor}\s*(?:[-–]\s*)?", "", line, flags=re.I)
        candidate = re.sub(r"^Scotland Route Sectional Appendix Module SC\d+\s*", "", candidate, flags=re.I)
        if candidate and candidate.lower() not in {"official", category.lower()}:
            return candidate[:120]
    return category


def clean_chunk(chunk: str) -> str:
    lines = []
    for line in chunk.splitlines():
        value = compact(line)
        if not value or value == "OFFICIAL":
            continue
        if re.fullmatch(r"(?:October|April) \d{4}\s+\d+", value):
            continue
        value = re.sub(r"^Scotland Route Sectional Appendix Module SC\d+\s*", "", value, flags=re.I)
        if value:
            lines.append(value)
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf")
    parser.add_argument("--output", default="src/operational-info/scotland.js")
    args = parser.parse_args()
    lORs = sorted(path.name for path in Path("src/data/scotland").iterdir() if path.is_dir())
    pattern = re.compile(r"(?<![A-Z0-9])(" + "|".join(sorted(lORs, key=len, reverse=True)) + r")(?![A-Z0-9])")
    reader = PdfReader(args.pdf)
    records = defaultdict(list)
    seen = set()
    for module, physical_page, category in source_pages():
        text = reader.pages[physical_page - 1].extract_text(extraction_mode="layout") or ""
        matches = list(pattern.finditer(text))
        for index, match in enumerate(matches):
            lOR = match.group(1)
            chunk = clean_chunk(text[match.start():matches[index + 1].start() if index + 1 < len(matches) else len(text)])
            if len(chunk) < 20:
                continue
            key = (lOR, category, module, physical_page, chunk)
            if key in seen:
                continue
            seen.add(key)
            records[lOR].append({
                "category": category,
                "module": module,
                "pdfPage": physical_page,
                "title": title_for(chunk, lOR, category),
                "text": chunk,
            })
    for items in records.values():
        items.sort(key=lambda item: (item["category"], item["pdfPage"], item["title"]))
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("// Generated from the Scotland Sectional Appendix source PDF.\nexport default " + json.dumps(dict(sorted(records.items())), ensure_ascii=False, indent=2) + ";\n")
    print(f"wrote {output}: {sum(map(len, records.values()))} items for {len(records)} LORs")


if __name__ == "__main__":
    main()
