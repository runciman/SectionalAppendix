# London North Eastern (NCS) • December 2026 quarterly comparison

Both PDFs contain 1,359 physical pages. **153 distinct populated Table A entries changed across 60 LORs**. Of these, 146 have changes below the header and seven have header changes only. Another 396 populated diagrams match September. All 22 withdrawal notices are unchanged.

The [page comparison](pages.csv) accounts for every physical page. The [header inventory](headers.json) covers 571 distinct headers, including the notices, and records 788 skips. The comparison preserves the website and the September data.

## Missing map and page alignment

**LN850/001, Wakefield Westgate South Jn to Wakefield Kirkgate West Jn**, was on September page 776. December page 754 still lists LN850 at printed LN7 page 36. Physical page 777 now carries LN852/001 at that printed number, immediately after LN848/001. No replacement or withdrawal notice was found. Keep LN850 open for source review.

December page 121 is treated as an extra page in the reflow of module LN1. Pages 122–776 align with September pages 121–775. The missing diagram brings the physical numbers back into alignment at 777. The printed LN7 numbers still differ through page 795.

Pages 370, 719 and 844 repeat the diagrams on pages 950, 716 and 843 respectively. Page 476 repeats LN3213/003 with an older date than page 471. Each identifier is counted once.

## Map changes

The page comparison identifies each change by physical page, LOR, SEQ, ELR and printed date. Selected changes follow.

- York South replaces earlier York control labels on many southern diagrams, including pages 205–230. Pages 231–234 and 337–361 show York North. The split also affects branch diagrams and Sunderland area DC overhead line labels.
- Pages 212–213, 215, 241, 243 and 250 include ETCS Level 2 overlay wording. Page 235 changes the wording to Level 2 without signals and revises the CAB marking.
- Page 298 drops the Winthorpe LC entry at 19m01ch. Page 466 changes two crossover markings from 15 to 30. Page 627 adds ABP and Network Rail boundary labels. Page 635 adds Godnew Bridge LC at 14m08ch.
- Pages 780–790 use the LN854 description Hebden Bridge (Incl.) to Colton Jn. The contents on page 754 retain the earlier Hall Royd Jn to Skelton Jn title.
- Page 853 revises the siding linework and removes the out-of-use wording. Page 857 changes a mileage marker from 11m25ch to 11m19ch. Page 973 revises the platform linework, adds 30 markings and removes the platform and line out-of-use note.
- Page 1017 distinguishes Northumberland Park at 2m10ch from Metro Northumberland Park at 2m12ch and removes the construction note.

Only the headers changed on pages 254, 781, 782, 784, 787, 788 and 1007. The rendered table on page 422 matched September despite a different image hash.

## Route clearance

31 physical pages have text changes in the clearance section, including the module date list on page 1075.

| December pages | Table | Finding |
| --- | --- | --- |
| 1082–1096 and 1120–1123 | D1A | The London North Eastern and East Midlands tables dated 24/10/2026 omit the former Class 159 column. Its absence supplies no clearance result. |
| 1097, 1104, 1107–1108, 1110, 1113, 1116 | D1B | Revised 24/10/2026. Class 195 changes on 17 spans. The LN752 restriction wording also changes. |
| 1161–1162 | D2C | Revised 31/10/2026. LN101 Holloway South / North Jns to Wood Green North Jn has revised restrictions for Hornsey platform 2 Down Slow No.1 and Finsbury Park underbridge 13. LN125 Cambridge Jn to the EA1230 boundary changes from N to Y for Class 387. |
| 1177–1178 | D2D | Note references change on LN101 and LN125. The table still prints 21/12/2024. |

D1B changes from N to Y for Class 195 cover four LN600 spans from King Edward Bridge South Jn to Heaton South Jn, the LN620 East Curve, two LN627 spans, three LN634 spans, LN694, LN748, two LN842 spans, LN846 and LN888. The seventeenth span, LN600 Heaton South Jn to the SC147 boundary, changes from N to R2. Its R2 note specifies Crag Mill Loops to the route boundary at Prestonpans Jn. On page 1110 the LN752 R2 note changes the boundary from Thorne Jn to Frodingham Jn.

## Instructions and source exceptions

- Pages 19–21 revise TCOD locations. Pages 106 and 112 change the Down and Up entries at Burley-in-Wharfedale and Menston from 98 and 98 to 143 and 120.
- Pages 120–125 add Remote Disconnection Device locations, redistribute SATWAS material and revise the railhead treatment train instructions.
- Page 380 revises Berwick to Reston single line working. Page 571 adds Radlett Private Sidings (Harper Lane) instructions.
- Page 685 adds Brotherton Tunnel to Moorthorpe poor adhesion limits. **Check the mileage**. The Up row ends at 1m12ch while the Down row starts at 11m12ch. Page 753 revises poor adhesion entries. Pages 891 and 904 revise LN854 references.
- Pages 409–452 print LN3201 where the September site uses LN320. Page 1029 prints LN708/001 where the site uses LN706/002. The inventory uses the source identifiers.
- Page 606 prints the malformed date 30/012/2015. Page 714 prints 13/09/2025. Page 988 prints WC1, outside the validator's three-letter ELR format. The CSV and JSON note retain WC1, with an empty JSON code array. Withdrawal notices on pages 497, 500 and 562 have blank ELRs.

## Verification

Compared source image hashes and rendered map tables, reviewed changes and OCR exceptions against source images, and compared aligned extracted text with whitespace normalized. Formatting-only changes in prose may escape text comparison. Header validation passed for all 55 batches and the full inventory. The comparison does not resolve the source discrepancies or publish operational changes.
