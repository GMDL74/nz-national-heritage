#!/usr/bin/env python3
"""Targeted DigitalNZ research discovery. Not a bulk replica or image downloader."""
import argparse, hashlib, json, pathlib, sqlite3, time, urllib.parse, urllib.request
QUERIES=["\"graves registration\" New Zealand 1916","\"graves registration\" New Zealand 1917","\"graves concentration\" New Zealand","\"unknown soldier\" Messines","\"burial party\" Otago 1916","\"military medal\" New Zealand rescue 1914 1918","\"gallantry\" New Zealand merchant seamen","\"George Medal\" New Zealand wartime","\"military nursing\" New Zealand Marquette","\"war graves\" photographs Wellington","\"missing soldiers\" New Zealand 1919","\"war memorial\" New Zealand unveiling 1920"]
API="https://api.digitalnz.org/v3/records.json"
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",required=True,type=pathlib.Path);a=p.parse_args();root=a.output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)):p.error("private output only")
    root.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(root/"digitalnz-batch2.sqlite")
    db.executescript("CREATE TABLE IF NOT EXISTS record(id TEXT PRIMARY KEY,title TEXT,record_json TEXT NOT NULL);CREATE TABLE IF NOT EXISTS hit(query TEXT,id TEXT,PRIMARY KEY(query,id));CREATE TABLE IF NOT EXISTS response(query TEXT PRIMARY KEY,url TEXT,sha256 TEXT,returned INTEGER,total INTEGER);")
    report=[]
    for i,q in enumerate(QUERIES,1):
        url=API+"?"+urllib.parse.urlencode({"text":q,"per_page":50,"page":1})
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage independent historical research"}),timeout=40) as f:
                if urllib.parse.urlsplit(f.geturl()).hostname!="api.digitalnz.org":raise ValueError("unexpected endpoint")
                raw=f.read(12_000_001)
            if len(raw)>12_000_000:raise ValueError("size limit")
            data=json.loads(raw);s=data["search"];rows=s["results"]
            if not isinstance(rows,list) or len(rows)>50:raise ValueError("invalid result")
            if any(not isinstance(x,dict) or not x.get("id") for x in rows):raise ValueError("invalid record")
            digest=hashlib.sha256(raw).hexdigest();(root/f"response-{i:02d}.json").write_bytes(raw)
            for x in rows:
                db.execute("INSERT OR REPLACE INTO record VALUES(?,?,?)",(str(x["id"]),str(x.get("title") or ""),json.dumps(x,ensure_ascii=False)))
                db.execute("INSERT OR IGNORE INTO hit VALUES(?,?)",(q,str(x["id"])))
            db.execute("INSERT OR REPLACE INTO response VALUES(?,?,?,?,?)",(q,url,digest,len(rows),s.get("result_count")))
            db.commit();report.append({"query":q,"status":"acquired","returned":len(rows),"provider_result_count":s.get("result_count")})
        except Exception as e:
            report.append({"query":q,"status":"failed","reason":str(e)[:240]})
            if getattr(e,"code",None) in (401,403,429):break
        time.sleep(2)
    integrity=db.execute("PRAGMA integrity_check").fetchone()[0];n=db.execute("SELECT count(*) FROM record").fetchone()[0];h=db.execute("SELECT count(*) FROM hit").fetchone()[0];db.close()
    result={"scope":"Private noncommercial discovery metadata; not primary documents, no public or commercial export; item rights review required","terms":"https://digitalnz.org/about/terms-of-use/developer-api-terms-of-use","queries":report,"distinct_provider_ids":n,"query_hits":h,"integrity":integrity}
    (root/"digitalnz-batch2-report.json").write_text(json.dumps(result,indent=2),encoding="utf-8");print(json.dumps(result))
if __name__=="__main__":main()
