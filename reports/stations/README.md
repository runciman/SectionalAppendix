# Station name audit

[Reference CSV](https://github.com/runciman/uk-railway-stations/blob/main/stations.csv) · 2,597 rows · SHA-256 `a637a2db6827dd9302fbab1936e3a73affa9b1b270233e6d6c987317eeeb2bef`

| Edition | Diagrams checked | Records with added labels | Labels added | Records with search aliases | Total records changed |
| --- | ---: | ---: | ---: | ---: | ---: |
| September 2026 | 3,117 | 613 | 896 | 27 | 632 |
| December 2026 | 3,119 | 603 | 888 | 27 | 622 |

[Diagram inventory](diagrams.csv) lists every indexed page by physical PDF number, route and sequence. Blank addition columns mean no change. Counts include repeated appearances and both editions. Some records have both a label and an alias.

The comparison used location fields, including intermediate stops, before checking cached OCR and printed label strips. It grouped byte-identical scans by SHA-256, leaving 3,887 distinct images. A route title, substation, level crossing or signal box alone does not establish a station. The diagram takes precedence over the appendix location index. Search aliases use the reference list's wording and are separate from the source transcription.

[Review list](review.csv) records 32 rows in each edition where the reference name did not resolve to a distinct location under the comparison rules. Matching ignores case, punctuation and some qualifiers, including London prefixes, mileage and TEP suffixes. A match is name-based and does not confirm a unique CRS code. Some discrepancies concern spelling, geography or coverage. The list is not evidence that all of these stations are missing from the diagrams.

The CSV has no diagram identifiers. Label detection can miss faint or split text, so these checks do not guarantee complete station coverage. No names were assigned from coordinates alone.
