# Zenodo deposit preparation — dataset 1.1.0

Status: candidate, not deposited. No DOI, default licence, institutional affiliation or completed external review is asserted.

## Upload object

Use the public dataset candidate ZIP from the successful validation workflow. It contains 42 reviewed summaries at this release, original-source references, verification limits, stable IDs, collection registry, rights register, data dictionary and SHA-256 manifest. It does not contain the private evidence database, original scans or the complete website. Keep the educational resources and website release packages separate from this dataset.

Verify independently before uploading:

    python3 tools/verify_deposit.py /path/to/nz-national-heritage-dataset-v1.1.0-candidate.zip --report /private/path/verification.json

Compare the ZIP hash with the successful workflow log; keep a second independent backup. A checksum verifies file identity, not approval or source truth.

## Metadata worksheet

- Resource type: Dataset
- Title: New Zealand National Heritage: reviewed historical record summaries
- Version: 1.1.0
- Description: An evidence-linked pilot dataset of 42 reviewed factual summaries across eight populated New Zealand historical collections, including Antarctic documentary history, gallantry and bravery, historical records and service history. Includes original-source locators, verification limits, stable identifiers and item-specific attribution and reuse notices. Not a complete national catalogue.
- Project URL: https://gmdl74.github.io/nz-national-heritage/
- Language: English
- Suggested keywords: New Zealand history; digital heritage; Antarctic history; gallantry and bravery; historical research; archival references; source criticism
- Creator(s), affiliations, ORCID, contributors: confirm actual attribution with the owner. No invented identifiers or affiliations.
- Publication date: actual first public availability of the specific deposited object, not a guessed date.
- Rights/licence: unresolved; confirm rights in the original summaries, database compilation and any adapted content. Review the included rights register and determine appropriate licence(s) or rights statements. Do not relicense original sources.
- DOI: not registered. A draft-reserved DOI is not a registered DOI.

## Exact owner workflow

1. Sign in at https://zenodo.org/ or try the sandbox at https://sandbox.zenodo.org/ first.
2. Select New upload; choose Dataset. Upload only the verified candidate after confirming it is approved for deposit. Enter confirmed metadata and rights; save the draft.
3. Review the preview, file list, contributors, public visibility and rights. Keep the draft unpublished until deposit approval is explicit. Metadata becomes public when published.
4. Publish once approved. Record the actual landing-page URL, registered version DOI and file digest. Verify the downloadable bytes and citation metadata before adding a DOI link to the website.
5. For a substantive dataset-file change, use Zenodo's New version workflow rather than silently overwriting the cited dataset.

Official documentation checked 6 December 2026 NZDT:
https://help.zenodo.org/docs/deposit/create-new-upload/
https://help.zenodo.org/docs/deposit/describe-records/licenses/
https://help.zenodo.org/docs/deposit/manage-versions/

The dataset version and website version are separate. Version 1.1 website features are separate from the independently approved 1.1.0 historical dataset. Do not upload a different payload using the same dataset version without documenting the difference.
