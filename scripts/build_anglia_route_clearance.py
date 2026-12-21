"""Parse the December 2026 Anglia clearance module using the shared table reader."""
import sys
from pathlib import Path

import build_scotland_route_clearance as builder

builder.TABLES = {
    "D1A": (range(386, 397), "Diesel multiple units", 15, None),
    "D1B": (range(397, 407), "Diesel multiple units", 15, None),
    "D2A": (range(407, 417), "Electric multiple units", 15, None),
    "D2B": (range(417, 427), "Electric multiple units", 15, None),
    "D2C": (range(427, 439), "Electric multiple units", 15, None),
    "D3": (range(439, 450), "Coaching stock", 15, None),
    "D4A": (range(450, 459), "Locomotives", 16, 15),
    "D4B": (range(459, 470), "Locomotives", 16, 15),
    "D4C": (range(470, 480), "Locomotives", 16, 15),
    "D4D": (range(480, 490), "Locomotives", 16, 15),
    "D5A": (range(490, 498), "Loading gauge", 2, None),
    "D5B": (range(498, 506), "Locomotive gauge", 16, 15),
}

if __name__ == "__main__":
    if "--output" not in sys.argv:
        sys.argv.extend(["--output", "src/edition-data/2026-12/route-clearance/anglia.js"])
    # The D2B header on page 418 spans two cells over a single Notes field.
    builder.main(align_notes=True, single_note_pages={418})
    path = Path(sys.argv[sys.argv.index("--output") + 1])
    path.write_text(path.read_text().replace("Generated from Scotland", "Generated from Anglia"))
