#!/usr/bin/env python3
"""Prepare, compare and validate quarterly map drafts without publishing."""
from __future__ import annotations

import argparse
import calendar
import hashlib
import json
import re
import shutil
import subprocess
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from pypdf import PdfReader

from audit_connection_references import references
from audit_table_crops import executable
from edition_diff import benchmark, compare, digest, inventory
from edition_ocr import FIELDS, prepare, read, save
from prepare_index_batch import parse_pages

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "tmp" / "edition-review"
STRINGS = (*FIELDS, "module", "location", "mileage", "transcription")
LISTS = ("locations", "connections", "signalling", "speeds")
CHECKS = ("header", "fullDiagram", "crop", "connections", "connectionsRechecked")


def snapshot(edition):
    return ROOT / "src" if edition == "2026-09" else ROOT / "src/edition-data" / edition


def key_for(fields):
    lor, seq = fields.get("lOR"), fields.get("sequence")
    if (isinstance(lor, str) and re.fullmatch(r"[A-Z]{2}\d{3,4}", lor)
            and isinstance(seq, str) and re.fullmatch(r"\d{3}", seq)):
        return f"{lor}/{seq}"
    return None


def previous_fields(path):
    """Read literal strings and arrays only. Never execute a data module."""
    text = path.read_text()
    result = {}
    for name in ("location", "mileage", "transcription", *LISTS):
        match = re.search(rf'(?:^|[{{,])\s*["\']?{name}["\']?\s*:\s*', text, re.M)
        if match:
            try:
                result[name], _ = json.JSONDecoder().raw_decode(text[match.end():])
            except ValueError:
                continue
    return result


def draft(item, folder, prior, region):
    fields = {k: "" for k in STRINGS}
    fields.update({k: [] for k in LISTS})
    fields.update(item.get("header", {}))
    if (folder / "text.txt").exists():
        module = re.search(r"\bModule\s+([A-Z]{2}\d{1,3})\b", (folder / "text.txt").read_text())
        if module:
            fields["module"] = module.group(1)
    if item.get("suggestedLOR"):
        fields["lOR"] = item["suggestedLOR"]
    if item.get("suggestedSequence"):
        fields["sequence"] = item["suggestedSequence"]
    key = key_for(fields)
    comparison = {"change": "initial" if not prior else "unmatched"}
    if prior and key and item.get("image") == "table.png":
        old = prior / "assets" / region / (key + ".png")
        module = prior / "data" / region / (key + ".js")
        identity = [key, item["sha256"], digest(old) if old.exists() else None]
        cached = folder / "comparison.json"
        if cached.exists() and read(cached)["identity"] == identity:
            comparison = read(cached)["result"]
        else:
            comparison = compare(old, folder / "table.png", folder)
            save(cached, {"identity": identity, "result": comparison})
        if comparison["change"] == "identical" and module.exists():
            reused = previous_fields(module)
            # Historical connections are hints, never machine-authored targets.
            save(folder / "prior-connections.json", reused.pop("connections", []))
            fields.update(reused)
    return fields, comparison


def check_record(fields, decision, item):
    key = key_for(fields)
    if not key or item.get("image") != "table.png":
        raise ValueError("Need a valid LOR/SEQ and detected table")
    if not all(decision.get("checks", {}).get(k) is True for k in CHECKS):
        raise ValueError("Missing visual checks")
    for k in STRINGS:
        value = fields.get(k)
        if not isinstance(value, str) or (not value.strip() and k != "elr"):
            raise ValueError(f"Missing {k}")
    if not fields["elr"].strip() and not decision.get("blankElrReason"):
        raise ValueError("Explain a blank source ELR")
    if not re.fullmatch(r"\d{2}/\d{2}/(?:\d{2}|\d{4})", fields["lastUpdated"]):
        raise ValueError("Check printed Last Updated date")
    for k in LISTS:
        if not isinstance(fields.get(k), list) or not all(
                isinstance(s, str) and s.strip() for s in fields[k]):
            raise ValueError(f"Invalid {k}")
    captured = {key_for(r) for r in references(" ".join(fields["connections"]),
                                               fields["lOR"], fields["sequence"])}
    missing = {key_for(r) for r in item["references"]} - captured - {key}
    for target in missing:
        if not decision.get("dismissed", {}).get(target, "").strip():
            raise ValueError(f"Review candidate connection {target}")
    return key


def write_record(root, region, edition, page, fields, crop):
    key = key_for(fields)
    image = Path("assets") / region / (key + ".png")
    module = root / "data" / region / (key + ".js")
    module.parent.mkdir(parents=True, exist_ok=True)
    (root / image).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(crop, root / image)
    date = f"{calendar.month_name[int(edition[-2:])]} {edition[:4]}"
    alt = (f"Original source-PDF table extract for {fields['lOR']} sequence "
           f"{fields['sequence']}, {fields['location']} ({date}).")
    record = {"pdfPage": page, "region": region, **fields, "imageAlt": alt}
    lines = [f"  {k}: {json.dumps(v, ensure_ascii=False)}" for k, v in record.items()]
    module.write_text(f'import imageSrc from "../../../{image.as_posix()}";\n\n'
                      'export default {\n  imageSrc,\n' + ",\n".join(lines) + '\n};\n')


def review_page(item, folder, prior, region):
    fields, comparison = draft(item, folder, prior, region)
    proposal = {"source": item.get("sha256", "text_heavy"), "action": "pending",
                "reason": "", "checks": dict.fromkeys(CHECKS, False), "dismissed": {},
                "fields": fields}
    save(folder / "proposal.json", proposal)
    decision = folder / "review.json"
    review = read(decision) if decision.exists() else proposal
    row = {"pdfPage": item["pdfPage"], "status": item["status"],
           "change": comparison["change"], "route": key_for(fields),
           "flags": [k for k, v in item.get("confidence", {}).items() if v < 80],
           "references": [key_for(r) for r in item.get("references", [])],
           "action": review["action"]}
    if review["source"] != proposal["source"]:
        raise ValueError("Review does not match cached source")
    if review["action"] == "map":
        fields = {k: review["fields"].get(k) for k in (*STRINGS, *LISTS)}
        row["route"] = check_record(fields, review, item)
    elif review["action"] in ("skip", "uncertain"):
        if not review["reason"].strip():
            raise ValueError("Explain the exclusion or uncertainty")
        row["reason"] = review["reason"]
    elif review["action"] != "pending":
        raise ValueError("Invalid review action")
    return row, fields


def checked(cmd, log):
    with log.open("w") as output:
        result = subprocess.run(cmd, cwd=ROOT, stdout=output, stderr=subprocess.STDOUT)
    if result.returncode:
        raise ValueError(f"Check failed, see {log}")


def generate(work, args, batch, pages, rows, fields):
    # Content-addressed outputs keep a changed decision from leaving a stale
    # module in the next generated batch. Never write to the live source tree.
    content = [(p, rows[p], fields.get(p)) for p in pages]
    fingerprint = hashlib.sha256(json.dumps(content, sort_keys=True).encode()).hexdigest()
    project = work / "drafts" / batch / fingerprint[:16]
    project.mkdir(parents=True, exist_ok=True)
    skips = []
    for p in pages:
        if rows[p]["action"] == "skip":
            skips.append(str(p))
        else:
            write_record(project / "src", args.region, args.edition, p, fields[p],
                         work / str(p) / "table.png")
    page_arg = ",".join(map(str, pages))
    common = ["--region", args.region, "--project", str(project), "--pages", page_arg]
    if len(skips) < len(pages):
        checked([sys.executable, "scripts/audit_table_crops.py", str(args.pdf.resolve()),
                 "--fix", *common], project / "crop-audit.log")
        for p in pages:
            if rows[p]["action"] == "map":
                path = project / "src/assets" / args.region / (rows[p]["route"] + ".png")
                if digest(path) != read(work / str(p) / "source.json")["sha256"]:
                    raise ValueError(f"Page {p}: crop changed during audit, inspect before proceeding")
    checked([sys.executable, "scripts/validate_index_batch.py", *common,
             "--skips", ",".join(skips)], project / "validation.log")
    save(project / "exclusions.json", {p: rows[int(p)]["reason"] for p in skips})
    return str(project.relative_to(work))


def write_queue(work, pages, rows):
    batch = f"{pages[0]}-{pages[-1]}"
    queued = [rows[p] for p in pages]
    queue = work / "queues" / f"{batch}.json"
    save(queue, queued)
    packet = ["page | action | status | route | comparison | check header | check references"]
    for r in queued:
        packet.append(" | ".join([str(r["pdfPage"]), r["action"], r["status"], r["route"] or "-",
                                  r["change"], ",".join(r["flags"]), ",".join(r["references"])]).rstrip())
    queue.with_suffix(".txt").write_text("\n".join(packet) + "\n")
    state = Counter(r["action"] for r in queued)
    entry = {"queue": str(queue.relative_to(work)), "counts": dict(state)}
    return entry


def run(args):
    prior = snapshot(args.previous) if args.previous else None
    old_assets = prior / "assets" / args.region if prior else None
    if prior and not inventory(old_assets):
        raise ValueError("Previous regional snapshot is missing")
    base = WORK / args.edition / args.region
    if args.benchmark:
        result = benchmark(old_assets, snapshot(args.edition) / "assets" / args.region,
                           base / f"benchmark-{args.previous}.json", args.jobs)
        print(json.dumps(result))
        return
    renderer = executable()
    versions = [digest(Path(__file__).with_name(name)) for name in
                ("edition_diff.py", "edition_ocr.py", "prepare_index_batch.py",
                 "audit_table_crops.py", "audit_connection_references.py")]
    for tool, flag in ((renderer, "-v"), ("tesseract", "--version")):
        proc = subprocess.run([tool, flag], capture_output=True, check=True)
        versions.append((proc.stdout + proc.stderr).decode().splitlines()[0])
    source = digest(args.pdf)
    version = hashlib.sha256("".join(versions).encode()).hexdigest()[:12]
    work = base / f"{source[:16]}-{version}-{args.previous or 'initial'}"
    print(f"Workspace: {work}", flush=True)
    meta = work / "source.json"
    if not meta.exists():
        save(meta, {"sha256": source, "pages": len(PdfReader(args.pdf).pages), "versions": versions})
    total = read(meta)["pages"]
    selected = parse_pages(args.pages, total)
    reader = None

    def arguments(p):
        nonlocal reader
        folder = work / str(p)
        text = folder / "text.txt"
        if not text.exists():
            if reader is None:
                reader = PdfReader(args.pdf)
            folder.mkdir(parents=True, exist_ok=True)
            text.write_text((reader.pages[p-1].extract_text() or "").strip())
        return folder, args.pdf, renderer, p, len(text.read_text()), args.force_render

    def process(params):
        folder, _, _, p, _, _ = params
        try:
            return review_page(prepare(*params), folder, prior, args.region)
        except (ValueError, KeyError, TypeError, subprocess.CalledProcessError) as exc:
            raise ValueError(f"Page {p}: {exc}") from exc

    rows, fields, routes = {}, {}, {}
    batches = []
    with ThreadPoolExecutor(args.jobs) as pool:
        for i in range(0, len(selected), 25):
            pages = selected[i:i+25]
            futures = {p: pool.submit(process, arguments(p)) for p in pages}
            for p, future in futures.items():
                row, values = future.result()
                rows[p], fields[p] = row, values
                if row["action"] == "map":
                    key = row["route"]
                    if key in routes:
                        raise ValueError(f"Duplicate {key} on pages {routes[key]} and {p}")
                    routes[key] = p
            entry = write_queue(work, pages, rows)
            batches.append((pages, entry))
            save(work / "progress.json", {"throughSelectedPage": pages[-1], "selected": len(selected),
                                          "processed": len(rows), "latestBatch": entry})
    # Partial runs cannot establish that a route has been removed.
    complete = len(rows) == total and all(r["action"] in ("map", "skip") for r in rows.values())
    removed = sorted(inventory(old_assets).keys() - routes.keys()) if prior and complete else None
    report = {"pages": len(rows), "actions": dict(Counter(r["action"] for r in rows.values())),
              "changes": dict(Counter(r["change"] for r in rows.values() if r["route"])),
              "removed": removed, "batches": []}
    for pages, entry in batches:
        state = Counter(entry["counts"])
        batch = Path(entry["queue"]).stem
        if args.generate and not (state["pending"] or state["uncertain"]):
            entry["validatedDraft"] = generate(work, args, batch, pages, rows, fields)
        report["batches"].append(entry)
        save(work / "reports" / (batch + ".json"), entry)
    save(work / "report.json", report)
    print(json.dumps({k: v for k, v in report.items() if k != "batches"}))
    if args.generate and any("validatedDraft" not in b for b in report["batches"]):
        raise ValueError("Pending or uncertain pages block generation of their batches")
    if args.check_site:
        site_checks(args, selected, work, rows)


def site_checks(args, selected, work, rows):
    # Ensure a different set of maps with the same PDF page numbers cannot pass.
    installed = snapshot(args.edition)
    for p in selected:
        if rows[p]["action"] != "map":
            continue
        key = rows[p]["route"]
        crop = installed / "assets" / args.region / (key + ".png")
        module = installed / "data" / args.region / (key + ".js")
        if (not crop.exists() or not module.exists()
                or digest(crop) != read(work / str(p) / "source.json")["sha256"]
                or not re.search(rf'\bpdfPage["\x27]?\s*:\s*{p}\b', module.read_text())):
            raise ValueError(f"Page {p}: reviewed map or crop missing from installed snapshot")
    page_arg = ",".join(map(str, selected))
    checked([sys.executable, "scripts/validate_index_batch.py", "--edition", args.edition,
             "--pages", page_arg, "--region", args.region], work / "site-validation.log")
    checked(["npm", "run", "build"], work / "site-build.log")
    checked(["git", "diff", "--check"], work / "site-diff.log")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--region", required=True)
    parser.add_argument("--edition", required=True)
    parser.add_argument("--previous", help="Omit for initial capture")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--pdf", type=Path)
    mode.add_argument("--benchmark", action="store_true", help="Compare two existing crop inventories")
    parser.add_argument("--pages", help="Physical PDF pages, default all")
    parser.add_argument("--jobs", type=int, default=4)
    parser.add_argument("--force-render", action="store_true", help="Override the text-heavy filter")
    parser.add_argument("--check-site", action="store_true", help="Check installed edition, build and diff")
    parser.add_argument("--generate", action="store_true", help="Validate reviewed drafts under tmp")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z]+(?:-[a-z]+)*", args.region):
        parser.error("Invalid region slug")
    if not 1 <= args.jobs <= 16:
        parser.error("Use 1 to 16 workers")
    for name in (args.edition, args.previous):
        if name is not None and not re.fullmatch(r"\d{4}-(03|06|09|12)", name):
            parser.error("Use YYYY-MM with a quarterly publication month")
    if args.previous is not None and args.previous >= args.edition:
        parser.error("Previous edition must precede the target")
    if args.check_site and args.edition == "2026-09":
        parser.error("Use the baseline validator directly for September 2026")
    if args.check_site and not args.generate:
        parser.error("Site checks require --generate")
    if args.benchmark and (not args.previous or args.pages or args.generate or args.force_render):
        parser.error("Benchmark requires --previous and compares whole snapshots")
    try:
        run(args)
    except (ValueError, OSError, RuntimeError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
