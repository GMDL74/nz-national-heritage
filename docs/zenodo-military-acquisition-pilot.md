# Licensed military source acquisition pilot

Four individually licensed Zenodo releases identified 8 December 2026. These are independent provider transcriptions, not verified project historical claims. Original data is not committed, logged, uploaded as an artifact or exported automatically. Downloads are bounded, checked against repository-published MD5 (integrity only), SHA-256 computed for provenance, then temporary bytes deleted. Spreadsheet counts include headers and may include notes or duplicates. Private master unavailable. No cross-source identity merging.

- https://zenodo.org/records/4456159 — Roll of Honour, Auckland Province 1914-1918-MS-2016-2.xlsx; CC BY 4.0; MD5 6630b62cf45f77bce90d61356fc26c94; provider count 7289.
- https://zenodo.org/records/3860962 — POW_WWII_MS_2009_8_Zenodo.xlsx; CC BY 4.0; MD5 dfde020b39444244d07b811851b51c8b; provider count 6587.
- https://zenodo.org/records/8180504 — RNZAF Biographies Deceased Personnel - CLEAN.xlsx; CC BY 2.0; MD5 cff297a04f48b59c41d54442eac8dd01; provider count not stated.
- https://zenodo.org/records/3530901 — 2NZEF - ALL Records, ALL Data, ALL embarkations 2018 no formatting.csv; CC BY 4.0; MD5 22fb326623d98371c9dc2b8f2c11e62c; provider count not stated.

Other useful provider datasets, link-only until rights confirmed:
- https://zenodo.org/records/3975227 — Auckland WWII Roll of Honour, 4,668 reported entries.
- https://zenodo.org/records/3955186 — German captivity POW register v2, 6,370 reported entries.
- https://github.com/AucklandMuseum/Collection-Data — older exports under non-commercial API terms; do not assume commercial reuse.

Use direct official dataset downloads for research. No auto publication. Confirm attribution, living-person/sensitive material review and schema before any later reviewed public projection.

## Follow-up diagnostic
The first four original files passed provider MD5 and structure checks in run 48018659126. The next run checks only the two remaining files, using the exact filenames and checksums published by Zenodo. German POW v2 is CC BY 4.0. WWII Roll of Honour has an open download but no explicit reuse licence visible; integrity checking only, no republication. Both sources remain link-only in the public library. Temporary files are deleted and no individual record values are emitted. No claim of acquisition success until the run completes.


## Projection schema discovery
Inspect the five confirmed CC BY releases using fixed header-label vocabulary, recording recognised columns and unmapped counts only. Do not print record values, addresses, names, or free text. First priority for a future reviewed public projection is the WWI Roll of Honour, with source citations and minimal necessary fields; do not assume a header mapping or that every row represents a verified deceased individual. Unresolved WWII roll remains link-only. No auto-publication or master writes.


## 2NZEF nominal-roll finding aid
The source has 124,630 CSV rows and 19 columns; actual schema profile confirmed Volume and Page at columns 2 and 3. New diagnostic pins the full source SHA-256, validates row widths and total, and aggregates strictly numeric volume (1–16) and page (1–10,000) locators only. Logs aggregate counts, format categories and digest, no source row values or personnel information. Do not assume the volume/page formats until this diagnostic succeeds. Future public finding aid requires review and exact digest validation; not a person index.


Run 48023057134: all 124,630 rows mapped to 3,210 distinct volume/page pairs across all 16 volumes; no exclusions, no ragged rows. Locator digest ee384efc81d6ad31bafd69ed433b3ff8a012c40c59a3fd48319ce78ef78c559a. Pin exact counts and digest; transport only volume, page and number of source entries for a public finding aid. No personnel records, private fields or original CSV are emitted. Separate from the historical record dataset. Website publication requires validation.


## Next collections: POW and RNZAF locator profiling
Three source SHA-256 values and known schema anchors pinned. Inspect 6,587 POW worksheet rows, 6,370 German captivity CSV rows and 3,967 populated RNZAF rows after first header. Only fixed archival-locator header vocabulary and identifier format counts may be logged. No names, raw rows, prisoner identifiers, sensitive biography details or inferred identities released. If usable archival locator columns are present, prepare a separate minimal or aggregate finding aid with source credit and verification gates.


Run 48024006110 verified all three source files. RNZAF column 2 is Online Cenotaph ID: 3,946 C-prefixed, 20 numeric, one other. Export only the 3,966 syntactically eligible archival IDs and exact primary worksheet row numbers after source digest/header validation. No biography fields, dates, names or source files emitted. Distinct ID count and export digest to be established from this run. POW sources have no recognised locator header under current fixed vocabulary; additional header mapping needed. This is a reference-only export, not publication of the underlying biographies.


POW header mapping: the prior strict vocabulary found no standard archival locator labels. Inspect only the known pinned primary header row (POW rank/initials/unit anchors and German POW number anchor already verified). Bounded header-only diagnostic logs no row values. Use the actual column names to select nonpersonal archival reference fields or aggregate dimensions; no inference of identity, no prisoner number export or personal fields at this stage.


Run 48024892004 confirmed the POW workbook's column 12 is 'Confirmed Cenotaph ID' and the German POW CSV column 9 is 'Online Cenotaph number'. Both are explicit provider archival identifiers. Add exact-label and pinned-source checks and aggregate ID-format profiling for these columns; count and hash the eligible pointer pairs without emitting their values. Exclude names, aliases, military/prisoner numbers, capture data, camp assignments, notes and all other personnel information. Subsequent reference-only publication requires confirmed counts and exact digest; no individual identity verification implied.


Run 48025139222 verified eligible source locators: POW register 6,580 rows, 6,576 distinct identifiers, 7 excluded; German captivity 6,368 rows, 6,365 distinct identifiers, 2 excluded. Pin each expected count and SHA-256 in the export. Output only institutional Cenotaph identifier and original worksheet row or logical CSV record ordinal, never prisoner numbers, names, aliases, camp assignments or notes. Distinct identifiers are within each collection; cross-collection overlap is not deduplicated. Website publication requires exact data and site validation.


Next stage: minimal individual name discovery for licensed RNZAF deceased-personnel source. Profile only dedicated surname and given-name fields, anchored to the verified workbook and Cenotaph IDs. Restrict candidate values to letters, combining marks and ordinary name punctuation; withhold ambiguous or malformed fields. Emit only header labels, aggregate counts and projection digest, not actual names or other personal information. Inspect source name-column semantics and review exceptions before publication. No full biography, address, family, health or other sensitive fields included. Source-listed names are not independently verified identities.


Run 48028629717 confirmed the exact dedicated name headers: column 11 'Surname' and column 12 'Firstnames'. The initial strict vocabulary did not recognise the unspaced label, so its zero eligible result is a mapping failure, not missing names. Pin both exact headers and rerun the aggregate-only profile. All 3,966 identifier-eligible rows passed the surname format check. No given-name values or additional fields have been released.


Run 48028838655 confirmed 3,965 eligible named source rows, one excluded identifier and one excluded given-name format. Pin exact count, unique IDs and rows, and projection SHA-256 885aee6023f659c3e6ea5a972c585af70ba5400e8cd4fc69b67d03895148ab03. Release only four columns: institutional archival identifier, original worksheet row, surname and firstnames. This is a CC BY 2.0 deceased-personnel source transcription, not independently verified identities or full biographies. No address, next-of-kin, alias, service number or other biography fields in export. Source attribution, field restrictions, CSV safety and exact-head checks required for website publication.
