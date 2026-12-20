"""Compare reviewed table crops. Only full-resolution RGB equality permits reuse."""
from __future__ import annotations

import hashlib
import json
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageOps


def digest(path):
    with path.open("rb") as stream:
        h = hashlib.sha256()
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
        return h.hexdigest()


def rgb(path):
    with Image.open(path) as image:
        return image.convert("RGB")


def rules(image):
    """Long rules locate the table and the bottom of its second header row."""
    dark = np.asarray(image.convert("L")) < 180
    ys = np.flatnonzero(dark.sum(axis=1) > image.width * .55)
    xs = np.flatnonzero(dark.sum(axis=0) > image.height * .6)
    if len(xs) < 2 or len(ys) < 2 or np.ptp(xs) < image.width * .75 or np.ptp(ys) < image.height * .75:
        return (0, 0, *image.size), None
    rows = [int(group[-1]) + 1 for group in np.split(ys, np.where(np.diff(ys) > 2)[0] + 1)]
    header = rows[2] if len(rows) >= 4 and .035 < rows[2] / image.height < .13 else None
    return tuple(map(int, (xs[0], ys[0], xs[-1]+1, ys[-1]+1))), header


def align(old, new):
    """Register table borders for display only. Never modify a source crop."""
    (x, y, r, b), old_header = rules(old)
    (u, v, s, t), header = rules(new)
    # Some early assets start at the column headings, omitting the metadata
    # rows. Anchor those comparisons to the body instead of stretching it.
    if header and not old_header:
        scale = (r-x)/(s-u)
        if abs((b-y) - scale*(t-header)) < 4:
            v = header
    dx, dy = (r-x)/(s-u), (b-y)/(t-v)
    transform = (dx, 0, x-dx*u, 0, dy, y-dy*v)
    if transform == (1, 0, 0, 0, 1, 0) and old.size == new.size:
        return old, header
    return old.transform(new.size, Image.Transform.AFFINE, transform,
                         Image.Resampling.BILINEAR, fillcolor="white"), header


def compare(previous, current, output=None):
    if not previous or not previous.is_file():
        return {"change": "new"}
    if digest(previous) == digest(current):
        return {"change": "identical", "match": "bytes"}
    old, new = rgb(previous), rgb(current)
    if old.size == new.size and ImageChops.difference(old, new).getbbox() is None:
        return {"change": "identical", "match": "pixels"}
    aligned, header = align(old, new)
    diff = ImageChops.difference(aligned, new)
    red, green, blue = diff.split()
    delta = np.asarray(ImageChops.lighter(red, ImageChops.lighter(green, blue)))
    # A one-pixel change still requires review, even if registration hides it.
    mask = delta > 0
    box = diff.getbbox()
    if not box:
        return {"change": "alignment_only", "review": "Compare both original crops"}
    x, y, r, b = box
    result = {"bounds": box, "changedPixels": int(mask.sum()),
              "headerEnd": header, "resampled": aligned is not old}
    # Suppress subpixel edge noise in review highlights only. The full raw
    # delta remains available and no fuzzy match is eligible for reuse.
    if aligned is not old:
        def isolated(a, b):
            # Ignore nearby ink within two pixels in the other rendering.
            ink = np.pad(b < 215, 2)
            wide = np.logical_or.reduce([ink[:, i:i+new.width] for i in range(5)])
            near = np.logical_or.reduce([wide[i:i+new.height] for i in range(5)])
            return (a < 115) & ~near

        a, c = np.asarray(aligned.convert("L")), np.asarray(new.convert("L"))
        focus = isolated(a, c) | isolated(c, a)
        if output:
            output.mkdir(parents=True, exist_ok=True)
            Image.fromarray(delta).save(output / "raw-delta.png")
        if not focus.any():
            return {**result, "change": "low_contrast", "review": "Check original crops and raw delta"}
        mask = focus
        x, y, r, b = Image.fromarray(mask).getbbox()
        result["focus"] = (x, y, r, b)
    if header and b <= header:
        change = "header_candidate" if aligned is not old else "header_only"
    elif mask.mean() < .003 and (r-x)*(b-y) < new.width*new.height*.35:
        change = "minor"
    else:
        change = "significant"
    result["change"] = change
    if output:
        output.mkdir(parents=True, exist_ok=True)
        overlay = new.copy()
        overlay.paste("#d00050", mask=Image.fromarray(mask))
        ImageDraw.Draw(overlay).rectangle((x, y, r-1, b-1), outline="#d00050", width=3)
        overlay.save(output / "changes.png")
        # Full-resolution before/after detail for each occupied tile.
        tiles = []
        for top in range(0, new.height, 320):
            for left in range(0, new.width, 480):
                part = mask[top:top+320, left:left+480]
                if not part.any():
                    continue
                a, c, e, f = Image.fromarray(part).getbbox()
                tiles.append((int(part.sum()),
                              (max(left+a-32, 0), max(top+c-32, 0),
                               min(left+e+32, new.width), min(top+f+32, new.height))))
        result["tiles"] = len(tiles)
        for index, (_, bounds) in enumerate(sorted(tiles, reverse=True)[:6]):
            before, after = aligned.crop(bounds), new.crop(bounds)
            pair = Image.new("RGB", (before.width*2+4, before.height), "#d00050")
            pair.paste(before)
            pair.paste(after, (before.width+4, 0))
            ImageOps.expand(pair, 2, "white").save(output / f"detail-{index}.png")
    return result


def inventory(root):
    return {str(p.relative_to(root).with_suffix("")): p for p in root.glob("*/*.png")}


def benchmark(old_root, new_root, output, jobs):
    old, new = inventory(old_root), inventory(new_root)
    if not old or not new:
        raise ValueError("Both snapshots must contain table crops")
    def check(key):
        return key, compare(old.get(key), new[key]) if key in new else {"change": "removed"}
    with ThreadPoolExecutor(jobs) as pool:
        rows = dict(pool.map(check, sorted(old.keys() | new.keys())))
    summary = {"previous": len(old), "current": len(new),
               "changes": dict(Counter(row["change"] for row in rows.values())),
               "matches": dict(Counter(row["match"] for row in rows.values() if "match" in row))}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"summary": summary, "routes": rows}, indent=2))
    return summary
