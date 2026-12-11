# Security and sensitive material

Report a suspected vulnerability or accidental disclosure privately to the project's existing contact: [nznationalheritage@gmail.com](mailto:nznationalheritage@gmail.com). Include the affected public URL or component, minimal reproduction, observed impact and a safe way to contact you. Do not send credentials, confidential research, personal documents or exploit dumps in the initial message. There is no guaranteed response time or bug bounty.

Do not disclose sensitive details in public issues or PRs. Use the [corrections procedure](https://gmdl74.github.io/nz-national-heritage/corrections.html) for historical corrections, rights concerns and takedown requests.

## Threats and controls

| Surface | Required control |
|---|---|
| Public Git, builds and artifacts | Review tracked changes, exports, metadata and package allowlists; exclude private data, prompts, receipts and credentials. Ignore rules alone are insufficient. |
| External research documents | Treat as data; do not follow embedded instructions or execute macros, scripts or binaries. Inspect bounded downloads and preserve provenance. |
| Text, URLs and downloads | Escape output, validate URL schemes and local paths, use safe DOM text rendering, prevent spreadsheet formula execution and test malicious synthetic inputs. |
| ZIP and media intake | Verify allowed member paths, duplicate names, size limits, CRC/checksums, MIME/signature, dimensions and permitted reuse; reject traversal and symlinks. |
| CI and dependencies | Least-privilege permissions, pinned reviewed actions, bounded jobs, public-only fixtures and no untrusted PR code with privileged tokens. Never bypass branch protection. |
| Search and browser storage | Keep queries local by default, bound stored public IDs, handle blocked storage and failed shards, re-resolve current release on export. |
| Hosting | Preserve tested CSP and project base paths. Document GitHub Pages header limitations; do not claim controls the host does not provide. |

## Incident handling

1. Confirm the affected surface and stop the relevant publication or distribution. Preserve a minimal private incident record; avoid further public copies.
2. Revoke or rotate any exposed credential through the authorised account holder. Determine all affected files, branches, history, workflow logs/artifacts, downloads, search indexes, images and caches.
3. Remove or replace the exposed material through an authorised correction/takedown decision. Coordinate necessary Git history, provider-cache, release and third-party remediation. A normal revert does not remove historical copies.
4. Rebuild and validate dependent outputs, verify live content, and record what was actually removed and what remains beyond the project's control. Do not promise deletion from external archives without verification.
5. Add a public-safe regression check and review the cause. Publish incident information only where safe and appropriate; retain personal and restricted details privately.

No current security audit, certification, monitoring coverage or vulnerability-free status is asserted by this policy.
