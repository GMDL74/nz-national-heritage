# Public dataset preservation

Run after private publication approval: `python3 tools/package_release.py --output ../heritage-preservation`. The script validates public exports, checks the static generator, prepares an allowlisted ZIP with record summaries, source references, scope, rights register, data dictionary, release metadata and draft deposit metadata, verifies all members and checksums, and rebuilds the ZIP for reproducibility. GitHub artifacts expire; download a copy and retain at least two independent backups, one offsite. Do not upload the private SQLite library or restricted evidence to the public repository, including public branches.

## Owner-approved Zenodo deposit

1. Download the candidate from a successful GitHub Actions run. Check the SHA-256 manifest and item-specific reuse notices.
2. Confirm actual contributors, publication approval and an appropriate dataset licence. Do not assume third-party material can be relicensed or use a default licence without review.
3. Sign in at https://zenodo.org/. Create a Dataset upload with actual contributors, title, description, version and project URL. Follow https://help.zenodo.org/docs/deposit/create-new-upload/ and https://help.zenodo.org/docs/deposit/describe-records/licenses/.
4. Upload only approved files, review metadata and rights, select approved terms, and publish only after owner approval. Record the actual DOI after registration; none is asserted now. Use versioning for subsequent deposits.

## Independent archive verification and deposit worksheet

Run `python3 tools/verify_deposit.py /path/to/candidate.zip` from the development clone, including after copying to another storage device. The verifier reads without extracting, rejects unexpected/duplicate members, checks size and checksums, validates the embedded public projection and compares rights and deposit metadata. See [Zenodo deposit worksheet](zenodo-deposit.md) for verified instructions and unresolved metadata. The worksheet is repository documentation, not part of the approved dataset ZIP. No licence or DOI is assigned automatically.

For restoration against a trusted independent copy, pass `--expected-sha256 <previously-verified-archive-digest>` to `tools/verify_deposit.py`. This compares the complete archived byte snapshot to the supplied digest before member verification. A matching digest establishes fixity against that reference, not authorship or historical truth. Without a separately trusted digest, internal checksums only establish internal consistency. The verifier also recomputes collection coverage and checks the exact unapproved draft metadata schema. A legitimate metadata change requires reviewed schema evolution rather than editing a candidate ZIP in place.
