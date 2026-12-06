# Final prestige audit — initial defect and evidence register
Date: 6 December 2026. Scope: public website, not the private master evidence library.

Baseline: f45710db8620bd97d4b36940745ec9441cbe8622; Pages deployment 47620358692 succeeded. Validation runs 47614849088 and 47614853213 passed. Dataset ZIP SHA-256 d65edbea2616721004b73a36e464ff259b3ce8f26731032de330d50189e72186.

| ID | Area | Current issue and decision |
|---|---|---|
| FQ-01 | Mobile homepage | Prior scores 91–96; LCP 1802–1803 ms; TBT 210–380 ms. Repeat three measurements before optimising. |
| FQ-02 | Mobile search | Prior scores 92–96; LCP 2203–2565 ms; TBT 190–260 ms. Repeat three measurements; preserve fail-closed indexing and filters. |
| FQ-03 | Audit coverage | Expand from 3 to 12 page types, 28 reports; retain every exception. |
| FQ-04 | Layout | Extend representative screenshots at 320/768/1440 to visual archive, publications, learning and teaching. |
| FQ-05 | Privacy | Check unsolicited third-party HTTP(S) requests in browser suite. |
| FQ-06 | Accessibility | Prior PR run reported zero axe violations on 245 pages; independent manual screen-reader, zoom and real-device review outstanding. |
| FQ-07 | Preservation | Verify unchanged 196-record projection and reproducible packages; private backups not independently verified. |
| FQ-08 | Teaching and institutions | Independent educator, classroom and institutional review outstanding. |
| FQ-09 | Image rights | Upham artwork withheld; 11 approved images live. |
| FQ-10 | Social | Platform-specific preview rendering and caching untested. |
| FQ-11 | Hosting boundary | Validated allowlisted ZIP does not prove live hosting is allowlist-limited; verify repository and deployment separately. |
| FQ-12 | External preservation and impact | No DOI registration, visitor counts or independent adoption established in this pass. |

Initial audit register, not a final pass certificate. No new historical findings, independent human review or external endorsement asserted. Review measured results and retest achievable repairs before declaring phase 14 complete.

## Expanded baseline measurements

Exact revision efd79042f102d3a9fe48334a4cc5e4cf353689f3, workflows 47621653150 and 47621657494. All 6 jobs passed. 54/56 measurements met all thresholds; both exceptions were mobile exhibitions (performance 94/95, LCP 2630/2552 ms, TBT zero, CLS zero). All 56 accessibility, best-practices and SEO scores 100. Mobile homepage six runs 95–100, LCP 1802–2252 ms; search six runs 98–100, LCP 1503–2254 ms. No unsolicited third-party HTTP(S) requests or axe violations in either browser run. Static site and preservation archives identical to prior production. FQ-01/02: baseline repeated tests meet targets; monitor subsequent runs. FQ-03/04/05: expanded automated checks passed. FQ-13: mobile exhibitions LCP consistently above target. Candidate remediation: restrict existing optional webfont stylesheet to desktop on exhibitions only, following the existing homepage breakpoint. Preserve all 196 record cards, images, source attribution and reading-room navigation. Confirm via exact-revision expanded measurement; do not assert improvement yet. No other presentation changes.
