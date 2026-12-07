# Website version 2.0 candidate — 7 December 2026

Website feature upgrade only; dataset 1.11.0 is retained from main; no historical evidence changed by this website candidate. No additional evidence, reviewed records, external adoption, traffic or DOI is claimed. The private SQLite database must never enter this repository.

## Implemented in this candidate

- Homepage visitor pathways for family research, learning, release history and evidence contributions.
- Separate scoped spelling/initial suggestions for otherwise empty exact search results; no inferred aliases are stored.
- RIS and BibTeX exports using existing record title, ID, dataset version, canonical URL and verification scope; no new biographical claims.
- Contribution centre on the existing corrections page with email-first privacy and permissions guidance; no upload service or automatic publication.
- Homepage social preview uses the existing attributed Sixth Contingent image.
- Public-benefit measurement plan and annual reporting guidance; no tracking.
- Existing responsive design, stable URLs, archival provenance and educational content retained. Added regression tests.

## Phase two additions

Reconciled with dataset 1.11.0 on main. All 211 prior record objects were checked against the new public export, and all six additional record objects retained. The website candidate changes no public evidence data.

- Separate spelling/initial suggestions now require distinct title words.
- Record-specific email drafts prefill only public identifiers, canonical URL and dataset version, with privacy guidance; sending remains a visitor action.
- Citation export character escaping improved. Added real browser download, suggestion, contribution and learning exercise tests.
- New catalogue-versus-original learning exercise based on the existing Hugh Ross summary and explicitly limited verification scope. Not a new teaching-pack dataset or historical record.
- Published corrections section explains the register procedure without asserting a zero-correction count.

## Remaining release gates and dependencies

- All GitHub Actions data, deterministic generation, browser/axe, performance and packaging checks must pass; manual keyboard and screen-reader testing remains required.
- Expand the archive, biographies, geographical points and genuine aliases only through approved public projections from the private evidence library. Preserve date meanings and independent source locators. No artificial record-count targets.
- Maps already offer reviewed gazetteer points and evidence cards. Add further points only after source and precision review; no guessed coordinates.
- Expand teaching packs after evidence and educator review; the current learning centre and teaching packs remain available.
- Define cultural governance in consultation with relevant Māori knowledge holders; the contribution notice is not a claim of endorsement.
- Establish a correction register only for actual approved decisions, with withdrawal/privacy safeguards.
- Owner must approve contributor/licence metadata and complete Zenodo upload; use the existing preservation workflow and independently verify the downloaded archive. Record only a registered DOI.
- Verify Search Console coverage, external links, and a custom domain only after account access, ownership and DNS approval. Keep canonical URLs unchanged until migration is tested.
- No analytics until privacy assessment, method and reporting definitions are approved. Record actual feedback and uptake rather than inferred impact.
- Do not merge over the existing chronology, founder governance or Lost Voices branches without reviewing overlaps. No production deployment is authorised by this candidate.

AI-assisted implementation; owner review and independent validation outstanding.

## Validation follow-up

Phase one workflow 47751275129 completed successfully. In combined workflow 47752087768, data/generation/package validation passed; the browser suite reached the second suggestion assertion after exercising citation downloads, record correction links and the surname typo result. It timed out because the test supplied a middle initial not present in the actual published title (William Hardham). Corrected the browser fixture and added a regression test against the real public index. The revised workflow must pass; no accessibility or release certification is inferred.

## Visitor research shortlist and SEO reconciliation

Reconciled with main 0deacdeeb296351c4e9b8dedeb20569f9e17f593, retaining the merged SEO title, description, audit, IndexNow workflow and public verification key; homepage social preview still uses the attributed Sixth Contingent image. Added optional browser-local shortlist on search and spelling suggestions. Saves only explicit public record IDs (max 100), resolves titles/links against current index, identifies unavailable IDs without reproducing withdrawn content, supports remove/clear, handles blocked storage and requires no account, tracking or server storage. Existing search and static fallback retained. Browser and unit regression tests added. No personal notes or historic evidence stored in this feature. Fresh combined CI required; prior pass does not certify new code.

Concurrent main update 51388a66b89858c637ace31eb4a97acf111e0807 advances the existing public dataset to 1.12.0 (219 records). All 217 previous record objects matched exactly. Reapplied only the website discovery, search/shortlist and public-benefit sections to latest generated pages; preserved all current public data/record blobs. Fresh CI required.

## Downloadable personal research folders

Search shortlist exports as human-readable UTF-8 text or structured JSON. Resolve saved IDs against a fresh current public search index and full public projection only on an explicit download action. Include title, stable ID, current dataset version, date meaning, summary, source IDs/titles/URLs/locators, scope, attribution, reuse notice and archive citation. Unavailable saved IDs are omitted and counted, never reproduced as historical content. Reject inconsistent release/version, selected record/index mismatch and failed data requests; recheck release metadata before/after. This is not a transactional snapshot or permanent backup, nor does it include original scans or private notes. Downloads use local browser Blob URLs; no server-side folder or user account. Added unit and actual browser-download regression tests. No historical data edits; combined CI required.

## Side-by-side record comparison

Visitors select two distinct available saved IDs and explicitly request comparison. The same fresh public projection/index validation as research folders resolves source references, recorded date meaning, summary, verification scope, attribution, reuse and versioned archive citation. Desktop two-column layout; narrow screens stack full cards. No inferred matches, relationships or historical conclusions. Changing selection or shortlist invalidates prior comparison; missing/changed records fail closed. No query/selection transmission beyond ordinary public data requests. Added unit and browser tests for selection constraints, mixed-release rejection, source accuracy and responsive layout. No evidence files changed; new exact-head CI required.

## Enhanced source-led browsing filters

Added optional date-meaning and exact public source-identifier facets with counts scoped to the selected collection (before other filters), plus recorded-decade shortcuts that populate the existing year range. Date ranges count overlapping recorded periods, not event frequency. Facets are derived from the existing compact index; no new dates, categories or evidence. Lazy-populate optional controls on opening or a deep link, keep the existing keyword/collection/conflict/type and date controls, preserve shareable filters and scope spelling suggestions to exact filters. Reject reversed or non-integer year ranges. Added real-data unit and deep-link/clear browser checks. No public evidence changes; new CI required.

## Optional recently viewed records

Off by default. Explicit opt-in in the search page; record-page citation script records only valid public IDs, newest first, capped at 12, with no timestamps, search terms, titles or notes stored. Search panel resolves IDs against a fresh public index, omits unavailable records, supports clear and disable, and states local/shared-browser limits. Record pages link back to this panel without altering generated historical HTML. No server-side tracking, account or data collection; browser history is separate. Privacy page updated. Unit and browser tests cover opt-in, ordering, deduplication, disabling, clearing and blocked storage. No evidence edits. Fresh CI required.

## Visual refinement and current-main compatibility

Search controls now precede optional research tools; closed tools form a compact two-column group on wide screens and expand to full-width on interaction. Search results use a consistent archive-card hierarchy with the actual collection, date and date meaning, unchanged summary, context, stable ID, review status and save control. Record-only CSS improves line spacing, source links, verification panels and small-screen reading; no historical HTML regenerated for presentation. No new imagery, fonts, scripts or third-party resources. Retained latest main f785abc06f270c46a32f39c4ba463883087dac55 educational guide v1.1.0, separately allowlisted its CSV/JSON pair and checked matching contents, preserving the old version. Core historical dataset remains 1.12.0. Browser assertions cover layout order and metadata. Human visual review and fresh exact-head CI outstanding.

## Mobile performance and deterministic generation repair

Visual candidate aabc1515b7dcfd36133a88b343b7056577614593 passed browser testing but failed deterministic generation at datasets.html: the latest main page included Lost Voices guide v1.1.0 and preserved v1.0.0, while the generator emitted only v1.0.0. Generator now reproduces the exact current published section, preserving both guide links and counts. Previous PR Lighthouse workflow 47758958455: 27/28 reports met all targets; mobile search 94/98/98, LCP 1825/2409/2409 ms, TBT 273/0/0 ms. All other scores 100; no layout shift or console errors on search. The isolated TBT exception is not proof of a particular code bottleneck. Reduce repeated preparation by caching validated per-scope index promises (evict failures), cooperatively yield between browser shard batches and preparation, compute relevance scores once per matching record, and cache collection labels. Preserve full 25-result pagination, same ordering and all search features; no new requests or dependencies. Invalid browser year fields fail closed. Added regression coverage for cache reuse, ordering, yields and failed-load recovery. Fresh CI and paired performance measurements required; no speed improvement claimed until measured.
