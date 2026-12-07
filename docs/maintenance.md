# Public archive maintenance and release control

## Architecture
Static HTML/CSS/JavaScript, GitHub Pages project subpath, no private database or tracking. Existing reviewed JSON, CSV, scope register and compact collection-sharded search index remain authoritative public inputs. Stable record filenames and IDs are preserved. The private SQLite evidence library remains authoritative for research and approval, not this repository.

## Release boundary
1. In the private workspace, verify evidence, rights, privacy and cultural authority; obtain publication approval. Export only explicitly approved public fields using a strict allowlist. Do not copy the private database to a public branch, even temporarily.
2. Generate public records, CSV, verification scope, collection shards, static record pages and browse counts from the same approved release. Inspect all free-text fields privately. Validate the public output before any Git upload. A technical test cannot certify historical truth or rights clearance.
3. In a local clone create a development branch, run Python and Node checks, review the diff, and submit a PR. Check representative pages using keyboard, screen reader, 320px viewport, 200% zoom, and Lighthouse; test clipboard, search deep links and no-JavaScript browsing. Record actual results; do not claim conformance from automation alone.
4. Approve and merge only after gates pass. Existing Pages deployment uses the main branch; confirm settings and deployment outcome in GitHub. Roll back by reverting the merge, not by deleting history. Never put sensitive information in a revert or commit; if exposed, stop publication and initiate incident remediation.
5. Preserve a versioned offline copy of approved files, SHA-256 manifest, release notes, field definitions, per-item rights and source locators. Restore-test in an isolated folder. Deposit only approved datasets in Zenodo after rights and licence review; record actual DOI after registration. No DOI currently asserted.

## Decision register
- Retain forest green, parchment, gold and native fonts: no external font/privacy/performance dependency.
- Use selected records rather than unsupported imagery; no new historical claims or unapproved media.
- Preserve existing sharded search; add year ranges, record-type facets, source-title search, relevance and shareable queries. Dates are record dates, not necessarily event dates.
- Chronology reflects published record dates, not inferred event sequences. Maps, oral histories, scanned document viewers and biographical enrichment require approved evidence and rights.
- Benchmark references: DigitalNZ search filters (https://digitalnz.org/help/how-to-search-digitalnz), Papers Past search guidance (https://paperspast.natlib.govt.nz/help/searching-papers-past), Library of Congress item rights guidance (https://www.loc.gov/legal/security-copyright-and-privacy/understanding-copyright/), WCAG 2.2 (https://www.w3.org/TR/WCAG22/). Independent inspiration, no affiliation.

## Outstanding gates
Browser-based accessibility, responsive and performance audits; full search scalability measurement; historical image rights clearance; private exporter integration and release approval; structured data and reusable site generator; reviewed geographical records and document scans; Zenodo registration. No external endorsement, review or usage asserted.

## Generation and preservation

Use `node tools/generate.cjs` after updating approved inputs; use `--check` before committing. It generates all record pages, search shards, archive counts, chronological browsing, collection evidence sections, static search fallback, dataset download page and sitemap. Collection research guidance outside generated regions is retained. The CSV remains a separately approved public export and must match the JSON. Stale generated record paths require an explicit withdrawal/redirect decision. Run `python3 tools/package_release.py --output ../heritage-preservation` to build the tested public-only preservation candidate. See [preservation guide](preservation.md). No private SQLite integration or blanket licence is implied.

See [private/public integration contract](integration-contract.md) for R12/R18/R20/R24 compatibility, reviewed projections and withdrawal boundaries. No direct SQLite connector is asserted.

Review [release acceptance matrix](quality-gates.md) before owner-approved publication. Lighthouse lab reports are archived with CI artifacts; they do not represent visitor field measurements.

The generator also produces thematic reading rooms from the existing reviewed summaries and supports locally hosted, rights-reviewed document pages through `data/media.json`; no actual historical images or scanned documents are included yet. See the media rights register. The public site never treats a thematic grouping as a new historical discovery.

Build a static website release candidate with `python3 tools/package_site.py --output ../heritage-static` after generation/validation. It includes sitemap-approved public pages, required assets/data and explicitly listed documentation, checks all internal file references against the candidate, verifies checksums/readback and reproducibility. Excludes tests, tools, private databases and unregistered media. Download the `static-website-release-candidate` workflow artifact before expiry, extract `site/` into a local preview, and obtain owner approval before any hosting change. Current GitHub Pages settings are not changed by this operation.

## Evidence discovery and accountability

Version 1.1 development adds a derived source catalogue, existing award-profile people index, reviewed-text place index and machine-readable output snapshot. The place registry requires exact quoted strings from approved titles or summaries and existing source IDs. Geographic centroids require separate reviewed source URLs, locators and explicit approval; the GeoJSON is empty until these exist. Do not infer event locations, routes, identities or relationships. Public-benefit figures count measurable archive outputs only; unknown usage and adoption are null, not invented zeros. Generated outputs are included in the static website candidate.

Version 1.1 adds two printable source-linked teaching activities and two institutional finding-aid candidates, generated from the same reviewed records and verification scope. Teacher validation, institutional submission/acceptance and rights review for external reuse remain separate. No curriculum endorsement or new research discovery is claimed.

`python3 tools/package_resources.py --output ../heritage-resources` produces four deterministic candidate ZIPs: two teaching activities (student worksheet, teacher notes, cited evidence) and two institutional finding aids (evidence dossier, structured records and draft covering letter). The generator uses the exact reviewed public data and checks ZIP readback, hashes and reproducibility. These are candidate resources, not submitted or accepted materials. The CI artifact expires; keep approved copies offline. No external correspondence is sent.

Evidence connections are generated from shared source identifiers and exact place mentions, without asserting personal or event relationships. The interactive filters are local and preserve static no-JavaScript access. The coordinate-grid renderer requires separately approved point data; an empty register generates no plotted points. Its synthetic projection test is not historical research.

Use the offline handoff audit in integration-contract.md to compare exact reviewed website-normalised exports against the currently published baseline before transfer. It is deliberately not a SQLite importer or approval system. Private evidence review and stable ID history remain canonical upstream.

The independent preservation verifier now tests the actual downloaded ZIP independently of repository data, checks its internal rights register, and compares exact hashes. Use the Zenodo deposit worksheet for owner-reviewed metadata and the actual registration procedure. No automatic upload or DOI assignment.

Geographical supplement 1.0.0 adds Scott Base (AADC 114326, unknown precision/status) and Mirny (AADC 2497, 200 m accuracy), as attributed gazetteer reference points, not centroids. Source data credit and CC BY 4.0 link appear in the cards and GeoJSON. Owner authorised Antarctic visual publication; source pages and their licence footers were inspected. No canonical private seal is asserted. The record dataset remains unchanged. The original polar and world schematics are not navigation maps. Hallett Station remains unplotted pending exact identification; NZHistory TAE499 is linked only because reproduction permission is required. Inaccessible photograph leads remain private.

Photographic supplement: two contextual Antarctic images are in the separate public photograph gallery register, not attached as proof of unrelated historical events. The first is an author-dedicated public-domain image; the second is a US federal government photograph with US public-domain status. Original source, rights, SHA-256, derivative SHA-256 and actual JPEG dimensions are preserved. Original full-size images remain at their source. No claim of a universal copyright status for the federal work.

Premium visual supplement: editorial-visuals.json contains three acquired assets with original and derivative hashes, documented reuse and explicit collection/record placement. The original Antarctic gallery is reused without changing its source register. The static generator renders a visual archive, homepage hero and collection cards, banners on five relevant collections, a Lost Voices guide banner and a sourced Hardham portrait. Portraits and group images are shown without content cropping. No unrelated record thumbnails or generated substitute images. Images carry item-specific credits and licence links. The public record dataset remains unchanged.

Visual supplement 2.1: three added source-attributed assets (Warner letter, Korea service medal, Parnell memorial). Educational and family/document recovery placements are contextual examples, not new record evidence. The campaign medal is not a gallantry award. All eight editorial/gallery sources have 640px maximum-edge WebP display copies derived from the checked JPEGs. Original licence and larger JPEG retained; original and derivative checksums recorded. Mobile browser must decode WebP, desktop JPEG. Static archive includes all responsive derivatives.

Visual supplement 2.2: adds Mount Maunganui surf lifesaving training photo (QFSE Media, requested attribution http://www.businesscompass.co.nz, CC BY-SA 3.0 NZ), inspected catalogue https://commons.wikimedia.org/wiki/File:New_Zealand-1842.jpg, original and derivative digests recorded. The visual index has stable anchors and collection links. Record restoration and oral history use source-led features based on existing reviewed records; no unverified photograph, recordings or claims of consent. Eleven collections have imagery and two have evidence-first features. No historical record edits.

## Lost Voices educational supplement packaging safeguard

All three approved source-guide editions (1.0.0, 1.1.0 and 1.2.0; 9, 11 and 13 entries respectively) remain separate from the reviewed historical dataset. The static website packager enforces exact metadata/field names, non-empty required fields, edition-specific version/classification, unique IDs within each edition, credential-free HTTPS source URLs and exact CSV headers/rows. An empty date is permitted only where the date meaning explicitly identifies a catalogue/context entry, not a dated event; this preserves an existing documented undated entry in both later editions without inventing dates. Regression fixtures stay in tests, not public exports. This is technical verification, not new evidence or rights review.
