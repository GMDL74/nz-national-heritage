"""Check directory link availability without downloading content or following redirects."""
import argparse, concurrent.futures, datetime, ipaddress, json, socket, time
import urllib.error, urllib.parse, urllib.request
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOSTS = set(json.loads((ROOT/'tools/gateway-audit-hosts.json').read_text(encoding='utf-8')))

class Directory(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'a' and 'external' in attrs.get('rel','').split():
            self.links.append(attrs.get('href',''))

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def valid(url):
    try:
        u = urllib.parse.urlsplit(url)
        return u.scheme == 'https' and u.hostname in HOSTS and u.username is None and u.password is None and u.port in (None,443)
    except ValueError:
        return False

def classify(code):
    if 200 <= code < 300: return 'responded'
    if 300 <= code < 400: return 'redirect_needs_review'
    if code in (401,403,405,407,451,501): return 'restricted_or_head_unsupported'
    if code in (404,410): return 'possible_missing'
    if code == 429 or 500 <= code < 600: return 'temporary_or_rate_limited'
    return 'needs_review'

def check(url):
    out = {'url':url,'checked_at':datetime.datetime.now(datetime.timezone.utc).isoformat()}
    try:
        host = urllib.parse.urlsplit(url).hostname
        if not valid(url) or not all(ipaddress.ip_address(x[4][0]).is_global for x in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)):
            return dict(out,status='unapproved_or_nonpublic_host')
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
        request = urllib.request.Request(url,method='HEAD',headers={'User-Agent':'NZNationalHeritage-LinkAudit/1.0 (+https://gmdl74.github.io/nz-national-heritage/corrections.html)'})
        try:
            with opener.open(request,timeout=10) as response:
                return dict(out,status=classify(response.status),http_status=response.status)
        except urllib.error.HTTPError as exc:
            with exc:
                return dict(out,status=classify(exc.code),http_status=exc.code,redirect=exc.headers.get('Location') if 300<=exc.code<400 else None)
    except (OSError,ValueError,urllib.error.URLError) as exc:
        return dict(out,status='connection_needs_review',error=type(exc).__name__)

def batch(urls):
    results=[]
    for i,url in enumerate(urls):
        if i: time.sleep(2)
        results.append(check(url))
        if results[-1].get('http_status')==429:
            results.extend({'url':u,'status':'deferred_rate_limit'} for u in urls[i+1:])
            break
    return results

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--offline',action='store_true')
    args=parser.parse_args()
    directory=Directory()
    directory.feed((ROOT/'research-directory.html').read_text(encoding='utf-8'))
    if not directory.links or len(set(directory.links))!=len(directory.links) or not all(map(valid,directory.links)):
        raise SystemExit('Empty catalogue, duplicate or unapproved link')
    if args.offline:
        results=[{'url':u,'status':'not_live_tested'} for u in directory.links]
    else:
        groups=defaultdict(list)
        for u in directory.links: groups[urllib.parse.urlsplit(u).hostname].append(u)
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            results=[r for group in pool.map(batch,groups.values()) for r in group]
    summary=dict(Counter(r['status'] for r in results))
    report={'method':'offline' if args.offline else 'HEAD only, no redirects','notice':'Availability signals only; not proof of content, permission or permanent failure.','total':len(results),'summary':summary,'results':results}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(summary,sort_keys=True))

if __name__=='__main__': main()
