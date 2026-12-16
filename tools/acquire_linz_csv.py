#!/usr/bin/env python3
"""Acquire official LINZ public CSV exports with bounded downloads, schema validation and provenance."""
import argparse,csv,datetime,hashlib,io,json,pathlib,sqlite3,urllib.request,urllib.parse
HOST="gazetteer.linz.govt.nz"
URLS={"gazetteer":"https://gazetteer.linz.govt.nz/gaz.csv","maori_names":"https://gazetteer.linz.govt.nz/maori_names.csv"}
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        p=urllib.parse.urlsplit(newurl)
        if p.scheme!="https" or p.hostname!=HOST:raise ValueError("unexpected redirect")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(url):
    with urllib.request.build_opener(Redirect()).open(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage historical research / official CSV download"}),timeout=120) as f:
        data=f.read(100_000_001)
        final=f.geturl()
        ct=f.headers.get("Content-Type","")
    if len(data)>100_000_000 or not data or "html" in ct.lower() or b"<html" in data[:1000].lower():raise ValueError("not bounded CSV")
    return data,final
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",type=pathlib.Path,required=True);a=p.parse_args();root=a.output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)):p.error("private destination only")
    root.mkdir(parents=True,exist_ok=False)
    report=[];db=sqlite3.connect(root/"gazetteer.sqlite")
    db.execute("CREATE TABLE source_row(dataset TEXT,row_no INTEGER,values_json TEXT,PRIMARY KEY(dataset,row_no))")
    db.execute("CREATE TABLE dataset(name TEXT PRIMARY KEY,url TEXT,sha256 TEXT,headers_json TEXT,row_count INTEGER)")
    for key,url in URLS.items():
        try:
            raw,final=fetch(url)
            reader=csv.reader(io.StringIO(raw.decode("utf-8-sig"),newline=""),strict=True)
            header=next(reader)
            if len(header)<2 or len(set(header))!=len(header):raise ValueError("invalid headers")
            norm=lambda s:"".join(c for c in s.casefold() if c.isalnum())
            if not any("name" in norm(s) for s in header):raise ValueError("name field absent")
            count=0
            with db:
                for n,row in enumerate(reader,2):
                    if not any(row):continue
                    if len(row)!=len(header):raise ValueError("row width mismatch")
                    db.execute("INSERT INTO source_row VALUES(?,?,?)",(key,n,json.dumps(dict(zip(header,row)),ensure_ascii=False)))
                    count+=1
                if count<1000:raise ValueError("unexpectedly small source")
                digest=hashlib.sha256(raw).hexdigest()
                db.execute("INSERT INTO dataset VALUES(?,?,?,?,?)",(key,final,digest,json.dumps(header),count))
            (root/(key+".csv")).write_bytes(raw)
            report.append({"dataset":key,"status":"acquired","rows":count,"headers":header,"sha256":digest,"bytes":len(raw),"url":final})
        except Exception as e:
            report.append({"dataset":key,"status":"failed","reason":str(e)[:300]})
            if getattr(e,"code",None) in (401,403,429):break
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    db.close()
    result={"provider":"Toitū Te Whenua LINZ / NZGB","guidance":"https://www.linz.govt.nz/guidance/place-naming/how-use-new-zealand-gazetteer","retrieved_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"datasets":report,"scope":"Private staging; retain original names; source-specific rights and cultural review before publication"}
    (root/"report.json").write_text(json.dumps(result,indent=2),encoding="utf-8")
    print(json.dumps(result))
if __name__=="__main__":main()
