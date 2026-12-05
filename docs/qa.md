# Quality assurance and outstanding checks

This development branch is a release candidate, not a completed release. Automated checks cover record ID consistency, source locators, search index coverage and internal file links. They are not a substitute for private publication review or human accessibility assessment. Actual CI and browser results must be recorded before approval. No Lighthouse, WCAG or performance scores claimed until measured.

## Recorded checks

- Run 47522470394: export consistency, internal links and search tests passed; 8 records, 13 collections and 8 indexed rows. Synthetic search times 0/1/12 ms at 1k/10k/100k rows; index builds 5/114/408 ms. Not field performance.
- Run 47523531135 (ba326c6036af410d10a2d161dff2edc4c6fb9fcc): export validation, deterministic generation, search tests, preservation ZIP integrity and reproducibility, and artifact upload all passed. Artifact 15933889872 expires 19 December 2026 UTC. This is not a Zenodo deposit.
- Pass 3 adds Chromium functional, mobile/desktop, no-JavaScript and axe audits, screenshot artifacts, generated collection record sections, dynamic dataset page and sitemap. Browser results and independent/manual review remain release gates; record actual results when available.

- Run 47563305978: Chromium functional checks passed (homepage search, record navigation, citation clipboard, keyboard skip link, no-JavaScript fallback and 320/768/1440px layouts). axe audited 33 pages; 32 returned no findings, and research-directory.html returned one serious colour-contrast violation affecting five in-page navigation links. The CSS contrast correction is included in the following commit, with coverage extended to all public HTML pages. Do not mark the finding closed until the next run passes.

- Run 47563558785 (01b8ee4f599e4e036382b043a5679f67c19100bd): all 46 public pages passed 320px checks; no axe violations were reported. Functional Chromium tests and all data, generation, search and preservation checks passed. Generation verified 32 files. Preservation ZIP had 12 members, SHA-256 180e43d78f85889fc3f76ec13372f1244c01bbb62400618526da35af66525d2d. No manual WCAG certification or field performance claim.

Pass 4: stable path/source checks, anchor checks and generator scaling changes; added six-report Lighthouse workflow (mobile/desktop homepage, search and representative record). Actual outcomes remain pending. Target exceptions require review; collecting reports does not mean scores meet target. See quality-gates.md.

- Run 47564265211: six Lighthouse lab reports, all performance/accessibility/SEO 100; best practices 96 in all six. Desktop LCP 241–293 ms; mobile 902–1289 ms; CLS 0 throughout. Best-practice target exceptions are unresolved. A subsequent change adds audit-level failure detail to the summary. No real-user data claimed.
- Pass 4 also adds thematic reading rooms using existing reviewed summaries, a rights-gated empty media registry and renderer, and a deterministic allowlisted website release ZIP. Validate all new outputs before release. No new historical evidence, imagery, independent review or external deposit asserted.

- Run 47564667540: all 47 public pages passed narrow-width checks, no serious/critical axe findings, 33 generated files verified, dataset ZIP and 67-file website ZIP both passed reproducibility and readback. Six Lighthouse reports measured 96–100 performance, 100 accessibility/SEO, 96 best practices; the latter was attributed to browser console errors. Added explicit local SVG favicon across all pages as a likely remediation for missing default icon requests, plus console/HTTP diagnostics and archive inclusion. This is a hypothesis pending the next audit, not a confirmed root cause. The favicon is an original decorative monogram, not a historical asset or official insignia.

- Version 1.1 initial discovery run 47565893513: all three jobs passed. New teaching and institutional output generation, citation/scope consistency tests and packaging are subject to the next run.

- Run 47566691024: all three jobs completed successfully, 55 public pages checked at 320px, zero serious/critical axe findings, 11 Node tests passed, 66 generated files verified, 84-file website candidate and four resource packages reproduced. Added offline handoff comparison tests; results pending next workflow. No private SQLite connection or evidence verification asserted.

Version 1.1 preservation extension adds an independent archive verifier and corruption, unexpected-member, incomplete-checksum and inconsistent-rights tests. Results must be recorded from CI. No external archive submission claimed.

- Run 47567341078: all three jobs passed; six Lighthouse mobile/desktop reports scored 100 in all four categories, 66 generated files, 84-site-file candidate, independent preservation verification passed. Subsequently main advanced to dataset 1.1.0 (42 reviewed records, 34 added), requiring reconciliation and fresh checks. Preserve the exact public input files and existing paths; rebuild derived pages and exports before publication. Owner granted publication approval for the website improvements on 6 December 2026 NZDT. Independent human accessibility, institutional and rights review remain distinct.

Geographical supplement: added two factual station references with exact gazetteer IDs, accuracy notes, attribution, licence link, source URL and source locator; no source narrative or image copied. Owner approval recorded. The 42-record historical input and private library remain unchanged; fresh automated validation required. See maintenance note for remaining review limits.

Photograph acquisition workflow 47572476458 succeeded for both exact source JPEGs; resized copies have recorded dimensions and hashes. Gallery validation checks actual JPEG dimensions and digest, browser checks decode both images. Owner authorised publication. Rights statements distinguish explicit worldwide dedication from US government public-domain status. Final CI required on combined 62-record dataset 1.3.0.
