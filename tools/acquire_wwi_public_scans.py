#!/usr/bin/env python3
"""Download public scan derivatives, verify provider metadata and previously captured hashes."""
import argparse, hashlib, json, pathlib, time, urllib.request, urllib.parse, os
BOOKS=[
("newzealandriflebrigade","NewZealandRifleBrigade.pdf",8059639,"d76da0c5fae9772b95bf6f3549f950151216596d"),
("otagoregimentnzef","OtagoRegimentNZEF.pdf",20729134,"51beaf6b611c1ddaa8f106395ac96b81965445cb"),
("the-new-zealanders-in-sinai-and-palestine","The_New_Zealanders_in_Sinai_and_Palestine.pdf",41488529,"77f21f990e862295375c37075eaa8461a30fde3b"),
("newzealanddivisi0000hste","newzealanddivisi0000hste.pdf",47398745,"996ed807a390b5392b3f7b5e613131452c31a9de"),
("the-war-effort-of-new-zealand","The_War_Effort_of_New_Zealand.pdf",46953633,"20ea6287b44e3131d50797eec8a9d86c3ab56489")]
def allowed(url):
    p=urllib.parse.urlsplit(url);return p.scheme=="https" and (p.hostname=="archive.org" or (p.hostname or "").endswith(".archive.org")) and not p.username and not p.password
class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not allowed(newurl):raise ValueError("unreviewed redirect")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(url,limit):
    if not allowed(url):raise ValueError("unreviewed host")
    with urllib.request.build_opener(Redirect()).open(urllib.request.Request(url,headers={"User-Agent":"NZ National Heritage independent historical study; bounded public scan download"}),timeout=90) as f:
        raw=f.read(limit+1)
    if not 0<len(raw)<=limit:raise ValueError("size")
    return raw
def main():
    p=argparse.ArgumentParser();p.add_argument("--output",type=pathlib.Path,required=True);root=p.parse_args().output.resolve()
    if any((x/".git").exists() for x in (root,*root.parents)):p.error("private staging only")
    root.mkdir(parents=True,exist_ok=False);report=[]
    group=int(os.environ["SCAN_GROUP"]);assert 0<=group<=3
    for ident,name,size,sha in (BOOKS[:2] if group==0 else BOOKS[group+1:group+2]):
        try:
            meta=fetch("https://archive.org/metadata/"+ident,8_000_000);m=json.loads(meta);a=m["metadata"]
            if str(a.get("access-restricted-item","")).lower() in ("true","1") or a.get("lending___status") or a.get("noindex") or a.get("is_dark"):raise ValueError("restricted item")
            f=next(x for x in m["files"] if x["name"]==name)
            if f.get("format")!="Text PDF" or str(f.get("private","")).lower() in ("true","1") or int(f["size"])!=size or f["sha1"]!=sha:raise ValueError("provider file changed or restricted")
            url="https://archive.org/download/"+ident+"/"+name
            raw=fetch(url,size)
            if len(raw)!=size or hashlib.sha1(raw).hexdigest()!=sha or not raw.startswith(b"%PDF-") or b"%%EOF" not in raw[-4096:]:raise ValueError("PDF integrity")
            (root/name).write_bytes(raw);(root/(ident+"-metadata.json")).write_bytes(meta)
            report.append({"identifier":ident,"name":name,"url":url,"status":"acquired","bytes":size,"sha1":sha,"sha256":hashlib.sha256(raw).hexdigest()})
        except Exception as e:
            report.append({"identifier":ident,"name":name,"status":"failed","reason":str(e)[:200]})
            if getattr(e,"code",None) in (401,403,429):break
        time.sleep(3)
    (root/"report.json").write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=="__main__":main()
