# Public search discovery and indexing v1.0

Scope: approved public HTML only. The private SQLite evidence library, unpublished research, credentials and restricted material must never enter a public sitemap, branch, action log or indexing request.

## Automated release gate
Run `python3 tools/search_discovery.py` alongside the existing public export validator and search tests. It checks sitemap URL uniqueness and scope, local existence, canonical URLs, titles, descriptions, noindex directives and exact coverage of the approved public record-path register. It is not a historical review, a live crawl or evidence of search-engine indexing.

The Public search discovery workflow checks pull requests and runs daily on main; it can also be dispatched manually after deployment. It compares approved page hashes against the cached last successful notification, checks the live sitemap and key and confirms live changed HTML matches the local checkout before sending IndexNow requests. An HTTP 200/202 is a notification acknowledgement, not indexing. Cache expiry can cause a new baseline submission. A live mismatch stops submission rather than announcing unpublished records. If hosting modifies HTML bytes, investigate before adapting the check. No deleted or withdrawn URLs are submitted automatically; handle withdrawal and search removal separately. Do not submit pages outside this project path. No private credentials are required: the IndexNow verification key is intentionally public.

## Owner-authorised external discovery
- Google Search Console: https://search.google.com/search-console/ — select the URL-prefix property for https://gmdl74.github.io/nz-national-heritage/ and submit sitemap.xml. Inspect coverage, request indexing for selected high-value pages and review exclusions. Google does not use IndexNow; do not use Google's restricted Indexing API for ordinary historical pages.
- Bing Webmaster Tools: https://www.bing.com/webmasters/ — import the verified Google property if available and submit the same sitemap. IndexNow protocol: https://www.indexnow.org/documentation.
- Robots directives apply at the origin root https://gmdl74.github.io/robots.txt, not this project's nested robots.txt. If the root site exists, coordinate its robots policy with the owner; do not overwrite unrelated sites. Direct sitemap submission remains useful.
- Dataset discovery: https://datasetsearch.research.google.com/ — existing Dataset/DataDownload microdata and versioned public exports are maintained; validate with https://validator.schema.org/. No blanket licence or DOI should be added without approval.
- DigitalNZ: https://digitalnz.org/partners/how-to-become-a-content-partner — offer reviewed item metadata and rights/source references. Acceptance is not assumed.
- National Library web archive: https://natlib.govt.nz/publishers-and-authors/web-harvesting/web-archive-nomination — nominate the public site for selection; record confirmation if received.
- Zenodo: https://zenodo.org/ — follow the existing deposit worksheet, per-item rights review and owner approval. Record actual DOI only once registered.
- Google Scholar: only eligible scholarly publications, not general archive records; no inclusion claim.

## Measurement and release checklist
Track submitted sitemap URLs, actual indexed pages and exclusions in Search Console/Bing, search impressions/clicks, verified referral links and independently documented institutional adoption. Unknown metrics remain unknown. Technical audit success and HTTP notifications are not measures of public usage. No tracking scripts are added. Keep stable record URLs, descriptive metadata, internal links, source attribution and explicit uncertainty on every future approved release. Never generate thin keyword pages or speculative biographies.

## Release-triggered discovery v1.1
The workflow also runs after main-branch changes to public HTML or sitemap inputs. Live verification retries up to six attempts before failing closed; IndexNow POST itself is not blindly retried. Daily and manual runs remain available. The audit reports the number of sitemap pages reachable through ordinary HTML links from the homepage and lists disconnected pages for review. This is a static crawl approximation, not a search engine crawl or indexing result. Unit tests cover relative link resolution, exclusion of nofollow links, and sitemap scope rejection.
