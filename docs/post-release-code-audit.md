# Post-release engineering audit — bounded hardening checkpoint

Baseline: 0c03457c1037eeb3d6a2fede02db63ac4dff0116, verified live changed canonical HTML on 7 December 2026. Inventory: 451 tracked files, 59 code/test/workflow files from the initial tree survey (inventory includes generated styles). This is a staged audit, not a claim of exhaustive code review or perfect security.

## First repairs
- Consolidate public-record structural checks in the existing strict offline handoff validator; apply them before indexing and packaging, including exact JSON/CSV fields, duplicate keys, dates, release metadata, stable paths and source URLs.
- Reject empty userinfo, control characters and credential-like query/fragment parameters in the shared URL gate. Use that gate for educational guide packaging.
- Constrain registered media and shard paths; reject noncanonical, escaping and symlinked packager inputs including symlinked parents.
- Add synthetic regression tests for the path and URL boundaries. No synthetic fixtures in public output.
- No historical data, generated HTML, website assets or public release changes. Existing repository candidate remains live. Fresh exact-head CI required.

## Remaining audit areas
Search main-thread work and cancellation, interactive state restoration, responsive image candidate parsing and internal link parity, evidence snapshot schema, CSS accessibility, public archive allowlist vs actual hosted paths, CI maintenance and repeatable restore procedures. Private SQLite and human/rights reviews remain separate. PR #46 directory expansion and other existing branches are outside this repair scope.

## Phase 2 — search correctness and bounded work

First hardening head f89145f43aaadee45e2df18312755fbf321dff6b passed all three jobs (run 47804291784); 12 handoff and 17 preservation tests passed, 301 deterministic outputs, dataset and website ZIP checksums unchanged. All 28 lab targets met; mobile search LCP 1695/1806/1804 ms and TBT zero in each run. These are observations, not proof of consistent field performance.

Found that invalid compact rows could pass unpacking and remain cached when prepare() rejected their path or identity; cross-shard duplicate rows could similarly poison future retries. Validate identity/path before caching, and evict exact used chunk promises on prepare failure so corrected data can be re-fetched without deleting unrelated concurrent replacements. Filter work now parses recorded years only when date bounds are active, converts bounds once, and skips unused ascending-date preparation for descending sorts. Added recovery tests and output-equivalence matrix on the actual public index. No new historical claims or dataset changes. New browser/performance measurements required; no speedup asserted before measurement.

## Phase 3 — native navigation and invalid chronology state

Search repair head c136a0a1d3a153c9f5e96c1ea3135596c84c0ec1 passed core and browser jobs in run 47806141652, including all three added recovery/equivalence tests; dataset checksum unchanged. Performance result was not yet available when starting this increment.

Fixed direct native place/evidence anchors after filtered views: capture hidden target state before clearing a shared filter, and reveal/scroll on same-fragment ordinary link activation even when hashchange does not fire. Modified clicks and download/new-tab links are not intercepted. Chronology now hides stale entries and decade controls during invalid ranges, explicitly reports no results until corrected, and applies equivalent anchor recovery. Added simulated DOM and actual browser regression checks. No data, generated HTML, historical meaning or performance target changes. Fresh exact-head CI required. These are bounded interaction repairs, not full accessibility certification.

### Phase 3 regression repair and current-main reconciliation

Core validation and all 28 Lighthouse targets passed on 74c4da070618d4f0a37aa24a8c94602dfd14669f, but the browser suite failed at the first filtered SVG map link. SVG anchors expose target as an animated object, unlike HTML anchors, so the new guard could skip them; read the actual target attribute instead. Await the asynchronous native hashchange before checking first-click state, and retain the same-fragment regression assertion. The simulated anchor now models the SVG target property. Reconciled current production main a4c2e43bdfa4f172144cf8ee2fd8202ff66dee7f (research gateway) without discarding its additional browser test or package allowlist. All other gateway files copied by exact blob SHA; no historical data changes. Fresh integrated CI required before further work.

## Phase 5 — responsive image reference parity

Reconciled head df7c32561f8f8aadb127fb35750a7142c0e9b394 passed core and browser validation in run 47868782656, including native map links, 279-page automated axe scan and responsive widths. The independent historical dataset ZIP digest remains unchanged. Found that core HTML validation ignored srcset entirely while the packager treated the complete attribute as a single URL. Added one shared parser for explicitly local archive image candidates, with width/density descriptor and duplicate checks, and wired both validators to inspect each candidate. It intentionally rejects external/data URLs and ambiguous grammar rather than claiming full HTML srcset compatibility; normal existing image paths remain supported. Added positive and negative regression tests to the existing preservation suite. No website assets, data or generated HTML changed in this increment. Fresh exact-head CI required. Human screen-reader/zoom testing remains outstanding.

## Phase 6 — offline preservation integrity

Responsive-reference revision f368ddaab24dbe940d80bcbbcae3cf1b9d5ef5bb passed core validation, with 12 handoff and 19 deposit/packaging tests, 301 deterministic generated files, and unchanged dataset/site archive checksums relative to the preceding revision. Earlier reconciled head achieved 28/28 Lighthouse targets. Current browser/performance jobs were still in progress at the start of this increment. Hardened the independent offline verifier to hash and inspect one bounded archive byte snapshot, optionally compare a previously trusted SHA-256, reject nonregular ZIP members, reject duplicate JSON keys in rights and deposit metadata, recompute coverage from validated records and collections, and reject unexpected draft metadata fields/statements. Five synthetic test methods include altered metadata with recalculated internal checksums. No new historical material or generated site assets altered. Trusted digest is not authentication, rights clearance or private review; exact-head CI required.

## Phase 7 — deployment validation and gateway reconciliation

Preservation head 3830229d718a3c31b05a810247da796303c90925 passed all three jobs (47870520514), 12 handoff and 24 preservation tests, unchanged dataset SHA-256. Lighthouse 26/28 targets; mobile homepage TBT 441 ms (score 88), mobile search TBT 222 ms (score 96). No thresholds relaxed. Reconciled main 31d50b2da7cd2e6fb4bdf5660c7cb797142e8fe7 with exact expanded 190-resource directory, host register and expansion documentation blobs, plus its changed browser count assertion. Main pushes now run the archive validation workflow. Search discovery checks on asset/data changes and verifies sitemap, changed canonical HTML, representative pages and 19 explicitly listed critical runtime files before notification, even on asset-only or unchanged-page releases. Only changed canonical URLs are submitted; no extra notifications for unchanged pages. Added offline mocked live-check and notification regressions, pinned checkout with credentials not persisted. No actual external request from this draft; no claim of exhaustive live parity. Fresh CI required.
