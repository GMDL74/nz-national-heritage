"""Local research staging only. Never publishes, fetches remote URLs or modifies the master.
Run outside the public checkout; use a separate private SQLite staging database.
"""
import argparse, datetime as dt, hashlib, json, pathlib, re, sqlite3, unicodedata
from collections import defaultdict
from contextlib import closing
from urllib.parse import urlsplit

ROOT=pathlib.Path(__file__).resolve().parents[1]
FIELDS={"source","locator","origin","name","identifiers","dates"}
DATE_TYPES={"birth","death","enlistment","embarkation","capture","release","award","announcement","letter","publication","photograph","catalogue"}
ID_TYPES={"cenotaph","nz-service-number"}
def norm(s):
    return " ".join("".join(c for c in unicodedata.normalize("NFKD",s.casefold()) if not unicodedata.combining(c)).split())
def text(v,limit=300):
    if not isinstance(v,str) or not v.strip() or len(v)>limit or any(unicodedata.category(c)=="Cc" for c in v):raise ValueError("invalid text")
    return v.strip()
def interval(v):
    if not isinstance(v,str) or not re.fullmatch(r"\d{4}(?:-\d{2}(?:-\d{2})?)?",v):raise ValueError("date precision")
    parts=v.split("-");year=int(parts[0])
    if len(parts)==1:return dt.date(year,1,1),dt.date(year,12,31)
    month=int(parts[1])
    if len(parts)==3:
        day=dt.date(year,month,int(parts[2]));return day,day
    import calendar
    return dt.date(year,month,1),dt.date(year,month,calendar.monthrange(year,month)[1])
def validate(r):
    if not isinstance(r,dict) or set(r)!=FIELDS:raise ValueError("unexpected fields")
    source=text(r["source"],1000);url=urlsplit(source)
    if url.scheme!="https" or not url.hostname or url.username or url.password:raise ValueError("source must be HTTPS")
    if not isinstance(r["identifiers"],dict) or not set(r["identifiers"])<=ID_TYPES:raise ValueError("identifier namespace")
    ids={}
    for k,v in r["identifiers"].items():
        v=text(v,40).upper()
        if k=="cenotaph" and not re.fullmatch(r"C?[1-9][0-9]{0,9}",v):raise ValueError("Cenotaph identifier")
        if k=="nz-service-number" and not re.fullmatch(r"[A-Z0-9][A-Z0-9 /-]{0,39}",v):raise ValueError("service identifier")
        ids[k]=v
    if not isinstance(r["dates"],dict) or not set(r["dates"])<=DATE_TYPES:raise ValueError("date type")
    for v in r["dates"].values():interval(v)
    return {"source":source,"locator":text(r["locator"]),"origin":text(r["origin"]),"name":text(r["name"],100),"identifiers":ids,"dates":r["dates"]}
def canonical(r):return json.dumps(r,sort_keys=True,ensure_ascii=False,separators=(",",":"))
def key(r):return hashlib.sha256(canonical(r).encode()).hexdigest()
def private_path(p):
    p=pathlib.Path(p).expanduser().resolve()
    if p==ROOT or ROOT in p.parents:raise ValueError("private staging paths must be outside public repository")
    return p
def ingest(db,batch):
    if not isinstance(batch,list) or len(batch)>250000:raise ValueError("bounded JSON list required")
    rows=[validate(r) for r in batch]
    with db:
        db.execute("CREATE TABLE IF NOT EXISTS staging_evidence (id TEXT PRIMARY KEY, payload TEXT NOT NULL)")
        db.executemany("INSERT OR IGNORE INTO staging_evidence VALUES (?,?)",((key(r),canonical(r)) for r in rows))
    return len(rows)
def analyse(rows,max_groups=50000,max_group_members=50):
    # Inverted indexes, never compare every possible pair. No identity merges.
    groups=defaultdict(list)
    for r in rows:
        for k,v in r["identifiers"].items():groups[("identifier",k,v)].append(r)
        groups[("name","normalized",norm(r["name"]))].append(r)
    counts={"evidence_rows":len(rows),"identifier_candidate_groups":0,"name_candidate_groups":0,"independent_origin_candidate_groups":0,"disjoint_date_candidate_groups":0,"oversize_groups":0,"truncated_groups":0}
    leads=[]
    for g,members in sorted(groups.items()):
        if len(members)<2:continue
        if len(members)>max_group_members:counts["oversize_groups"]+=1;continue
        if len(leads)>=max_groups:counts["truncated_groups"]+=1;continue
        counts[g[0]+"_candidate_groups"]+=1
        independent=len({r["origin"] for r in members})>1
        counts["independent_origin_candidate_groups"]+=independent
        conflicts=[]
        if g[0]=="identifier":
            for date_type in sorted(DATE_TYPES):
                dated=[(r,interval(r["dates"][date_type])) for r in members if date_type in r["dates"]]
                for i,(a,(al,ah)) in enumerate(dated):
                    for b,(bl,bh) in dated[i+1:]:
                        if a["origin"]!=b["origin"] and (ah<bl or bh<al):
                            conflicts.append({"type":date_type,"evidence":[key(a),key(b)],"values":[a["dates"][date_type],b["dates"][date_type]]})
        counts["disjoint_date_candidate_groups"]+=bool(conflicts)
        leads.append({"kind":g[0],"namespace":g[1],"value":g[2],"evidence":[key(r) for r in members],"distinct_declared_origins":len({r["origin"] for r in members}),"date_conflicts":conflicts,"status":"unreviewed lead"})
    return counts,leads
STAGING_APPLICATION_ID=0x4E5A4833
def open_staging(path):
    # Reject non-staging databases rather than accidentally writing to the master.
    if path.exists():
        if not path.is_file() or not path.stat().st_size:raise ValueError("existing path is not a recognised staging database")
        check=sqlite3.connect(path.as_uri()+"?mode=ro",uri=True)
        try:
            if check.execute("PRAGMA application_id").fetchone()[0]!=STAGING_APPLICATION_ID:raise ValueError("existing database is not research staging")
        finally:check.close()
        return sqlite3.connect(path)
    import os
    fd=os.open(path,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    db=sqlite3.connect(path)
    db.execute("PRAGMA application_id="+str(STAGING_APPLICATION_ID))
    return db
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--db",required=True);p.add_argument("--input",required=True);p.add_argument("--private-leads");a=p.parse_args()
    dbpath=private_path(a.db);inp=private_path(a.input)
    out=private_path(a.private_leads) if a.private_leads else None
    if dbpath==inp or out in (dbpath,inp):raise ValueError("distinct paths required")
    if inp.stat().st_size>100_000_000:raise ValueError("input too large")
    import os
    os.umask(0o077)
    if dbpath.exists() and dbpath.stat().st_mode & 0o077:raise ValueError("existing staging database permissions must be private")
    # A Connection context commits/rolls back; it does not close the handle.
    # Close on every path so the private file can be archived or removed safely.
    with closing(open_staging(dbpath)) as db:
        ingest(db,json.loads(inp.read_text(encoding="utf-8")))
        rows=[json.loads(r[0]) for r in db.execute("SELECT payload FROM staging_evidence ORDER BY id")]
        counts,leads=analyse(rows)
    if out:
        with out.open("x",encoding="utf-8") as f:json.dump(leads,f,ensure_ascii=False,indent=2)
    print(json.dumps(counts,sort_keys=True))
if __name__=="__main__":main()
