"""Audit reviewed sitemap URLs and notify IndexNow after public deployment."""
import argparse, hashlib, json, re, sys, time
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://gmdl74.github.io/nz-national-heritage/"
KEY = "a7f3c291b6e8490f8c27d15e4b63a902"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
STATE = ROOT / ".seo-state" / "submitted.json"
SITEMAP = ROOT / "sitemap.xml"

class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canon, self.desc, self.robots = [], [], []
        self.in_title = False
        self.title = ""
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title": self.in_title = True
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

def audit():
    urls = sitemap_urls(SITEMAP.read_bytes())
    fingerprints, errors = {}, []
    for u in urls:
        p = ROOT / (u.removeprefix(BASE) or "index.html")
        if not p.is_file() or not p.resolve().is_relative_to(ROOT):
            errors.append("Missing page: " + u); continue
        raw = p.read_bytes()
        h = Head(); h.feed(raw.decode("utf-8"))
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
    print(f"PASS: {len(urls)} sitemap URLs, {len(expected)} public record pages; canonical, title, description and robots directives checked.")
    return fingerprints

def fetch(url):
    with urlopen(Request(url, headers={"User-Agent":"NZNationalHeritage-Discovery/1.0"}), timeout=30) as r:
        if r.geturl() != url: raise ValueError("Unexpected redirect: " + url)
        if "noindex" in r.headers.get("X-Robots-Tag", "").lower():
            raise ValueError("HTTP noindex: " + url)
        return r.read()

def submit(current):
    if (ROOT / (KEY + ".txt")).read_text().strip() != KEY:
        raise ValueError("Invalid local key file")
    old = json.loads(STATE.read_text()) if STATE.exists() else {}
    changed = sorted(u for u, h in current.items() if old.get(u) != h)
    if not changed:
        print("No new or changed public sitemap URLs."); return
    # Confirm the matching release is live before notifying; no private/deleted URLs submitted.
    live = sitemap_urls(fetch(BASE + "sitemap.xml"))
    if set(live) != set(current): raise ValueError("Live sitemap does not match checkout; retry after deployment")
    if fetch(BASE + KEY + ".txt").decode().strip() != KEY:
        raise ValueError("Public IndexNow key not available")
    for u in changed:
        if hashlib.sha256(fetch(u)).hexdigest() != current[u]:
            raise ValueError("Live page differs from checkout: " + u)
        time.sleep(0.1)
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
