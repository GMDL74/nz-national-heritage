# New Zealand National Heritage

Independent public digital heritage initiative. Public-only reviewed summaries and source references. Never put the private SQLite evidence library, restricted evidence, credentials or unapproved material in this public repository, including branches and history.

## Development
Serve with `python3 -m http.server 8000` from the repository root. Run `python3 tools/validate.py` and `node --test tests/search.test.cjs` before release. Review changes through a pull request and retain the previous release commit. See [maintenance and release guide](docs/maintenance.md).

Permanent contributor instructions are in [AGENTS.md](AGENTS.md), with a [prioritised engineering backlog](docs/engineering-backlog.md) and [measurable acceptance criteria](docs/engineering-acceptance.md). Run `python3 tools/check_public_boundary.py`, `python3 -m unittest discover -s tests -p 'test_*.py'` and `node --test tests/*.test.cjs tests/test_*.cjs` for the complete fast suite. The Playwright browser executable runs separately through the documented workflow.

Public archive: https://gmdl74.github.io/nz-national-heritage/

Automated browser tests and screenshots run through GitHub Actions. The preservation candidate is uploaded as an expiring artifact, not an archival deposit. See [quality assurance](docs/qa.md), [design system](docs/design-system.md) and [preservation guide](docs/preservation.md).

Search discovery: run `python3 tools/search_discovery.py` before release. See [public search discovery and indexing](docs/seo-discovery.md) for automated IndexNow and owner-authorised search engine and heritage submissions.

## Website version 2.0 candidate
See [upgrade scope and release gates](docs/version-2-roadmap.md). This is a website feature candidate, not a new historical dataset release.
