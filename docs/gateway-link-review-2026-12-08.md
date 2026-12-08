# Gateway maintenance — 8 December 2026

Audit run 48014359827, artifact 16147416769: 250 HEAD-only checks; 165 responded, 51 restricted or HEAD unsupported, 22 redirects, 4 possible missing, 4 connection review, 3 temporary or rate limited, 1 other review. A successful workflow means the audit ran, not every link works.

## Proposed corrections (24)

- https://www.aucklandmuseum.com/discover/library/about → https://www.aucklandmuseum.com/discover/library — Official Research Library page.
- https://www.westlanddc.govt.nz/hokitika-museum → https://www.westlanddc.govt.nz/museum/ — Council's museum page.
- https://www.canterbury.ac.nz/library/search-our-collections/archives-collection/ → https://www.canterbury.ac.nz/study/library/search-our-collections/art-and-archives/archives-collection — Official archives collection page.
- https://library.victoria.ac.nz/library/collections/jc-beaglehole-room → https://www.wgtn.ac.nz/library/about-us/heritage-collections-and-archives/finding-and-using-jc-beaglehole-room-resources — Official specific research guide, not generic redirect.
- https://www.ngataonga.org.nz/collections/what-do-we-hold/television/tvnz-collection → https://www.ngataonga.org.nz/search-use-collection/what-we-hold/ — Current official collection information including TVNZ.
- https://www.nzmuseums.co.nz/collections/3185/taieri-historical-museum → https://www.kotuia.org.nz/organisation-page/org-page-3185/ — Current institutional directory listing after connection failure.
- https://www.familysearch.org/locations/ → https://www.familysearch.org/en/locations/ — Provider HTTP 307 same-service redirect.
- https://www.familysearch.org/ → https://www.familysearch.org/en/home/ — Provider HTTP 307 same-service redirect.
- https://www.worldcat.org/ → https://search.worldcat.org/ — Provider HTTP 301 search redirect.
- https://retrolens.nz/ → https://retrolens.co.nz/ — Provider HTTP 301 redirect.
- https://www.oralhistory.org.nz/ → https://oralhistory.org.nz/ — Provider HTTP 301 redirect.
- https://www.awm.gov.au/collection → https://www.awm.gov.au/advanced-search — Provider HTTP 301 collection search redirect.
- https://www.pioneervillage.org.nz → https://pioneervillage.org.nz/ — Provider HTTP 301 redirect.
- https://www.pncc.govt.nz/services/ian-matheson-city-archives/ → https://www.pncc.govt.nz/Services/Ian-Matheson-city-archives — Provider HTTP 302 redirect.
- https://ilibrary.co.nz/research-archives/archives/ → https://www.ilibrary.co.nz/research-archives/archives/ — Provider HTTP 301 redirect; default HTTPS port omitted.
- https://archives.salvationarmy.org.nz/about-us → https://archives.salvationarmy.org.nz/about-us/ — Provider HTTP 301 redirect.
- https://www.nzmhs.org.nz/ → https://nzmhs.org.nz/ — Provider HTTP 301 redirect.
- https://www.library.auckland.ac.nz/about-us/collections/special-collections → https://www.auckland.ac.nz/en/library/about-our-collections/cultural-collections/documentary.html — Provider HTTP 301 documentary collections redirect.
- https://www.waikato.ac.nz/library/resources/collections → https://www.waikato.ac.nz/library/resources/collections/ — Provider HTTP 301 redirect.
- https://www.canterburymuseum.com/research/ → https://www.canterburymuseum.com/research — Provider HTTP 308 redirect.
- https://iona.school.nz/uniquely-iona/history-and-archives/ → https://www.iona.school.nz/uniquely-iona/history-and-archives/ — Provider HTTP 301 redirect.
- https://www.marlboroughmuseum.org.nz/ → https://marlboroughmuseum.org.nz/ — Provider HTTP 301 redirect.
- https://virtualexhibit.marlboroughmuseum.org.nz/ → https://marlboroughmuseum.org.nz/virtual-exhibits — Provider HTTP 301 exhibit redirect.
- https://www.chilton.school.nz/archives/ → https://chilton.school.nz/archives/ — Provider HTTP 301 redirect.

## Retained for review

- FamilySearch cemetery transcriptions 2780088 returned HEAD 404 twice, but its current indexed collection page and provider January 2026 announcement identify the same collection: https://www.familysearch.org/en/blog/new-records-january-2026 . Do not replace with unrelated probate data. Retain link and annotate automated access limitation.
- Massey Research Online appears in the provider index despite connection failure. Retain pending retry.
- Crossref and BNZ heritage timeout: retry without bypassing restrictions.
- Ngāti Apa archive redirects within iwi website: preserve provider-listed path pending specific destination review, respect tikanga.
- Marist Archives legacy path redirects to general homepage: retain pending evidence for a specific replacement; the existing National Library authority record remains available.
- Wellington Catholic archive cross-domain redirect and Auckland Council 406: review institutional identity and access, not automatically remove.
- Other restricted and temporary responses are not confirmed broken links.

No collection data copied. This batch uses provider-indexed replacements or actual audit redirect locations. Replacement endpoint HTTP results remain subject to the next live audit after merge.
