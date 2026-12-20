# London North Western (South) quarterly check

**December 2026 compared with September 2026** · [All 745 physical pages](pages.csv)

December contains **325 populated diagrams across 70 LORs**. The total stayed the same because **MD710/002** was added on page 430 and the former **MD350/001** diagram was left intentionally blank on page 309. Another **44 diagrams changed**. The principal clearance change is in D2B on page 634 for MD101, Class 387.

| December page type | Count | Comparison with September |
|---|---:|---|
| Unchanged populated diagrams | 280 | Identical source images. Physical page references changed. |
| Revised populated diagrams | 44 | New source images and details to review before publication. |
| New diagram | 1 | MD710/002 follows the revised MD710/001. |
| Withdrawn Table A notices | 7 | Pages 180–181, 206–208 and 223–224. All unchanged. |
| Replacement notices | 13 | MD305/001–009 point to MD306, MD725/001–003 to MD726 and MD740/001 to MD741, each with the same SEQ. |
| Intentionally blank Table A | 1 | MD350/001 formerly showed the Anglesea Sidings branch. |
| Other pages | 399 | Includes 157 pages of route clearance material. |
| **Total** | **745** | **All December physical pages accounted for.** |

This report compares publications. It does not change the live website. The [page register](pages.csv) keeps the printed LOR, SEQ, ELR and Last Updated fields even on notices and the blanked table. Import SEQ as three-character text to retain leading zeroes. Last Updated is independent of the quarterly publication date.

The [validated header inventory](headers.json) retains 325 diagrams and seven expressly withdrawn entries marked as such. The 413 excluded pages include replacement notices and the blanked table. All 30 batches and the complete range passed the header validator. This check covers page accounting and header structure. It does not certify complete website transcriptions.

## Impact on the September website dataset

The September index has 340 records. Of these, 295 have identical source artwork, including seven withdrawal and eight replacement notices. The other 45 comprise 44 revised diagrams and the newly blanked table. Five other replacement notices already sat outside the website index. Preserve the September edition separately and use the printed replacement targets when preparing December. The CSV distinguishes unchanged notices with an existing website record (Identical) from the five others (No change found).

## Source discrepancies to resolve

| December page | Issue |
|---|---|
| 32 and 53 | MD801 has different starting mileages for the section to Madeley Jn, 144m19ch and 144m18ch respectively. |
| 323 | MD401/009 Leamington Viaduct caption overlaps the next label. |
| 331 | MD401/017 prints Grand Union Canal at 125m51ch between 126m47ch and 126m52ch. |
| 432 | MD712/001 names Mantles Wood at 25m11ch in the title and 25m21ch in the diagram. |

The differing values are recorded as printed. Consult the original publication and any applicable corrections before operational use.

## How the comparison was checked

September has 744 pages. Its first page, a feedback form, is absent in December. December pages 1–429 match September 2–430 by position in the publication. December introduces two pages at 430–431, then pages 432–745 correspond to September 431–744. Every existing map has therefore moved physically.

The local OCR workflow processed 30 batches through page 745. Source images were compared independently of the website crop sizes. All 340 September website entries were paired with December by source image or printed module page and checked against their LOR and sequence. Of the 295 exact matches, 294 had identical table pixels at 220 dpi. On December page 445 the border detector missed MD726/002, so the comparison used the full rendered page against September page 444. Those pages were pixel-identical. Page 477 reads MD900/003 despite an OCR suggestion of MD800. The Table A legend images on pages 71, 73 and 77 had different compressed bytes but rendered identically.

Reviewers inspected differences against both editions. The notes below summarise changes rather than transcribing all linework. For non-map pages the check used aligned text, embedded images and targeted visual inspection. “No change found” on these pages describes that comparison and is not a guarantee of identical typography. Existing website records can contain placeholder mileage, speed or signalling text even for unchanged diagrams.

## Map changes on pages 164–205 and 260–309

| December | September | LOR/SEQ | ELR | Last Updated | Observed changes |
|---:|---:|---|---|---|---|
|164|165|MD105/004|HNR|14/11/2026|Northampton North Jn at 66m12ch. Asterisk and speed annotation positions change on the U&DS and UNF approaches. The previous 30 beside the diagonal connection no longer appears in that position.|
|205|206|MD160/001|WMB WLL|31/10/2026|Adds start (5m46ch), brackets (5m48ch) and gives end 5m58ch. The remarks identify bracketed mileages as BOK3.|
|260|261|MD306/004|BAG1|14/11/2026|Adds Selly Oak to the Birmingham & Worcester Canal description with BAG1/25, and BAG1/35 to Pershore Road Tunnel. Repositions Bournville platform details.|
|274|275|MD310/001|BEA|14/11/2026|Adds Barnt Green BEA/4A to the M42 overbridge and Alvechurch BEA/6 to the Birmingham & Worcester Canal.|
|275|276|MD310/002|BEA|14/11/2026|Updates the date and adjusts the start-of-diagram label.|
|300|301|MD340/005|ALC2 BJW3|08/11/2026|Removes the Brownhills (Anglesea Sidings branch) MD350/001 reference and associated 25 label.|
|309|310|MD350/001|BJW3|08/11/2026|The header remains but the former Anglesea Sidings to Lichfield City diagram is explicitly blank. No inference about line closure is made.|

## MD166 and MD167 on December pages 209–220

All twelve show Last Updated **31/10/2026**. All gain explicit diagram start and/or end mileages. Header IDs, titles, ELRs and route names otherwise remain unchanged. No confirmed change to speed figures in the compared areas.

**MD166 North Pole Junction to Wembley**

Route Sussex on 001, Sussex / West Coast South on 002 and West Coast South on 003–009.

| PDF | SEQ | ELR | Added mileage labels, miles and chains |
|---|---|---|---|
|209|001|WLL|End 5m 61ch|
|210|002|WLL|5m 61ch to 6m 08ch|
|211|003|WLL LLG|6m 08ch to 0m 30ch|
|212|004|LLG WFL|0m 30ch to 0m 60ch|
|213|005|LLG WFL|0m 60ch to 1m 10ch|
|214|006|LLG|1m 10ch to 1m 42ch|
|215|007|LLG|1m 42ch to 2m 01ch|
|216|008|LLG|2m 01ch to 2m 49ch|
|217|009|LLG|Start 2m 49ch|

Page 209 moves the Scrubs Lane Siding connection label. Page 210 revises Mitre Bridge boundary wording and the Sussex / NW&C Region – West Coast South route labels, with line-style changes near MBN.

**MD167 Mitre Bridge Jn to Acton Wells Jn (South West lines)**

Route West Coast South throughout.

- 218, 001, WLL, 5m 61ch to 6m 08ch. Revised Sussex / NW&C West Coast South boundary labels and line styles at MBN and recycling siding.
- 219, 002, WLL WAW, 6m 08ch to 6m 41ch. Removes the generic ELR change at West London Jn (Willesden), 6m 19ch. Now marks WLL to WAW separately at 6m 26ch on UP & DN SWG and 6m 29ch on UP & DN SW. SZS remains the sidings ELR.
- 220, 003, WAW BOK4, 6m 41ch to 0m 65ch. Repositions South West Sidings and Old Oak Sidings (OOU) labels and identifies NW&C Region – West Coast South Route / Anglia Route at boundary.

No uncertain header readings. No operational status inferred from line style alone.

## MD401 — Heyford to Bordesley Jn, Central

Visually compared each of these 12 December maps with its September counterpart one physical page later. All page numbers below refer to December. The ID, route, title and ELR fields are unchanged. Dates are the source Last Updated values.

| PDF | SEQ | ELR | September → December | Source changes |
|---:|---|---|---|---|
| 315 | 001 | DCL | 20/06/2026 → 19/09/2026 | Clarifies that the signalling control boundaries are from Thames Valley S.C. The stated DCV from 74m78ch and UCV to 75m36ch remain. |
| 323 | 009 | DCL | 20/06/2026 → 24/10/2026 | Adds Cummings St Viaduct DCL/129&130 and Leamington Viaduct DCL/133–137. Adds change of line names at 106m41ch by the trailing connection from Down Leamington Sidings. |
| 324 | 010 | DCL | 19/04/2025 → 24/10/2026 | Updates bridge captions to DCL/142, River Avon Viaduct (Warwick) DCL/144, Warwick Flood arches DCL/145 and Emscote Road DCL/146. The flood arches length changes from 22m (24 yards) to 23m (25 yards). |
| 325 | 011 | DCL | 11/01/2025 → 24/10/2026 | Trailing crossover changes from 108m15ch to 108m14ch. Saltisford Road and canal now DCL/155–157. A46 Road (Warwick Parkway) DCL/159A begins at 109m18ch instead of 109m19ch. The starting DD 70/HST 90 speed box now has a solid outline. |
| 326 | 012 | DCL | 11/01/2025 → 24/10/2026 | Axle Counter area remark moved higher. No change identified in wording, speeds or Hatton links. |
| 327 | 013 | DCL | 11/01/2025 → 24/10/2026 | Stratford-upon-Avon canal arm DCL/177B and DCL/178 begins at 115m71ch instead of 115m72ch, still ends at 115m73ch. Length changes from 23m (25 yards) to 33m (36 yards). |
| 328 | 014 | DCL | 11/01/2025 → 24/10/2026 | Relabels M42 Motorway Bridge DCL/193A at 120m44–45ch. |
| 329 | 015 | DCL | 11/01/2025 → 10/10/2026 | Adds Richmond Rd DCL/198 at 121m41–42ch, Monkspath Hall Rd DCL/199C at 121m76–78ch, Warwick Rd Olton DCL/207 at 123m68–71ch and Richmond Rd DCL/209 at 124m39–40ch. |
| 330 | 016 | DCL BCV | 04/04/2026 → 10/10/2026 | Replaces the Tyseley South Jn ELR change at 125m73ch. BCV applies on Up Dorridge to 125m50ch and Down Dorridge from 125m55ch, with DCL elsewhere per remarks. Trailing crossover now 125m51ch, previously 125m50ch. Adds Stockfield road bridge DCL/215 at 125m54ch. End changes from 126m20ch to 126m16ch. |
| 331 | 017 | BCV DCL | 04/04/2026 → 10/10/2026 | Extent changes from 126m20–54ch to 126m16–53ch. Adds Grand Union Canal (DCL/221) (Small Heath), printed **125m51ch**. This falls outside the printed extent between 126m47ch and 126m52ch markers and requires source clarification. |
| 332 | 018 | BCV DCL | 04/04/2026 → 10/10/2026 | Starts at 126m53ch instead of 126m54ch. Adds End of UTS crossover at 126m54ch. |
| 333 | 019 | BCV | 11/01/2025 → 10/10/2026 | Adds Small Heath Highway (BCV/2) at 127m65ch. Repositions the 20 labels without changing the printed speed values. |

The Leamington Viaduct text on p323 runs into the adjacent “from” label. The source mileage on p331 has been preserved without correction. No changed inter-page reference was identified in these 12 pairs.

## Changed tables on December pages 374–488

Compared September and December embedded map images, matched by printed module page. The 15 entries below are all on the Central route. This is a change summary. It does not reproduce every label in redrawn diagrams.

| Dec | Sep | LOR/SEQ | ELR | Last Updated | Main observed differences |
|---:|---:|---|---|---|---|
|374|375|MD440/001|GSJ1|31/10/2026|Birmingham ROC replaces West Midlands SC for the Stour Valley (GS) and Stourbridge (SJ) workstations.|
|385|386|MD501/003|DBP1 DBP2 DBP3|10/10/2026|Adds Water Orton HS2 bridge 32m19ch–32m21ch and M42/M6 Toll bridge DBP2/18A 32m53ch–32m56ch. Updates River Tame structure identifiers.|
|399|400|MD555/005|DBP3|24/10/2026|Adds four HS2 viaducts shown as one at 33m45ch–33m50ch and identifiers for M42/M6 Toll overbridge at Coleshill Parkway.|
|408|409|MD570/002|LSS SKN|10/10/2026|Adds structure references including SKN/159, /158, /156 and /157 and defines UCH, DB and UB.|
|409|410|MD570/003|SKN|14/11/2026|Brighton Road Bridge 43m03ch–43m04ch and Avenue Road Bridge 44m53ch added. Birmingham ROC (SY) Kings Norton Workstation boundary printed from 44m58ch. Adds structure identifiers.|
|414|415|MD701/001|MCJ1|19/09/2026|Marylebone approach redrawn with LUL context, decreasing mileage, third and fourth rail and position-of-safety notes covering 203m60ch–202m40ch.|
|415|416|MD701/002|MCJ1 NAJ1|31/10/2026|Neasden South area redrawn with LUL lines, bridge details and position-of-safety note 202m40ch–200m65ch. References MD710/001 and MD715/001.|
|424|425|MD701/011|NAJ2 NAJ3|26/09/2026|Brill Tunnel identified as NAJ3/06.|
|425|426|MD701/012|NAJ3|26/09/2026|Bicester South Jn rail bridge identified as NAJ3/27.|
|427|428|MD701/014|NAJ3|26/09/2026|Adds M40, Ardley Tunnel and Souldern viaduct identifiers NAJ3/39, /48, /50 and /52.|
|429|430|MD710/001|MCJ1|05/09/2026|Neasden South Jn to Harrow on the Hill now split across two diagrams. First covers Neasden area to 199m36ch with LUL adjacency and bridge notes.|
|430|New|MD710/002|MCJ1|05/09/2026|New second diagram from 199m36ch to the Network Rail/LUL boundary at 197m05ch, change of mileage to 9m13ch. Forty Avenue Bridge, Preston Road, rail bridge over LEC1 and CWJ and Northwick Park. Euston and Watford Jn MD101/008, South Kenton MD120/005 and Watford Jn MD120/006.|
|432|431|MD712/001|MCJ2|03/10/2026|Title now includes Mantles Wood 25m11ch and Met line. The boundary in the body reads 25m21ch, a source discrepancy. Small Dean Viaduct HS2 identified as MCJ2/138A.|
|436|435|MD715/001|NJN|19/09/2026|Neasden South Jn diagram redrawn with LUL context, freight terminal and adjacent lines. MD710/001, MD701/002 and EA1360/001 references.|
|468|467|MD801/005|WSJ2|31/08/2026|Wombridge LC (FP) at 159m06ch adds R/G-X and X50 markings on both lines. Oakengates Tunnel structure reference added.|

December 441–443 correspond to September 440–442. These are existing replacement notices for MD725/001–003 pointing to MD726/001–003, not new diagrams.

## Operational changes

Compared whitespace-normalised PDF text through physical page 588 against September. Visually checked the relevant December rows on 18, 32, 53 and 60. Map artwork and route clearance (589–745) are separate checks. Embedded text comparison cannot rule out artwork-only changes.

- September's opening feedback form is absent. December 1–429 correspond to September 2–430. December 430–431 insert module pages 211A and 211B (431 explicitly blank). December 432–588 correspond to September 431–587.
- December 1 and 97–101 revise page/date lists. Page 5 adds the new OLE instruction to the contents.
- **MD501 on page 18** continues from page 17. The Kingsbury Jn Down Derby WW.4825–WW.4827, Limit of Shunt WW.1823 and Up Whitacre WW.6950 to Kingsbury Jn now share one WWNL track-circuit bullet. The former separate WWNL NL wording is gone.
- **MD801 on pages 32–33 and 53** covers changes to axle counters and Line Clear Verification. Both tables revise Down Wellington into separate sections at Wolverhampton North Jn, WSJ1, Madeley Jn, Donnington Jn, Wellington and GW731. Both omit the previous Donnington–Oxley Up entry. Only p53 retains the Up return between GW731 and Wellington. The instruction dates change to 29/08/2026. **Preserve the different printed start mileages** for the section ending at Madeley Jn, 144m 19ch on p32 and 144m 18ch on p53. No common value inferred.
- **Page 60** contains a general instruction dated 19/09/2026. New North West & Central guidance on reporting objects on overhead line equipment, the conditions for authorised movements, pantograph checks and uncertain obstructions. No individual LOR assigned.

No other aligned embedded-text changes through page 588. For publication, refresh physical page references even on unchanged operational items.

## Route clearance

Compared all 157 physical pages in the route-clearance module from September 2026 (588–744) with December 2026 (589–745). Every source page moved forward by one. The results below refer to physical PDF pages.

**One clearance result changed.** Table D2B on December page 634, printed page 20C, shows MD101, ELR LEC1, Watford South Jn – Bletchley South Jn (17m 06ch to 46m 41ch). Class 387 changed from R3 to Y. The former prohibition at Hemel Hempstead Up Siding platform no longer appears in that row. Class 378 still has R1 and R2. All six other class cells retain their prior values. The printed Last Updated date changed from 06/06/2026 to 31/10/2026. The September website dataset retains the original R3 and note at source page 633.

December page 589 updates the module change-date list for printed pages 1, 2, 20C and 20D to 05 December 2026. No substantive change was found to printed page 20D (physical 635). No other source text changes were found in the module, including general notes at 593, Loading Gauge, Locomotive Gauge and the additional D5C/D5D tables.

| Table | September | December |
|---|---:|---:|
| Index, contents, notes and blank pages | 588–593 | 589–594 |
| D1A | 594–605 | 595–606 |
| D1B | 606–618 | 607–619 |
| D2A | 619–632 | 620–633 |
| D2B | 633–642 | 634–643 |
| D2C | 643–654 | 644–655 |
| D3 | 655–664 | 656–665 |
| D4A | 665–673 | 666–674 |
| D4B | 674–683 | 675–684 |
| D4C | 684–693 | 685–694 |
| D4D | 694–702 | 695–703 |
| D5A | 703–710 | 704–711 |
| D5B | 711–720 | 712–721 |
| D5C | 721–733 | 722–734 |
| D5D | 734–744 | 735–745 |

All page pairs were compared by text and rendered at 130 dpi. Both changed pages were checked visually in the two editions. Rendering differences also occur on other pages, so binary equality alone cannot identify operational changes.

The original website source crops place Watford South Jn at 17m 06ch on MD101/009 and Bletchley South Jn at 46m 41ch on MD101/021. Check that these exact names appear in structured locations when updating the website so the clearance applies inclusively from SEQ 009 through 021.

Independent character-position comparison found identical non-whitespace character sequences on the other 155 pages. The largest positional shift among these characters was 0.452 PDF points.
