"""Refresh the offline reference from runciman/uk-railway-stations stations.csv."""
import csv
import json
import re
import sys
from pathlib import Path

codes = {}
with open(sys.argv[1], encoding="utf-8-sig", newline="") as source:
    for row in csv.DictReader(source):
        code, name = row["crsCode"].strip(), row["stationName"].strip()
        if not name or not re.fullmatch("[A-Z]{3}", code) or code in codes:
            raise ValueError((code, name))
        codes[code] = name
if not codes:
    raise ValueError("No stations")
Path("scripts/station-codes.json").write_text(
    json.dumps(codes, ensure_ascii=False, sort_keys=True, indent=2) + "\n", encoding="utf-8"
)
