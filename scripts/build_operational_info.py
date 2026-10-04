#!/usr/bin/env python3
"""Build a region's supplementary LOR operational-information dataset."""
from __future__ import annotations
import argparse, json, re
from collections import defaultdict
from pathlib import Path

SKIP = re.compile(r"index of locations|location table a|table a.*contents|table a diagram.*contents|local instructions.*contents|special working arrangement.*contents|exceptionally poor rail adhesion.*contents|\btable d[1-5]|route clearance|module \w+rc", re.I)

def compact(value): return re.sub(r"\s+", " ", value).strip()
def clean(value):
    return "\n".join(compact(line) for line in value.splitlines() if compact(line) and compact(line) != "OFFICIAL")
def category(text):
    if re.search(r"special working arrangement", text, re.I): return "Special working arrangements"
    if re.search(r"local instructions", text, re.I): return "Local instructions"
    return "Operational reference"

def main():
    p=argparse.ArgumentParser(); p.add_argument("region"); p.add_argument("inventory"); p.add_argument("--output"); args=p.parse_args()
    lORs=sorted(path.name for path in Path("src/data",args.region).iterdir() if path.is_dir())
    pat=re.compile(r"(?<![A-Z0-9])("+"|".join(sorted(lORs,key=len,reverse=True))+r")(?![A-Z0-9])")
    data=json.load(open(args.inventory)); records=defaultdict(list); seen=set()
    for source in data["candidates"]:
        text=source["text"]
        if SKIP.search(text): continue
        matches=list(pat.finditer(text)); cat=category(text)
        for i,match in enumerate(matches):
            lor=match.group(1); chunk=clean(text[match.start():matches[i+1].start() if i+1<len(matches) else len(text)])
            if len(chunk)<20: continue
            lines=chunk.splitlines(); title=next((line for line in lines if lor not in line), cat)[:140]
            module=(re.search(r"Module\s+([A-Z0-9]+)", text, re.I) or [None,"Source"])[1]
            item={"category":cat,"module":module,"pdfPage":source["pdfPage"],"title":title,"text":chunk}
            key=(lor,cat,module,source["pdfPage"],chunk)
            if key not in seen: records[lor].append(item); seen.add(key)
    for values in records.values(): values.sort(key=lambda x:(x["category"],x["pdfPage"],x["title"]))
    output=Path(args.output or f"src/operational-info/{args.region}.js"); output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text("// Generated from the regional Sectional Appendix source PDF.\nexport default "+json.dumps(dict(sorted(records.items())),ensure_ascii=False,indent=2)+";\n")
    print(args.region, sum(map(len,records.values())), len(records), output)
if __name__=="__main__": main()
