"""Read-only representative public deployment parity; no indexing or publication actions."""
import hashlib
from pathlib import Path
from urllib.request import Request, HTTPRedirectHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://gmdl74.github.io/nz-national-heritage/"
LIMIT = 8 * 1024 * 1024
PATHS = (
    "index.html", "research-projects.html", "military-finding-aids.html",
    "research-directory.html", "releases.html", "search.html", "sitemap.xml",
    "assets/research-gateway.css",
    "data/release.json", "data/records.json", "data/verification-scope.json",
    "data/record-paths.json", "assets/search.js", "assets/site.css",
    "records/a03d2744d340a3aa6ad0f48d.html",
    "assets/media/upham-auchinleck-1941.jpg",
    "assets/media/upham-platoon-1941.jpg",
    "assets/media/upham-iwm-e6066.jpg",
    "assets/media/upham-kippenberger-1941.jpg",
    "assets/media/upham-battledress-1941.jpg",
    "assets/weathers-vc-p05212-003.webp",
)

class RejectRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError("Unexpected redirect")


def urlopen(request, timeout):
    return build_opener(RejectRedirect()).open(request, timeout=timeout)


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "Heritage-Public-Parity/1.0",
                 "Cache-Control": "no-cache"}), timeout=20) as response:
        if response.geturl() != url or response.status != 200:
            raise ValueError("Unexpected redirect or status")
        raw = response.read(LIMIT + 1)
        if len(raw) > LIMIT:
            raise ValueError("Public response exceeds limit")
        return raw

def verify(root=ROOT, retrieve=fetch, report=print):
    failures = []
    for name in PATHS:
        try:
            path = root / name
            if not path.resolve().is_relative_to(root.resolve()) or not path.is_file():
                raise ValueError("Missing or unsafe local file")
            with path.open("rb") as source:
                local = source.read(LIMIT + 1)
            if len(local) > LIMIT:
                raise ValueError("Local file exceeds limit")
            url = BASE + ("" if name == "index.html" else name)
            expected = hashlib.sha256(local).hexdigest()
            live = hashlib.sha256(retrieve(url)).hexdigest()
            if live != expected:
                raise ValueError("SHA-256 mismatch")
            report(f"PASS {name}: {expected}")
        except (ValueError, OSError) as exc:
            failures.append(name)
            report(f"FAIL {name}: {type(exc).__name__}")
    if failures:
        raise ValueError(f"{len(failures)} of {len(PATHS)} public probes failed")
    report(f"PASS: {len(PATHS)} representative public files match checkout; not a Pages deployment SHA or indexing assertion.")

if __name__ == "__main__":
    verify()
