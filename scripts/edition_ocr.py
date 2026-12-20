"""Local table OCR. Coordinates refer to the unmodified candidate crop."""
from __future__ import annotations

import csv
import io
import json
import os
import re
import subprocess

import numpy as np
from PIL import Image

from audit_connection_references import references
from audit_table_crops import render, replace_crop
from edition_diff import rules, rgb, digest
from prepare_index_batch import TEXT_HEAVY_THRESHOLD, recognised_header

FIELDS = ("lOR", "sequence", "title", "elr", "route", "lastUpdated")
COLUMNS = ("location", "mileage", "runningLines", "remarks")


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".part")
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")
    temp.replace(path)


def read(path):
    return json.loads(path.read_text())


def words(image, mode, offset=0):
    buf = io.BytesIO()
    image.save(buf, "PNG")
    data = subprocess.run(["tesseract", "stdin", "stdout", "--psm", str(mode), "tsv"],
                          input=buf.getvalue(), capture_output=True, check=True,
                          env={**os.environ, "OMP_THREAD_LIMIT": "1"}).stdout.decode()
    rows = csv.DictReader(io.StringIO(data), delimiter="\t", quoting=csv.QUOTE_NONE)
    for row in rows:
        if row["level"] != "5" or not (row["text"] or "").strip():
            continue
        x, y, w, h = (int(row[key]) for key in ("left", "top", "width", "height"))
        yield {"text": row["text"], "confidence": round(float(row["conf"])),
               "box": [x, y+offset, w, h]}


def bins(image, top, bottom, fallback):
    dark = np.asarray(image.crop((0, top, image.width, bottom)).convert("L")) < 180
    lines = np.flatnonzero(dark.mean(axis=0) > .82)
    groups = np.split(lines, np.where(np.diff(lines) > 2)[0]+1)
    found = [int(g.mean()) for g in groups if len(g) and .01 < g.mean()/image.width < .99]
    return found if len(found) == len(fallback) else [round(image.width*v) for v in fallback]


def group(tokens, divisions, names):
    result = {name: [] for name in names}
    for item in tokens:
        x, _, w, _ = item["box"]
        result[names[sum(x+w/2 > d for d in divisions)]].append(item)
    return result


def candidates(text, lor, seq):
    # Preserve the original context when flagging possible misread prefixes.
    normal = re.sub(r"(?<!\w)[$5]C(?=\s*\d{3,4}\b)", "SC", text, flags=re.I)
    for ref in references(normal, lor or "", seq or ""):
        start = normal.find(ref["ocrContext"])
        if start >= 0:
            ref["ocrContext"] = text[start:start+len(ref["ocrContext"])]
        yield ref


def extract(crop, folder):
    image = rgb(crop)
    w, h = image.size
    _, end = rules(image)
    end = end or round(.067*h)
    start = end//2 + 2
    divs = bins(image, start, end-2, [.061, .097, .652, .745, .90])
    strip = image.crop((0, start, w, end-2))
    for x in [1, *divs, w-2]:
        strip.paste("white", (x-3, 0, x+4, strip.height))
    header = group(words(strip, 7, start), divs, FIELDS)
    values = {k: " ".join(t["text"] for t in ts) for k, ts in header.items()}
    lor, seq = recognised_header(values["lOR"] + " " + values["sequence"])
    if not lor or not seq:
        # An unrecognised regional prefix must still be reviewed manually.
        lor, seq = recognised_header(" ".join(t["text"] for t in words(strip, 6)))
    body = list(words(image, 11))
    columns = group((t for t in body if t["box"][1] >= end), bins(image, end, h, [.20, .275, .745]), COLUMNS)
    text = " ".join(t["text"] for t in body)
    dense = " ".join(t["text"] for t in words(image, 6))
    refs = {}
    for variant in (text, dense):
        for ref in candidates(variant, lor, seq):
            refs[ref["lOR"], ref["sequence"]] = ref
    save(folder / "words.json", {"header": header, "columns": columns})
    confidence = {k: min((t["confidence"] for t in ts), default=0) for k, ts in header.items()}
    return {"header": values, "confidence": confidence, "suggestedLOR": lor,
            "suggestedSequence": seq, "references": list(refs.values()),
            "mileages": re.findall(r"\b\d+\s*m\s*\d+\s*ch\b", text, re.I)}


def prepare(folder, pdf, renderer, page, chars, force=False):
    folder.mkdir(parents=True, exist_ok=True)
    cache = folder / "source.json"
    if cache.exists():
        result = read(cache)
        if result["status"] == "text_heavy" and not force:
            return result
        if result.get("image") and (folder / result["image"]).is_file():
            if digest(folder / result["image"]) == result["sha256"] and (
                    result["status"] == "no_table" or (folder / "words.json").exists()):
                return result
    result = {"pdfPage": page, "characters": chars}
    if chars > TEXT_HEAVY_THRESHOLD and not force:
        result["status"] = "text_heavy"
    else:
        original = render(renderer, pdf, page, 220, folder)
        crop = folder / "table.png"
        try:
            replace_crop(original, crop)
        except RuntimeError:
            result.update(status="no_table", image=original.name)
        else:
            result.update(extract(crop, folder))
            candidate = result["suggestedLOR"] and result["suggestedSequence"]
            result.update(status="candidate" if candidate else "check_header", image=crop.name)
        path = folder / result["image"]
        result["sha256"] = digest(path)
        with Image.open(path) as im:
            im.thumbnail((1100, 850))
            im.save(folder / "preview.png")
    save(cache, result)
    return result
