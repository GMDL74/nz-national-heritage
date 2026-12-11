# Release acceptance matrix

A successful workflow is necessary, but does not establish factual truth, legal clearance, external acceptance, or full WCAG conformance.

| Gate | Required evidence |
|---|---|
| R12/R18/R20/R24 | Current private review of exact approved projection and source/rights/privacy/cultural scope. No private receipt in public Git. |
| Stable IDs and records | Approved IDs and canonical paths unchanged; documented withdrawal decisions where applicable. |
| Public export | JSON/CSV/scope/source consistency; no unexpected fields or private material. |
| Static generation | Reproducible output; no stale record paths or broken internal links/anchors. |
| Search | Full approved index coverage, accent-insensitive search, filters, failure handling and synthetic scale checks. |
| Accessibility | Zero serious/critical automated findings; manual keyboard, screen reader, zoom and reflow review; no claim of certification. |
| Browser | Search, citation copying, no-JavaScript fallback and representative mobile/tablet/desktop layouts. |
| Performance and SEO | 36 Lighthouse lab reports across 16 representative pages (including the four expanded historical collection and research guides), mobile and desktop, including three runs each for mobile homepage and search. Retain all measurements and report min/median/max. Targets performance and SEO ≥95, accessibility and best practices 100 where achievable, LCP ≤2500ms, CLS ≤0.1, TBT ≤200ms, no console errors. Exceptions logged and resolved or explicitly reviewed before approval. |
| Preservation | Reproducible ZIP, verified members/checksums, documented rights and restore procedure. |
| Release authority | Owner approval of exact version, release note, backup/rollback and live verification after actual deployment. |

Do not treat a public development branch as private staging. Never upload confidential or unresolved material, private databases, approval logs, keys or secrets. Do not merge this draft merely because automated tests pass. A release requires the applicable private evidence and owner gates.

Lighthouse is a laboratory audit, not field Core Web Vitals: https://developer.chrome.com/docs/lighthouse/overview/ . Record the actual report and date; performance scores may vary between runs.
