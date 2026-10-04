#!/usr/bin/env python3
"""Inventory non-map PDF pages that explicitly mention indexed regional LORs."""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from pypdf import PdfReader


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("region")
    parser.add_argument("pdf")
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    lORs = sorted(path.name for path in Path("src/data", args.region).iterdir() if path.is_dir())
    pattern = re.compile(r"(?<![A-Z0-9])(" + "|".join(sorted(lORs, key=len, reverse=True)) + r")(?![A-Z0-9])")
    indexed = set()
    for record in Path("src/data", args.region).glob("*/*.js"):
        match = re.search(r"pdfPage:\s*(\d+)", record.read_text())
        if match:
            indexed.add(int(match.group(1)))
    pages = []
    reader = PdfReader(args.pdf)
    for physical_page, source in enumerate(reader.pages, 1):
        text = source.extract_text(extraction_mode="layout") or ""
        lOR_matches = sorted(set(pattern.findall(text)))
        if lOR_matches and physical_page not in indexed:
            pages.append({"pdfPage": physical_page, "lORs": lOR_matches, "text": text})
    Path(args.output).write_text(json.dumps({"region": args.region, "pdfPages": len(reader.pages), "indexedPages": len(indexed), "candidates": pages}, ensure_ascii=False))
    print(f"{args.region}: {len(pages)} candidate pages")


if __name__ == "__main__":
    main()
