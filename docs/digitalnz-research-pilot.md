# DigitalNZ research adapter — V3 pilot

Official references:
- https://digitalnz.org/developers/api-docs-v3
- https://digitalnz.org/developers/api-docs-v3/search-records-api-v3
- https://digitalnz.org/about/terms-of-use/developer-api-terms-of-use

DigitalNZ provides catalogue metadata and source pointers, not verified historical assertions. Basic public access is possible without a key; regular applications should obtain a key and follow provider throughput limits. The adapter uses HTTPS and the documented Authentication-Token header when a locally configured DIGITALNZ_API_KEY is available. Never store it in the repository or logs.

This local pilot accepts up to three explicitly approved public historical search phrases, at most ten results each, two-second spacing, bounded response sizes, no redirects/retries, no private case file ingestion. It never downloads the original items or publishes results. Only candidate metadata is retained outside the public repository. Provider rights, attribution, source independence and original evidence must be reviewed before reuse. Do not retain or republish withdrawn metadata. Commercial use requires separate licence assessment. Catalogue dates are not verified event dates.

Example (nonpersonal historical topic, after confirming permission):
```
python3 tools/digitalnz_research.py --approved-query "New Zealand wartime repatriation" --confirm-public-queries --private-output /private/research/digitalnz-pilot.json
```

The pilot is manually invoked, not an automatic external case-processing service. Actual private case queries require explicit review of what may be disclosed to the provider. Before scaling, establish private persistent storage, a daily request budget, withdrawal checks, provenance lineage, and provider permission/credentials as appropriate. Synthetic tests do not establish live API connectivity.
