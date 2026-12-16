#!/usr/bin/env python3
"""Small approved-mirror acquisition of early ANZAC historical texts, private study."""
import argparse, pathlib, json, urllib.request, urllib.parse, hashlib, time, re, sqlite3
HOST="gutenberg.pglaf.org"
BOOKS=[(45354,"New Zealanders at Gallipoli","Fred Waite","official campaign history"),(68345,"On the Anzac Trail","Anzac","published diary extracts"),(66658,"Australasia Triumphant!","A. St. John Adcock","contemporary account"),(51427,"Glorious Deeds of Australasians in the Great War","E. C. Buley","contemporary account"),(46703,"Australia in Arms","Phillip F. E. Schuler","contemporary account")]
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        p=urllib.parse.urlsplit(newurl)
        if p.scheme!="https" or p.hostname!=HOST: raise ValueError("unreviewed redirect")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",required=True,type=pathlib.Path);a=p.parse_args()
    root=a.output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)):p.error("private output only")
    root.mkdir(parents=True,exist_ok=False)
    db=sqlite3.connect(root/"wwi-library.sqlite")
    db.executescript("CREATE TABLE volume(id INTEGER PRIMARY KEY,title TEXT,author TEXT,genre TEXT,url TEXT,sha256 TEXT,filename TEXT,words INTEGER);CREATE TABLE passage(id INTEGER PRIMARY KEY,volume_id INTEGER REFERENCES volume(id),start_line INTEGER,end_line INTEGER,body TEXT);CREATE VIRTUAL TABLE passage_fts USING fts5(body,content='passage',content_rowid='id');")
    report=[]
    for ident,title,author,genre in BOOKS:
        url=f"https://{HOST}/cache/epub/{ident}/pg{ident}.txt"
        try:
            with urllib.request.build_opener(Redirect()).open(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage independent historical research; bounded mirror download"}),timeout=60) as f:raw=f.read(8_000_001)
            if not 1000<len(raw)<=8_000_000:raise ValueError("size")
            lines=raw.decode("utf-8-sig").splitlines()
            start=next(i for i,s in enumerate(lines) if re.match(r"\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG EBOOK",s,re.I))
            end=next(i for i,s in enumerate(lines) if i>start and re.match(r"\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG EBOOK",s,re.I))
            def norm(x):return re.sub(r"\W+"," ",x.casefold()).strip()
            if norm(title) not in norm(" ".join(lines[:start+1])):raise ValueError("title mismatch")
            text="\n".join(lines[start+1:end]);words=len(text.split());digest=hashlib.sha256(raw).hexdigest();name=f"pg{ident}.txt"
            if words<3000:raise ValueError("unexpectedly short text")
            with db:
                db.execute("INSERT INTO volume VALUES(?,?,?,?,?,?,?,?)",(ident,title,author,genre,url,digest,name,words))
                for pos in range(start+1,end,80):
                    body="\n".join(lines[pos:min(pos+80,end)]).strip()
                    if body: db.execute("INSERT INTO passage(volume_id,start_line,end_line,body) VALUES(?,?,?,?)",(ident,pos+1,min(pos+80,end),body))
            (root/name).write_bytes(raw)
            report.append({"id":ident,"title":title,"status":"acquired","words":words,"bytes":len(raw),"sha256":digest})
        except Exception as e:
            report.append({"id":ident,"title":title,"status":"failed","reason":str(e)[:250]})
            if getattr(e,"code",None) in (401,403,429):break
        time.sleep(2)
    db.execute("INSERT INTO passage_fts(passage_fts) VALUES('rebuild')")
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    assert db.execute("PRAGMA foreign_key_check").fetchall()==[]
    result={"scope":"Early ANZAC texts, private study; PG US public-domain classification not a global rights determination","policy":"https://www.gutenberg.org/policy/robot_access.html","mirror_registry":"https://www.gutenberg.org/MIRRORS.ALL","files":report,"volumes":db.execute("SELECT count(*) FROM volume").fetchone()[0],"words":db.execute("SELECT coalesce(sum(words),0) FROM volume").fetchone()[0],"passages":db.execute("SELECT count(*) FROM passage").fetchone()[0]}
    db.commit();db.close();(root/"report.json").write_text(json.dumps(result,indent=2),encoding="utf-8");print(json.dumps(result))
if __name__=="__main__":main()
