#!/usr/bin/env python3
"""Find and retrieve openly downloadable historical scans' OCR text, never restricted loans."""
import argparse, pathlib, json, hashlib, urllib.request, urllib.parse, time, re, sqlite3
ROOT="https://archive.org"
QUERIES=[
("auckland","title:\"The Auckland Regiment\" AND creator:Burton AND mediatype:texts"),
("canterbury","title:\"The history of the Canterbury Regiment\" AND mediatype:texts"),
("wellington","title:\"The Wellington Regiment\" AND mediatype:texts"),
("auckland-mounted","title:\"The story of two campaigns\" AND creator:Nicol AND mediatype:texts"),
("wellington-mounted","title:\"Official war history of the Wellington Mounted Rifles Regiment\" AND mediatype:texts"),
("canterbury-mounted","title:\"The history of the Canterbury Mounted Rifles\" AND mediatype:texts"),
("artillery","title:\"New Zealand Artillery in the Field\" AND mediatype:texts"),
("cameliers","title:\"With the Cameliers in Palestine\" AND mediatype:texts")]
def fetch(url,limit):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage historical research, small public-domain acquisition"}),timeout=35) as f:
        p=urllib.parse.urlsplit(f.geturl())
        if p.scheme!="https" or not (p.hostname=="archive.org" or p.hostname.endswith(".archive.org")):raise ValueError("unexpected host")
        raw=f.read(limit+1)
    if len(raw)>limit or not raw:raise ValueError("response size")
    return raw
def main():
    a=argparse.ArgumentParser();a.add_argument("--output",required=True,type=pathlib.Path);root=a.parse_args().output.resolve()
    if any((p/".git").exists() for p in (root,*root.parents)):a.error("private output only")
    root.mkdir(parents=True,exist_ok=False);report=[]
    for label,q in QUERIES:
        try:
            url=ROOT+"/advancedsearch.php?"+urllib.parse.urlencode({"q":q,"fl[]":["identifier","title","creator","date","access-restricted-item","collection"],"rows":10,"output":"json"},doseq=True)
            raw=fetch(url,2_000_000);data=json.loads(raw)["response"]
            (root/(label+"-search.json")).write_bytes(raw)
            ids=[d["identifier"] for d in data["docs"] if re.fullmatch(r"[A-Za-z0-9_.-]+",d.get("identifier",""))]
            result={"target":label,"hits":data["numFound"],"items":[]}
            for ident in ids[:4]:
                try:
                    meta_raw=fetch(ROOT+"/metadata/"+ident,8_000_000);meta=json.loads(meta_raw);m=meta["metadata"]
                    (root/(ident+"-metadata.json")).write_bytes(meta_raw)
                    date=str(m.get("date","")); year=re.search(r"\b(18\d\d|19\d\d)\b",date)
                    restricted=str(m.get("access-restricted-item","")).lower() in ("true","1") or bool(m.get("lending___status")) or bool(m.get("noindex")) or bool(m.get("is_dark"))
                    # Only public-domain-era editions with a publicly offered, non-private plain-text derivative.
                    if restricted or not year or int(year[0])>1929:
                        result["items"].append({"id":ident,"status":"hold","reason":"restricted or edition year not established"});continue
                    files=[f for f in meta["files"] if f.get("format")=="DjVuTXT" and str(f.get("private","")).lower() not in ("true","1") and re.fullmatch(r"[A-Za-z0-9_.-]+",f.get("name","")) and int(f.get("size",0))<=10_000_000]
                    if len(files)!=1:result["items"].append({"id":ident,"status":"hold","reason":"no unique offered public text derivative"});continue
                    f=files[0];name=f["name"];u=ROOT+"/download/"+ident+"/"+name
                    text=fetch(u,10_000_000)
                    if len(text)!=int(f["size"]) or not f.get("sha1") or hashlib.sha1(text).hexdigest()!=f["sha1"]:raise ValueError("provider checksum mismatch")
                    s=text.decode("utf-8-sig");words=len(s.split())
                    if words<10000 or "<html" in s[:1000].lower():raise ValueError("not historical text")
                    (root/(ident+".txt")).write_bytes(text)
                    result["items"].append({"id":ident,"status":"acquired","title":m.get("title"),"date":date,"url":u,"bytes":len(text),"sha256":hashlib.sha256(text).hexdigest(),"words":words,"rights":m.get("rights"),"licenseurl":m.get("licenseurl"),"source":"OCR derivative; verify against scan; private research only"})
                    break
                except Exception as e:
                    result["items"].append({"id":ident,"status":"failed","reason":str(e)[:180]})
                    if getattr(e,"code",None) in (401,403,429):raise
                time.sleep(1)
            report.append(result)
        except Exception as e:
            report.append({"target":label,"status":"failed","reason":str(e)[:180]})
            if getattr(e,"code",None) in (401,403,429):break
        time.sleep(2)
    (root/"report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report))
if __name__=="__main__":main()
