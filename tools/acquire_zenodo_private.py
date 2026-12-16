#!/usr/bin/env python3
"""Private, reproducible Zenodo acquisition; never run into a public checkout."""
import argparse, hashlib, json, pathlib, sqlite3, tempfile, urllib.request, urllib.parse, datetime, unittest, os
RECORDS = ("4456159","3975227","3530901","3860962","3955186","8180504","3496241","14175483")
LIMIT = 1024*1024*1024
def safe_name(s):
    if not s or s in (".","..") or "/" in s or "\\" in s or any(ord(c)<32 for c in s): raise ValueError("unsafe filename")
    return s
def digest(path, alg):
    h=hashlib.new(alg)
    with path.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024), b""): h.update(chunk)
    return h.hexdigest()
def request(url):
    u=urllib.parse.urlsplit(url)
    if u.scheme!="https" or u.hostname!="zenodo.org": raise ValueError("unexpected provider")
    return urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"NZ-National-Heritage research acquisition/1.0"}),timeout=90)
def fetch_record(record, root, con, metadata_only=False):
    with request("https://zenodo.org/api/records/"+record) as response:
        raw=response.read(8*1024*1024+1)
    if len(raw)>8*1024*1024: raise ValueError("metadata limit")
    m=json.loads(raw)
    if str(m["id"])!=record: raise ValueError("record mismatch")
    files=m.get("files") or []
    if not files: raise ValueError("no downloadable files")
    if len(files)>1000: raise ValueError("file count limit")
    folder=root/record; folder.mkdir(exist_ok=True)
    (folder/"record-metadata.json").write_bytes(raw)
    for f in files:
        name=safe_name(f["key"]); size=int(f["size"]); alg,expected=f["checksum"].split(":",1)
        if alg not in ("md5","sha256") or not 0<=size<=LIMIT: raise ValueError("file limit or checksum")
        if metadata_only: continue
        dest=folder/name
        if dest.exists() and (dest.stat().st_size!=size or digest(dest,alg)!=expected): raise ValueError("existing file differs; preserve and review")
        if not dest.exists():
            url="https://zenodo.org/records/"+record+"/files/"+urllib.parse.quote(name,safe="")+"?download=1"
            tmp=folder/(name+".part")
            try:
                with request(url) as response,tmp.open("wb") as out:
                    count=0
                    while True:
                        chunk=response.read(1024*1024)
                        if not chunk: break
                        count+=len(chunk)
                        if count>size: raise ValueError("file size exceeded")
                        out.write(chunk)
                if count!=size or digest(tmp,alg)!=expected: raise ValueError("checksum or size mismatch")
                os.replace(tmp,dest)
            finally: tmp.unlink(missing_ok=True)
        con.execute("INSERT OR REPLACE INTO files VALUES(?,?,?,?,?,?,?)",(record,name,size,f["checksum"],digest(dest,"sha256"),datetime.datetime.now(datetime.timezone.utc).isoformat(),"PRIVATE_REVIEW_REQUIRED"))
        con.commit()
    print(json.dumps({"record":record,"listed_files":len(files),"listed_bytes":sum(int(f["size"]) for f in files),"mode":"metadata" if metadata_only else "verified download"}))
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",type=pathlib.Path);p.add_argument("--metadata-only",action="store_true");p.add_argument("--records",nargs="+",choices=RECORDS,default=RECORDS);p.add_argument("--self-test",action="store_true");a=p.parse_args()
    if a.self_test:
        with tempfile.TemporaryDirectory() as d:
            f=pathlib.Path(d)/"sample";f.write_bytes(b"abc")
            assert digest(f,"sha256")==hashlib.sha256(b"abc").hexdigest()
            assert safe_name("War diary.pdf")=="War diary.pdf"
            for v in ("../x","a/b","a\\b","..",""):
                try: safe_name(v)
                except ValueError: pass
                else: raise AssertionError("unsafe name accepted")
        print("PASS: digest and filename safeguards");return 0
    if not a.output: p.error("--output is required")
    root=a.output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)): p.error("output must be outside any Git checkout")
    root.mkdir(parents=True,exist_ok=True)
    failures=0
    with sqlite3.connect(root/"private-file-inventory.sqlite") as con:
        con.execute("CREATE TABLE IF NOT EXISTS files(record TEXT,name TEXT,size INTEGER,provider_checksum TEXT,sha256 TEXT,retrieved_utc TEXT,status TEXT,PRIMARY KEY(record,name))")
        for rec in a.records:
            try: fetch_record(rec,root,con,a.metadata_only)
            except Exception as e: failures+=1;print(json.dumps({"record":rec,"status":"failed","error_type":type(e).__name__}))
        if con.execute("PRAGMA integrity_check").fetchone()[0]!="ok": raise RuntimeError("inventory integrity")
    return int(bool(failures))
if __name__=="__main__": raise SystemExit(main())
