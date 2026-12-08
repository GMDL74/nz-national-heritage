# Version 3.0 — research and discovery foundation

Owner authorised development on 8 December 2026. This branch is the first increment, not a claim of live AI research or verified new discoveries.

## Boundaries
- Existing SQLite master remains authoritative and private. The new local staging tool does not open or modify it. Use a separate private staging database outside the repository.
- GitHub Pages remains the public presentation layer. No public upload endpoint or credentials in browser code.
- Only rights-reviewed projections enter public exports. A match is not an identity decision. Human review remains required for publication.
- Never put private datasets, leads, secrets or staging databases into public GitHub branches, issues, logs or artifacts.

## First implemented increment
Strict JSON evidence schema: source HTTPS URL, exact locator, declared provenance origin, original name, typed identifiers and typed ISO dates. Origin labels are reviewer-supplied; different labels are not proof of independent sources. Idempotent SQLite staging; normalized-name and scoped-identifier candidate groups; precision-aware date conflicts only for shared identifier candidates and distinct declared origins. Oversize candidate groups are counted and withheld. No automatic merging, inferred relationships, or publication.

Local usage, after review of input and with private storage:
```
python3 tools/research_staging.py --db /private/research/staging.sqlite --input /private/research/reviewed-batch.json --private-leads /private/research/leads-001.json
```
The output path must be new. Standard output contains aggregate counts only. On systems without POSIX file permissions use equivalent access controls. Run synthetic tests with `python3 -m unittest discover -s tests -p test_research_staging.py`.

## Next increments and acceptance gates
1. Build a manifest-driven unified public search with source-specific lazy loading, mobile pagination and distinct reviewed/finding-aid counts. Stress-test 150k synthetic rows; no raw source mirror.
2. Map licensed source adapters to the staging schema, preserve source checksums and exact locators, add transactional batch provenance and explicit review decisions. Connect the actual private master only with a reviewed schema adapter and backup.
3. Add external provider connectors (DigitalNZ and others) only after confirming permissions and credentials; rate limits, retry caps, source lineage and exact citations. No generic scraping or automatic attribution of a date.
4. Add evidence-backed entity resolution, conflicts queue, independently reviewed date assertions and collection membership reasons. Publish public-safe projection only.
5. Integrate profiles, Stories, 13 project collections, timelines, maps and education from one canonical entity/evidence model. Avoid double-counting and unsupported links.
6. Add scheduled private ingestion and discovery runs, reproducible tests, rollback, accessibility, privacy/cultural safeguards, archive preservation and public-benefit reports.

No external accounts or master database are connected by this increment. Tests use synthetic data only.
