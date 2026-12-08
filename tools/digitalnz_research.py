"""Bounded DigitalNZ metadata discovery, private local use only.
Explicitly approved historical search phrases only; never reads private case files.
No publication, identity decisions, original item downloads or master writes.
"""
import argparse, datetime, hashlib, json, os, re, time, unicodedata
from urllib.parse import urlencode,urlsplit
from urllib.request import Request,build_opener,HTTPRedirectHandler
from urllib.error import HTTPError,URLError
from research_staging import private_path
ENDPOINT="https://api.digitalnz.org/v3/records.json"
FIELDS="id,title,content_partner,source_url,display_date,date,rights,rights_url,is_commercial_use"
MAX_BYTES=2_000_000
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def validate_query(q):
    if not isinstance(q,str) or not 3<=len(q)<=180 or any(unicodedata.category(c).startswith("C") for c in q) or not any(c.isalpha() for c in q):raise ValueError("invalid search phrase")
    return q.strip()
def search_url(q):
    return ENDPOINT+"?"+urlencode({"text":validate_query(q),"per_page":10,"page":1,"fields":FIELDS})
def safe_url(v):
    if not isinstance(v,str) or len(v)>2000:return None
    u=urlsplit(v)
    return v if u.scheme in ("http","https") and u.hostname and not u.username and not u.password else None
def bounded_field(value):
    if isinstance(value,str):return value[:2000]
    if isinstance(value,list):return [v[:1000] for v in value[:20] if isinstance(v,str)]
    return None
def parse_response(raw):
    if len(raw)>MAX_BYTES:raise ValueError("response size limit")
    d=json.loads(raw)["search"]
    results=d["results"]
    if not isinstance(results,list) or len(results)>10:raise ValueError("unexpected result count")
    leads=[]
    for r in results:
        if not isinstance(r,dict):raise ValueError("invalid result")
        identifier=r.get("id");url=safe_url(r.get("source_url"))
        if not isinstance(identifier,(str,int)) or not re.fullmatch(r"[1-9][0-9]{0,14}",str(identifier)) or not url:continue
        leads.append({"digitalnz_id":str(identifier),"source_url":url,"title":bounded_field(r.get("title")),"content_partner":bounded_field(r.get("content_partner")),"catalogue_date_unverified":bounded_field(r.get("date")),"display_date_unverified":bounded_field(r.get("display_date")),"rights":bounded_field(r.get("rights")),"rights_url":safe_url(r.get("rights_url")),"commercial_use_flag":r.get("is_commercial_use") if isinstance(r.get("is_commercial_use"),bool) else None,"classification":"Unreviewed metadata lead; inspect original item, rights and source lineage before reliance or reuse"})
    return leads
def fetch(q):
    headers={"User-Agent":"NZ-National-Heritage-Research/3.0 (local metadata discovery)","Accept":"application/json"}
    token=os.environ.get("DIGITALNZ_API_KEY")
    if token:headers["Authentication-Token"]=token
    req=Request(search_url(q),headers=headers)
    # No redirects, including to another host with a credential. No automatic retries.
    try:
        with build_opener(NoRedirect()).open(req,timeout=15) as response:
            if response.status!=200:raise ValueError("unexpected HTTP status")
            return parse_response(response.read(MAX_BYTES+1))
    except HTTPError as e:raise RuntimeError("DigitalNZ HTTP "+str(e.code)) from None
    except URLError:raise RuntimeError("DigitalNZ network unavailable") from None
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--approved-query",action="append",required=True,help="Public historical phrase explicitly approved for sending to DigitalNZ")
    p.add_argument("--private-output",required=True)
    p.add_argument("--confirm-public-queries",action="store_true",required=True)
    a=p.parse_args()
    queries=list(dict.fromkeys(validate_query(q) for q in a.approved_query))
    if len(queries)>3:raise ValueError("maximum three queries per run")
    out=private_path(a.private_output)
    if out.exists():raise ValueError("output exists")
    os.umask(0o077);runs=[]
    for i,q in enumerate(queries):
        if i:time.sleep(2)
        try:runs.append({"query":q,"status":"retrieved","leads":fetch(q)})
        except (RuntimeError,ValueError,KeyError,TypeError):runs.append({"query":q,"status":"unavailable_or_invalid","leads":[]})
    with out.open("x",encoding="utf-8") as f:json.dump({"provider":"DigitalNZ","retrieved_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"classification":"Private metadata candidates; not verified evidence or publication rights","runs":runs},f,ensure_ascii=False,indent=2)
    print(json.dumps({"queries":len(runs),"successful":sum(r["status"]=="retrieved" for r in runs),"metadata_leads":sum(len(r["leads"]) for r in runs),"verified_findings":0}))
if __name__=="__main__":main()
