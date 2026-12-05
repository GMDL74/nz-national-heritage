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
