"""Audit reviewed sitemap URLs and notify IndexNow after public deployment."""
import argparse, hashlib, json, re, sys, time
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, urljoin
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://gmdl74.github.io/nz-national-heritage/"
KEY = "a7f3c291b6e8490f8c27d15e4b63a902"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
STATE = ROOT / ".seo-state" / "submitted.json"
SITEMAP = ROOT / "sitemap.xml"
# Explicit public runtime probes, separate from sitemap/indexing notification.
# This is representative release verification, not a full asset inventory.
RUNTIME_PATHS = (
    "assets/site.css",
    "assets/home.css",
    "assets/search.css",
    "assets/search.js",
    "assets/menu.js",
    "assets/share.js",
    "assets/share.css",
    "assets/citation.js",
    "assets/discovery-filter.js",
    "assets/chronology.js",
    "assets/chronology.css",
    "assets/browse.js",
    "assets/records.css",
    "assets/research-gateway.js",
    "assets/research-gateway.css",
    "data/release.json",
    "data/search-index.json",
    "data/records.json",
    "data/verification-scope.json",
    "data/record-paths.json",
)


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canon, self.desc, self.robots = [], [], []
        self.in_title = False
        self.title = ""
        self.links = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title": self.in_title = True
        if tag == "a" and a.get("href") and "nofollow" not in a.get("rel", "").lower().split():
            self.links.append(a["href"])
        if tag == "link" and "canonical" in a.get("rel", "").lower().split():
            self.canon.append(a.get("href", ""))
        if tag == "meta":
            n = a.get("name", "").lower()
            if n == "description": self.desc.append(a.get("content", ""))
            if n in ("robots", "googlebot", "bingbot"): self.robots.append(a.get("content", ""))
    def handle_endtag(self, tag):
        if tag == "title": self.in_title = False
    def handle_data(self, data):
        if self.in_title: self.title += data

def sitemap_urls(raw):
    root = ET.fromstring(raw)
    if root.tag != NS + "urlset": raise ValueError("Expected sitemap urlset")
    urls = [e.text or "" for e in root.findall(NS + "url/" + NS + "loc")]
    if not urls or len(urls) != len(set(urls)): raise ValueError("Empty or duplicate sitemap URLs")
    for u in urls:
        rel = u.removeprefix(BASE)
        if not u.startswith(BASE) or (rel and not re.fullmatch(r"(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.html", rel)):
            raise ValueError("URL outside approved HTML scope: " + u)
        if rel.startswith(("docs/", "tools/", "tests/")) or rel in ("404.html", "index.html"):
            raise ValueError("Noncanonical or non-public sitemap entry: " + u)
    return urls

def reachable_pages(graph):
    """Follow ordinary internal hyperlinks, ignoring query strings and fragments."""
    visited, pending = set(), [BASE]
    while pending:
        u = pending.pop()
        if u in visited or u not in graph: continue
        visited.add(u)
        for href in graph[u]:
            target = urlsplit(urljoin(u, href))._replace(query="", fragment="").geturl()
            if target == BASE + "index.html": target = BASE
            if target in graph and target not in visited: pending.append(target)
    return visited

def audit():
    urls = sitemap_urls(SITEMAP.read_bytes())
    fingerprints, errors, graph = {}, [], {}
    for u in urls:
        p = ROOT / (u.removeprefix(BASE) or "index.html")
        if not p.is_file() or not p.resolve().is_relative_to(ROOT):
            errors.append("Missing page: " + u); continue
        raw = p.read_bytes()
        h = Head(); h.feed(raw.decode("utf-8"))
        graph[u] = h.links
        if h.canon != [u]: errors.append("Canonical mismatch: " + u)
        if len(h.desc) != 1 or not h.desc[0].strip(): errors.append("Missing/duplicate description: " + u)
        if not h.title.strip(): errors.append("Missing title: " + u)
        if any(re.search(r"\b(noindex|none)\b", x, re.I) for x in h.robots):
            errors.append("Indexing blocked: " + u)
        fingerprints[u] = hashlib.sha256(raw).hexdigest()
    paths = json.loads((ROOT / "data/record-paths.json").read_text())
    expected = {BASE + "records/" + p + ".html" for p in paths.values()}
    actual = {u for u in urls if u.startswith(BASE + "records/")}
    if expected != actual: errors.append("Sitemap record coverage differs from public path register")
    if errors: raise ValueError("\n".join(errors))
    reached = reachable_pages(graph)
    orphaned = sorted(set(urls) - reached)
    print(f"HTML link discovery: {len(reached)}/{len(urls)} sitemap pages reachable from the homepage.")
    for u in orphaned:
        print("REVIEW: sitemap page not reachable through ordinary HTML links:", u)
    print(f"PASS: {len(urls)} sitemap URLs, {len(expected)} public record pages; canonical, title, description and robots directives checked.")
    return fingerprints

def fetch(url):
    with urlopen(Request(url, headers={"User-Agent":"NZNationalHeritage-Discovery/1.0"}), timeout=30) as r:
        if r.geturl() != url: raise ValueError("Unexpected redirect: " + url)
        if "noindex" in r.headers.get("X-Robots-Tag", "").lower():
            raise ValueError("HTTP noindex: " + url)
        return r.read()

def runtime_fingerprints():
    return {BASE+p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in RUNTIME_PATHS}

def verify_live(current,changed,runtime):
    # Always verify representative pages, even when only JS/CSS/data changed.
    pages=sorted(set(changed)|({BASE,BASE+"search.html",BASE+"research-directory.html"}&set(current)))
    live=sitemap_urls(fetch(BASE+"sitemap.xml"))
    if set(live)!=set(current): raise ValueError("Live sitemap does not match checkout")
    if fetch(BASE+KEY+".txt").decode().strip()!=KEY:
        raise ValueError("Public IndexNow key not available")
    for u in pages:
        if hashlib.sha256(fetch(u)).hexdigest()!=current[u]:
            raise ValueError("Live page differs from checkout: "+u)
        time.sleep(0.1)
    for u,sha in sorted(runtime.items()):
        if hashlib.sha256(fetch(u)).hexdigest()!=sha:
            raise ValueError("Live runtime file differs from checkout: "+u)
        time.sleep(0.1)
    print(f"PASS: live sitemap and {len(pages)} canonical page(s), {len(runtime)} critical runtime file(s) match checkout.")

def submit(current):
    if (ROOT / (KEY + ".txt")).read_text().strip() != KEY:
        raise ValueError("Invalid local key file")
    old = json.loads(STATE.read_text()) if STATE.exists() else {}
    changed = sorted(u for u, h in current.items() if old.get(u) != h)
    runtime=runtime_fingerprints()
    # Pages can still be deploying after a main-branch push. Retry verification
    # only, never blindly retry a notification whose outcome is unknown.
    for attempt in range(1, 7):
        try:
            verify_live(current,changed,runtime)
            break
        except (ValueError, OSError, ET.ParseError) as exc:
            if attempt == 6: raise
            print(f"Live verification attempt {attempt}/6: {exc}; retrying in 60 seconds.", flush=True)
            time.sleep(60)
    if not changed:
        print("No new or changed public sitemap URLs; no IndexNow notification required."); return
    payload = {"host":urlsplit(BASE).netloc,"key":KEY,"keyLocation":BASE+KEY+".txt","urlList":changed}
    req = Request("https://api.indexnow.org/indexnow", data=json.dumps(payload).encode(),
                  headers={"Content-Type":"application/json; charset=utf-8"}, method="POST")
    with urlopen(req, timeout=60) as response:
        if response.status not in (200, 202): raise ValueError("Unexpected IndexNow status")
        print(f"IndexNow HTTP {response.status}: {len(changed)} URLs notified; indexing is not guaranteed.")
    STATE.parent.mkdir(exist_ok=True)
    STATE.write_text(json.dumps(current, sort_keys=True) + "\n")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--submit", action="store_true", help="Notify only after matching live deployment")
    args = parser.parse_args()
    try:
        current = audit()
        if args.submit: submit(current)
    except (ValueError, OSError, ET.ParseError) as exc:
        print("FAIL:", exc, file=sys.stderr); sys.exit(1)
