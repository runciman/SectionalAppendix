#!/usr/bin/env python3
"""Validate that an appendix PDF batch is fully accounted for before commit."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path


def parse_pages(value: str) -> set[int]:
    pages: set[int] = set()
    if not value:
        return pages
    for part in value.split(","):
        bounds = [int(item) for item in part.strip().split("-", 1)]
        start, end = (bounds[0], bounds[-1])
        pages.update(range(min(start, end), max(start, end) + 1))
    return pages


def validate_headers(path: Path, region: str, expected: set[int], skips: set[int]) -> int:
    """Check an OCR header inventory independently of complete map records."""
    inventory = json.loads(path.read_text(encoding="utf-8"))
    coverage = inventory["coverage"]
    pages = inventory["pages"]
    numbers = [row["pdfPage"] for row in pages]
    if inventory["region"] != region or not inventory["source"]:
        raise ValueError("Missing source or incorrect region")
    if numbers != list(range(coverage["firstPage"], coverage["lastPage"] + 1)):
        raise ValueError("Header inventory has missing, duplicate or unordered pages")
    if not expected or not expected.issubset(numbers):
        raise ValueError("Requested pages outside header inventory")
    seen = set()
    for row in pages:
        page = row["pdfPage"]
        lor, sequence, codes = row["lOR"], row["sequence"], row["elr"]
        if page in expected and (lor is None) != (page in skips):
            raise ValueError(f"Page {page}: skip list disagrees with header inventory")
        if lor is None:
            if sequence is not None or codes is not None or not row.get("note"):
                raise ValueError(f"Page {page}: invalid skip")
            continue
        if not re.fullmatch(r"[A-Z]{2,4}\d{3,4}", lor) or not re.fullmatch(r"\d{3}", sequence):
            raise ValueError(f"Page {page}: invalid LOR or sequence")
        if (lor, sequence) in seen:
            raise ValueError(f"Page {page}: duplicate {lor}/{sequence}")
        seen.add((lor, sequence))
        if (not isinstance(codes, list) or (not codes and not row.get("note"))
                or any(not re.fullmatch(r"[A-Z]{3}\d?", code) for code in codes)):
            raise ValueError(f"Page {page}: invalid or unexplained missing ELR")
    print(f"{len(expected - skips)} headers, {len(skips)} skips")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pages", required=True, help="Physical pages, e.g. 455-479")
    parser.add_argument("--skips", default="", help="Explicitly excluded physical pages")
    parser.add_argument(
        "--region",
        default="scotland",
        help="Region slug under src/data and src/assets (default: scotland)",
    )
    parser.add_argument("--project", type=Path, default=Path("."))
    parser.add_argument("--edition", help="Quarterly snapshot under src/edition-data, e.g. 2026-12")
    parser.add_argument("--headers", type=Path, help="Validate a header-only JSON inventory instead of map records")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", args.region):
        parser.error("--region must be a lowercase URL slug")
    expected, skips = parse_pages(args.pages), parse_pages(args.skips)
    if not skips <= expected:
        parser.error("--skips contains pages outside --pages")

    if args.headers:
        return validate_headers(args.headers, args.region, expected, skips)

    records: dict[int, Path] = {}
    errors: list[str] = []
    root = args.project / "src"
    if args.edition:
        if not re.fullmatch(r"\d{4}-(03|06|09|12)", args.edition):
            parser.error("Expected a quarterly edition in YYYY-MM format")
        root = root / "edition-data" / args.edition
        review_path = root / "review" / f"{args.region}.json"
        if review_path.is_file():
            review = json.loads(review_path.read_text(encoding="utf-8"))
            if review["edition"] != args.edition:
                parser.error("Review log edition does not match the snapshot")
            reviewed_skips = expected.intersection(map(int, review["excluded"]))
            if args.skips and skips != reviewed_skips:
                parser.error("Explicit skips disagree with the edition review log")
            skips = reviewed_skips
    data_root = root / "data" / args.region
    asset_root = (root / "assets" / args.region).resolve()
    if not data_root.is_dir() and expected - skips:
        parser.error(f"Region data directory not found: {data_root}")
    for record in data_root.glob("**/[0-9][0-9][0-9].js") if data_root.is_dir() else []:
        source = record.read_text(encoding="utf-8")
        match = re.search(r"\bpdfPage:\s*(\d+)", source)
        if not match:
            continue
        page = int(match.group(1))
        if page not in expected:
            continue
        if page in records:
            errors.append(f"PDF page {page} appears in both {records[page]} and {record}")
            continue
        records[page] = record
        # Existing records use descriptive import identifiers (for example,
        # ``harthopeViaductPage175``) as well as the newer ``imageSrc`` name.
        # The identifier is immaterial to crop validation; the imported path is
        # what must resolve beneath the region asset directory.
        image = re.search(r"import\s+[A-Za-z_$][\w$]*\s+from\s+[\"']([^\"']+)[\"']", source)
        if not image:
            errors.append(f"PDF page {page}: no image import in {record}")
        else:
            crop = (record.parent / image.group(1)).resolve()
            if not crop.is_relative_to(asset_root):
                errors.append(f"PDF page {page}: crop is outside region assets: {crop}")
            elif args.edition and crop != asset_root / record.relative_to(data_root).with_suffix(".png"):
                errors.append(f"PDF page {page}: crop does not match its LOR/SEQ path")
            elif not crop.is_file():
                errors.append(f"PDF page {page}: missing crop {crop}")
        if not re.search(r"\btranscription:\s*[\"']", source):
            errors.append(f"PDF page {page}: missing OCR-backed transcription")

    overlap = sorted(set(records) & skips)
    if overlap:
        errors.append(f"Pages cannot be both indexed and skipped: {overlap}")
    missing = sorted(expected - set(records) - skips)
    if missing:
        errors.append(f"Pages not accounted for: {missing}")
    if errors:
        print("Batch validation failed:", *errors, sep="\n- ", file=sys.stderr)
        return 1
    print(
        f"Batch validation passed for {args.region}: "
        f"{len(records)} indexed, {len(skips)} skipped."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
