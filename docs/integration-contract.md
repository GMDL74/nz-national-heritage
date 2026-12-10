# Private research / public website integration boundary

This public repository consumes reviewed projections only. It must not host the SQLite evidence library, private approval records, restricted images, credentials or raw research packets.

## Canonical workflow

Use the private Integrated Heritage Research v3.2 system's actual `approve-public`, `withdraw-public`, `public-preview` and `release-candidate` operations in accordance with its R12/R18/R20/R24 and P06/P09 gates. The exact reviewed payload and evidence fingerprint must be current; changed evidence requires renewed review. The public website cannot self-approve records or replace those operations.

The private schema and executable exporter were not available to this public-side development pass. No direct database connection, invented SQL or exact compatibility claim is made.

## Public input contract

Supply only the already reviewed JSON projection, matching CSV, verification-scope register, existing stable record IDs/path map, collection registry and dataset release metadata. Existing IDs and public paths must survive edits. The private export may use letter_date; the site uses record date plus explicit date meaning and does not assume all dates are letters or events. Review any mapping before release; never guess a date or identity.

Inspect the exact public output and compare approved sources, source locators, title, summary, rights, privacy and cultural restrictions in the private workspace. Do not upload private review notes or rights/privacy basis documents. Technical validation is not evidence verification.

Run `node tools/generate.cjs`, `python3 tools/validate.py`, `node tools/generate.cjs --check` and `node --test tests/search.test.cjs` before transferring the public projection to GitHub. Review the public diff and CI. Record the private review receipt separately and only deploy on explicit release approval.

If a record is withdrawn, use the canonical private withdrawal procedure and prepare a public-safe replacement/withdrawal or redirect decision. Public Git history may retain previously disclosed information; rights/privacy incidents require remediation beyond a normal revert.


## Offline website handoff audit (implemented)

The supplied Integrated Heritage Research v3.2 protocols explicitly require a private canonical review of the exact payload, current evidence fingerprint, rights/privacy/cultural basis and inspected source witnesses. They also require a real correction-contact URL, a public-only candidate and separate deployment authority. This auxiliary website tool preserves that boundary; it does not implement or replace the private pipeline or assert compatibility with its uninspected database schema.

After the canonical private release-candidate and human review, prepare six **website-normalised public** files outside the repository: records.json, records.csv, verification-scope.json, record-paths.json, collections.json and release.json. Retain the exact source records and any mapping decision in the private workspace. Never infer missing dates or approve a transformed payload automatically. Separately record a private review receipt, format heritage-site-handoff-review-v1, containing canonical_review_reference (actual private review reference), approved_file_sha256 (filename-to-SHA-256 mapping of the exact six reviewed files), and withdrawal_ids (explicitly reviewed removed public IDs, empty only if none). This receipt is a local comparison envelope, not an actual canonical approval or a new evidence fingerprint.

Run from a clone of the current published baseline:

    python3 tools/audit_handoff.py --incoming ../reviewed-public --receipt ../private-review/receipt.json --report ../private-review/handoff-audit.json

The tool is read-only with respect to the site and incoming files; it writes a new private report only, rejects hash mismatches, unexpected fields, CSV mismatches, unreviewed removals, changed stable paths, reused previous paths, credential-bearing URLs and unversioned dataset changes. A structural pass does not authorize transfer or deployment. Withdrawals still require an explicit redirect/takedown decision, and previously retired IDs must be checked in the canonical private alias/withdrawal history (the comparison only sees the current baseline). Revalidate the actual private review seal before publication. Do not put receipts, reports or private basis material in GitHub. This tool has synthetic tests and a current public baseline check, not a live private-database integration test.


## Incremental public-export reconciliation (Drive handoff)

Use the actual private project operating guide and current master coordination state before each handoff. Drive is storage, not a live SQLite server. A controller must not replace the master without verified exclusive-writer coordination or a reliable conditional-write safeguard. Private research packets, candidate databases, internal approvals, Drive IDs and credentials remain outside this public repository.

For an existing website-normalised incremental JSON envelope containing exactly `records`, `scopes` and `paths`, retrieve it with the authenticated Drive connector into the private workspace. Fetch the latest GitHub baseline first. Run:

    python3 tools/audit_public_increment.py --increment ../private-workspace/public_increment.json

This read-only tool reuses the existing strict projection validator. It checks the exact record payload, verification scope and stable path, flags reused paths and conflicting IDs, and returns ALREADY_PRESENT, NEW_REQUIRES_CANONICAL_REVIEW or HOLD_CONFLICT. It does not import, merge, publish, or attest to historical accuracy. An already-present result exits 0; a new or conflicting entry exits 1; malformed input exits 2. Keep the report and packet outside GitHub. For new or changed material, verify the canonical private approval/seal and construct the complete six-file candidate, then run the full handoff audit above. Never create a new dataset version merely to republish an exact match.

Record the actual Drive receipt privately using stable packet identifiers and checksums. Maintain separate states for received, validated, held, approved, committed, deployed and preserved. Only claim deployment after checking the live GitHub Pages response and expected commit/content; DOI preservation needs separate deposit verification. A passing automated test does not satisfy mandatory external permissions or independent specialist review. No private Drive credentials or raw packet bytes are needed in public GitHub Actions. Public CI uses only the existing public baseline and synthetic fixtures.
