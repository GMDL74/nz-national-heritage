# Zenodo deposit preparation — version-aware worksheet

Status: preparation only. The project does not assert a registered DOI, blanket licence, institutional affiliation or independent external review.

## Select the exact candidate

Use a successful validation workflow for the intended approved dataset version. A website version is not a dataset version. Download the workflow's reviewed-public-dataset-candidate artifact and extract the inner dataset ZIP without modifying it. Do not upload the website ZIP, educational packages, private SQLite database, raw scans, restricted material or private verification reports.

Read the embedded deposit-draft.json and release metadata for the actual title, version, record count and project URL. Inspect the rights register, verification scope and source locators. Compare against the exact approved private projection and the successful workflow's SHA-256. Do not assume approval of a previous version transfers to a new payload.

From the development clone, independently verify the inner ZIP before uploading and after copying to backup storage:

    python3 tools/verify_deposit.py /path/to/nz-national-heritage-dataset-v<VERSION>-candidate.zip --report /private/path/verification.json

Replace VERSION with the actual version. A hash establishes file identity, not historical truth, rights clearance or publication approval. Keep at least two independent verified copies, one offsite. GitHub artifacts expire.

## Metadata worksheet

- Resource type: Dataset
- Title and version: copy from the exact candidate's deposit-draft.json.
- Description: use the actual record count and scope; distinguish reviewed summaries from original archival items. Include source references, verification limits, stable identifiers and item-specific reuse notices. Do not claim national completeness.
- Project URL: copy the verified canonical project URL from the candidate.
- Language: English (confirm actual content).
- Suggested keywords: New Zealand history; digital heritage; historical research; archival references; source criticism; topic-specific terms supported by the records.
- Creators, contributors, affiliations, ORCID: confirm with the owner. No invented identifiers, affiliations or editorial board.
- Publication date: confirm the correct date for the specific deposited object; do not reuse the date of a prior version.
- Rights/licence: unresolved until the owner reviews actual rights in summaries, compilation and adapted content. Third-party source rights remain separate. Do not apply a default licence without review.
- DOI: no DOI is asserted by the candidate. A reserved draft identifier is not evidence of a published registration.

## Current preparation example — 7 December 2026 NZDT

Dataset 1.14.0, 230 reviewed summaries, 13 research collections (12 populated), 112 distinct source identifiers and 281 record-to-source links. These are repository output counts from data/public-benefit.json at main commit 78a92b19ac5aa151f9748c24132dbdbe1501e34a, not independent source verification, public usage or institutional adoption.

Example description: An evidence-linked dataset of 230 reviewed historical record summaries across 12 populated New Zealand heritage collections, with original-source references, verification limits, stable identifiers and item-specific attribution and reuse notices. An independent developing research resource, not a complete national catalogue or a collection of original archival items.

The candidate inner ZIP from successful validation job 146558486482 in [workflow 47798578704](https://github.com/GMDL74/nz-national-heritage/actions/runs/47798578704) has SHA-256 6853037ddddfe02021812fadf3c04ea6bfbcb95039458e78b6f55d8ae84b5fee. [Download candidate artifact](https://github.com/GMDL74/nz-national-heritage/actions/runs/47798578704/artifacts/16048903439) before 21 December 2026, 10:17:18 UTC. The workflow's independent archive verification passed; this documentation does not assert a separately performed download verification, owner deposit approval or registered DOI. Rebuild and verify the exact approved release if the artifact expires. This checkpoint is not a reusable hash for a changed dataset.

## Owner workflow

1. Sign in at https://zenodo.org/ or use the sandbox at https://sandbox.zenodo.org/ for practice.
2. Select New upload and Dataset. Upload only the verified, approved inner ZIP. Enter confirmed metadata and rights; save a draft.
3. Review visibility, file list, contributors, licence, item rights and metadata. Do not publish until explicit approval.
4. After actual publication, record the landing-page URL, registered version DOI, deposited filename and downloaded file SHA-256. Check citation metadata and that downloaded bytes match the approved ZIP before adding a DOI link to the website.
5. For substantive dataset changes, use the new-version procedure; never silently replace an approved payload under the same dataset version. Retain prior approved archives and any required public-safe withdrawal decisions.

Official documentation links retained from the previous worksheet (recorded as checked on 6 December 2026 NZDT; not rechecked for this documentation change):
https://help.zenodo.org/docs/deposit/create-new-upload/
https://help.zenodo.org/docs/deposit/describe-records/licenses/
https://help.zenodo.org/docs/deposit/manage-versions/

No external account action is performed by this worksheet. Keep the approval record and any restricted evidence in the private workspace.
