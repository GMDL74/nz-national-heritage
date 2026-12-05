# Quality assurance and outstanding checks

This development branch is a release candidate, not a completed release. Automated checks cover record ID consistency, source locators, search index coverage and internal file links. They are not a substitute for private publication review or human accessibility assessment. Actual CI and browser results must be recorded before approval. No Lighthouse, WCAG or performance scores claimed until measured.

## Recorded checks

- Run 47522470394: export consistency, internal links and search tests passed; 8 records, 13 collections and 8 indexed rows. Synthetic search times 0/1/12 ms at 1k/10k/100k rows; index builds 5/114/408 ms. Not field performance.
- Run 47523531135 (ba326c6036af410d10a2d161dff2edc4c6fb9fcc): export validation, deterministic generation, search tests, preservation ZIP integrity and reproducibility, and artifact upload all passed. Artifact 15933889872 expires 19 December 2026 UTC. This is not a Zenodo deposit.
- Pass 3 adds Chromium functional, mobile/desktop, no-JavaScript and axe audits, screenshot artifacts, generated collection record sections, dynamic dataset page and sitemap. Browser results and independent/manual review remain release gates; record actual results when available.
