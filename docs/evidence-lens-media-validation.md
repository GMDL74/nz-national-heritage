# Evidence Lens: media validation foundation

7 December 2026 NZDT. Baseline 78a92b19ac5aa151f9748c24132dbdbe1501e34a, dataset 1.14.0. Independent candidate branch heritage/infinity-evidence-media-gate-20261207; exact acceptance evidence belongs to the associated PR head. Linked Infinity checkpoint: PR #41. No public media or historical data changes.

Defect: the previous register validator accepted eight PNG signature bytes as an approved 1x1 image fixture. It also did not verify that declared width and height matched image headers. This can permit broken display or incorrect layout metadata even when a checksum matches.

Repair: inspect PNG IHDR, bounded JPEG frame headers and WebP container/header variants; require exact registered dimensions; reject malformed or missing headers and truncated first WebP chunks. Real tiny synthetic images and malformed-header fixtures exercise these checks. No new dependency. The register is currently empty; approved contextual visuals use their separate existing pipeline. This is a foundation for Evidence Lens, not a released viewer feature. Header validation is not full decoding, source verification, rights clearance or proof that all image bytes are valid. Actual rendered image/browser checks remain necessary before any document image publication.

Acceptance: relevant media tests and deterministic generation pass on exact head; no data or generated output changes; full release gates and approval before merge. Status at creation: NOT RUN. See PR CI for later evidence.

## Contextual visual archive inspection — follow-up

The existing rights-reviewed visual gallery gains an explicit, copyable link to its stable provenance-bearing image entry, without automatically changing the current URL or sending visitor data. Each selection preserves the existing source and rights links and displays a loading or failure status for the full-size preview where browser decoding is supported. Stale asynchronous decode results are ignored after selection change or closure. Native original image links remain accessible without JavaScript. No new image, historical claim or relationship is introduced. Unit tests cover stable reference URL validation and stale completion protection; real-browser interaction and failure-injection testing remain required. This is contextual gallery inspection, not verified original-document transcription or a completed Evidence Lens. Current exact-head CI is required; old-head acceptance does not certify this follow-up.
