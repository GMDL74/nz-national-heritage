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
