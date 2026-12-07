# Research gateway maintenance

The static HTML directory is the catalogue source of truth. Add unique identifiers, meaningful descriptions and lawful HTTPS links. Check official destination, access conditions, cultural sensitivity and relevant terms. External links do not imply endorsement or permission to reproduce content.

Search links open provider pages, not federated results. Verify query parameters with the provider. Never expose credentials in client code.

The link-health workflow checks catalogue structure offline on pull requests and performs a weekly HEAD-only audit on main, using reviewed hostnames, bounded concurrency, no redirects and per-host delays. Reports are workflow artifacts. Responses do not verify copyright, content identity or permanent failure. Review redirects, 403/405/429, 404 and timeouts manually. Never automatically delete links. Review host additions before publication.

Bulk acquisition remains a separate private process. Use official downloads/APIs, source-specific permission and storage checks. Keep the private SQLite database and unreviewed data outside this public repository.
